import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  addApproval, fetchReports, markReport, parseArgs, readApproved, reportLines, reportsFromCsv, serviceFromEnv, writeApproved,
} from '../scripts/review/lib';
import { definitelyWrong, judge } from '../src/engine/matcher';
import { questionsFor } from '../src/engine/questions';
import { rarity } from '../src/engine/rarity';
import { APPROVED, approvedId, checkApproved, compileApproved, approvedMatch, newAnswers } from '../src/knowledge/approved';
import { g, none, q } from './helpers';

const DRINK = 'kg_drink|member_of|inv';

describe('approved answers (src/knowledge/approved-answers.json)', () => {
  it('is well formed and points at things that exist', () => {
    const archive = (id: string) => g.entities.has(id) && !newAnswers().some((n) => n.id === id);
    expect(checkApproved(APPROVED, archive)).toEqual([]);
    for (const n of newAnswers()) {
      const e = g.entities.get(n.id)!;
      expect(e, n.id).toBeDefined();
      expect(e).toMatchObject({ name: n.name, type: 'thing' });
      expect(e.fame).toBeLessThanOrEqual(3);
      // No edges: it answers only the clue that approved it.
      expect(g.out.get(n.id) ?? []).toEqual([]);
      expect(g.in.get(n.id) ?? []).toEqual([]);
    }
  });

  for (const entry of APPROVED) {
    it(`${entry.clueId}: "${entry.guess}"${entry.alias ? ` / "${entry.alias}"` : ''}`, () => {
      const clue = q(entry.clueId);
      const id = approvedId(entry);
      // The answer list is untouched: selection, difficulty and the Daily sequence don't see approvals.
      // (An approval that only adds a spelling for an answer the clue already has leaves it as it was.)
      if (entry.newAnswer) expect(clue.answers).not.toContain(id);
      for (const typed of [entry.guess, entry.alias, entry.guess.toUpperCase(), ` ${entry.guess.toLowerCase()} `].filter(Boolean) as string[]) {
        expect(judge(g, clue, typed, none), typed).toEqual({ kind: 'accept', id, how: 'variant' });
      }
      // Given once, every spelling of it is a duplicate.
      expect(judge(g, clue, entry.guess, new Set([id]))).toEqual({ kind: 'duplicate', id });
      // Scored like any answer the clue doesn't list.
      expect(rarity(g, clue, id).points).toBeGreaterThanOrEqual(10);
    });
  }

  it('fresh clue objects give the same answer lists as before (approvals never join q.answers)', () => {
    const ids = new Set(APPROVED.filter((e) => e.newAnswer).map(approvedId));
    for (const clueId of new Set(APPROVED.map((e) => e.clueId))) {
      for (const clue of questionsFor(g, clueId.split('|')[0])) for (const id of ids) expect(clue.answers).not.toContain(id);
    }
  });
});

describe('the drinks the owner approved', () => {
  const drink = () => q(DRINK);
  const accepts = (typed: string, used = none) => judge(g, drink(), typed, used);

  it('accepts every spelling of each, as one answer', () => {
    const groups: Record<string, string[]> = {
      ap_coca_cola_zero_sugar: ['Coke Zero', 'Coca-Cola Zero', 'Coca-Cola Zero Sugar', 'coke zero sugar', 'Coca Cola Zero'],
      ap_diet_coke: ['Diet Coke', 'diet coke', 'Coca-Cola Light'],
      ap_kool_aid: ['Kool-Aid', 'Kool Aid', 'koolaid'],
      ap_arnold_palmer_drink: ['Arnold Palmer', 'arnold palmer'],
      ap_sweet_tea: ['sweet tea', 'Sweet Tea', 'sweet teas'],
      ap_sunny_d: ['Sunny D', 'SunnyD', 'Sunny Delight'],
    };
    for (const [id, spellings] of Object.entries(groups)) {
      for (const s of spellings) expect(accepts(s), s).toEqual({ kind: 'accept', id, how: 'variant' });
      // Crazy: a second spelling of the same drink doesn't count twice.
      const used = new Set([id]);
      for (const s of spellings) expect(accepts(s, used), s).toEqual({ kind: 'duplicate', id });
    }
  });

  it('still accepts what it accepted before, the same way', () => {
    expect(accepts('horchata')).toMatchObject({ kind: 'accept', how: 'exact' });
    expect(accepts('Gatorade')).toMatchObject({ kind: 'accept', id: 'lx_drink_gatorade' });
    expect(accepts('Coca-Cola')).toMatchObject({ kind: 'accept', id: 'wd_Q2813' });
    expect(accepts('Coke')).toMatchObject({ kind: 'accept', id: 'wd_Q2813' });
    expect(accepts('iced tea')).toMatchObject({ kind: 'accept', id: 'wd_Q348958' });
    expect(accepts('tea')).toMatchObject({ kind: 'accept', id: 'wd_Q6097' });
  });

  it('does not turn convincing wrong answers into drinks', () => {
    for (const s of ['Tiger Woods', 'Coca-Cola Company', 'The Coca-Cola Company', 'Jack Nicklaus', 'Diet']) {
      expect(accepts(s).kind, s).not.toBe('accept');
    }
  });

  it('keeps Arnold Palmer the golfer everywhere else', () => {
    const golfer = 'wd_Q9434';
    expect(g.entities.get(golfer)?.name).toBe('Arnold Palmer');
    expect(g.alias.get('arnoldpalmer')).toEqual([golfer]);
    const golfers = questionsFor(g, 'kg_golfer').find((x) => x.rel === 'member_of' && x.dir === 'inv' && x.answers.includes(golfer));
    if (golfers) expect(judge(g, golfers, 'Arnold Palmer', none)).toMatchObject({ kind: 'accept', id: golfer });
  });

  it('means nothing to other clues: no new "wrong", no lost fuzzy match', () => {
    // A closed clue ("which country is this city in?") can prove any archive item wrong; these stay unverified.
    const closed = q('geo_city_3981461|city_in|fwd');
    expect(closed.closed).toBe(true);
    for (const s of ['Coke Zero', 'Diet Coke', 'Kool-Aid', 'sweet tea', 'Sunny D', 'Arnold Palmer (drink)']) expect(judge(g, closed, s, none).kind, s).toBe('unverified');
    // A near spelling of a listed answer elsewhere still counts as that answer.
    const models = q('usa|citizen_of|inv|model');
    expect(judge(g, models, 'Sunny D', none)).toMatchObject({ kind: 'accept', how: 'fuzzy' });
  });

  it('cannot be proved wrong, and scores by fame among the listed drinks', () => {
    for (const n of newAnswers()) {
      expect(definitelyWrong(g, drink(), n.id)).toBe(false);
      const points = rarity(g, drink(), n.id).points;
      expect(points).toBeGreaterThan(rarity(g, drink(), 'wd_Q2813').points);
      expect(points).toBeLessThanOrEqual(100);
    }
  });
});

describe('approval matching', () => {
  const list = [
    { clueId: 'a|member_of|inv', newAnswer: { id: 'ap_x', name: 'Ex Drink', aliases: ['X'] }, guess: 'Ex', approvedAt: '2026-12-05' },
    { clueId: 'a|member_of|inv', answer: 'ap_x', guess: 'Exx', alias: 'Ecks', approvedAt: '2026-12-05' },
    { clueId: 'b|member_of|inv', answer: 'real', guess: 'Thing', approvedAt: '2026-12-05' },
  ];
  const compiled = compileApproved(list, (id) => (id === 'real' ? 'Real Name' : undefined));

  it('matches the guess, alias and the answer’s own names, only for that clue', () => {
    for (const s of ['Ex', 'ex drink', 'X', 'Exx', 'ecks', 'Ex Drinks']) expect(approvedMatch(compiled, 'a|member_of|inv', s), s).toBe('ap_x');
    expect(approvedMatch(compiled, 'b|member_of|inv', 'Ex')).toBeUndefined();
    expect(approvedMatch(compiled, 'b|member_of|inv', 'thing')).toBe('real');
    expect(approvedMatch(compiled, 'b|member_of|inv', 'real name')).toBe('real');
    expect(approvedMatch(compiled, 'c|member_of|inv', 'thing')).toBeUndefined();
  });

  it('reports malformed entries', () => {
    expect(checkApproved([
      { clueId: 'nope', guess: '', approvedAt: 'today' },
      { clueId: 'a|b|c', answer: 'missing', guess: 'x', approvedAt: '2026-12-05' },
      { clueId: 'a|b|c', newAnswer: { id: 'Bad Id', name: 'x' }, guess: 'x', approvedAt: '2026-12-05' },
      { clueId: 'a|b|c', newAnswer: { id: 'ap_y', name: 'y', fame: 5 }, guess: 'y', approvedAt: '2026-12-05' },
    ], () => false)).toHaveLength(7);
  });
});

describe('review CLI (scripts/review)', () => {
  it('appends an approval to the file, and the guess then counts', () => {
    const dir = mkdtempSync(join(tmpdir(), 'domino-approved-'));
    try {
      const file = join(dir, 'approved.json');
      writeApproved(file, APPROVED);
      // Line endings aside: a Windows checkout may hold the file with CRLF.
      expect(readFileSync(file, 'utf8')).toBe(readFileSync('src/knowledge/approved-answers.json', 'utf8').replaceAll(String.fromCharCode(13), ''));
      const { list, entry } = addApproval(g, readApproved(file), { clueId: DRINK, guess: 'Diet Pepsi', newName: 'Diet Pepsi', fame: 3, date: '2026-12-06' });
      writeApproved(file, list);
      const saved = readApproved(file);
      expect(saved).toHaveLength(APPROVED.length + 1);
      expect(saved.at(-1)).toEqual(entry);
      expect(entry).toEqual({ clueId: DRINK, guess: 'Diet Pepsi', approvedAt: '2026-12-06', newAnswer: { id: 'ap_diet_pepsi', name: 'Diet Pepsi', fame: 3 } });
      expect(approvedMatch(compileApproved(saved, (id) => g.entities.get(id)?.name), DRINK, 'diet pepsi')).toBe('ap_diet_pepsi');
      // Another spelling of a new answer reuses it, so it counts once.
      const again = addApproval(g, saved, { clueId: DRINK, guess: 'Pepsi Diet', newName: 'diet pepsi', date: '2026-12-06' });
      expect(again.entry).toMatchObject({ answer: 'ap_diet_pepsi' });
      // An archive entity, with an alias.
      const coke = addApproval(g, saved, { clueId: DRINK, guess: 'Coca Cola Classic', answer: 'wd_Q2813', alias: 'Coke Classic', date: '2026-12-06' });
      expect(coke.entry).toEqual({ clueId: DRINK, guess: 'Coca Cola Classic', alias: 'Coke Classic', approvedAt: '2026-12-06', answer: 'wd_Q2813' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses approvals that make no sense', () => {
    expect(() => addApproval(g, APPROVED, { clueId: 'nope|member_of|inv', guess: 'x', newName: 'X', date: '2026-12-06' })).toThrow(/No clue/);
    expect(() => addApproval(g, APPROVED, { clueId: DRINK, guess: 'x', answer: 'no_such_entity', date: '2026-12-06' })).toThrow(/No entity/);
    expect(() => addApproval(g, APPROVED, { clueId: DRINK, guess: 'x', date: '2026-12-06' })).toThrow(/exactly one/);
    expect(() => addApproval(g, APPROVED, { clueId: DRINK, guess: 'Kool-Aid', answer: 'ap_kool_aid', date: '2026-12-06' })).toThrow(/already approved/);
    expect(() => addApproval(g, APPROVED, { clueId: DRINK, guess: 'Kool Aid', newName: 'Grape Drink', date: '2026-12-06' })).toThrow(/another answer/);
    expect(() => addApproval(g, APPROVED, { clueId: DRINK, guess: 'Fizz', newName: 'Fizz', fame: 5, date: '2026-12-06' })).toThrow(/fame/);
  });

  it('takes the service key from the shell only, and never one a VITE_ variable holds', () => {
    expect(serviceFromEnv({})).toHaveProperty('error');
    expect(serviceFromEnv({ SUPABASE_URL: 'https://x.supabase.co/', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_abc' })).toEqual({ url: 'https://x.supabase.co', key: 'sb_secret_abc' });
    expect(serviceFromEnv({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_abc', VITE_SUPABASE_ANON_KEY: 'sb_secret_abc' }))
      .toEqual({ error: expect.stringMatching(/VITE_SUPABASE_ANON_KEY holds the service key/) });
    expect(serviceFromEnv({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'sb_publishable_abc' })).toHaveProperty('error');
  });

  it('reads a dashboard CSV export and shows what the game says now', () => {
    const csv = [
      'id,clue_id,norm_guess,sample_guess,modes,builds,reports,first_seen,last_seen,status,resolution',
      '7,kg_drink|member_of|inv,dietpepsi,Diet Pepsi,"{classic,daily}",{0.1.0},3,2026-12-06,2026-12-06,new,',
      '8,kg_drink|member_of|inv,koolaid,"Kool-Aid, grape",{crazy},{0.1.0},9,2026-12-06,2026-12-07,new,',
      '9,kg_drink|member_of|inv,tigerwoods,Tiger Woods,{classic},{0.1.0},1,2026-12-06,2026-12-06,rejected,"not a drink"',
    ].join('\r\n');
    const rows = reportsFromCsv(csv);
    expect(rows.map((r) => r.id)).toEqual([8, 7, 9]);
    expect(rows[0]).toMatchObject({ sample_guess: 'Kool-Aid, grape', modes: ['crazy'], reports: 9 });
    expect(rows[1].modes).toEqual(['classic', 'daily']);
    expect(rows[2].resolution).toBe('not a drink');
    const lines = reportLines(g, rows);
    expect(lines[1]).toContain('Name a drink.');
    expect(lines[1]).toContain('unverified');
    expect(reportLines(g, [{ ...rows[1], sample_guess: 'Diet Coke' }])[0]).toContain('accepted now (variant) as Diet Coke');
  });

  it('reads and marks reports through the REST API with the service key', async () => {
    const calls: [string, RequestInit][] = [];
    const f = (async (url: string, init: RequestInit = {}) => {
      calls.push([url, init]);
      return new Response(init.method === 'PATCH' ? null : '[]', { status: init.method === 'PATCH' ? 204 : 200 });
    }) as unknown as typeof fetch;
    const s = { url: 'http://127.0.0.1:54399', key: 'eyJservice' };
    expect(await fetchReports(s, { status: 'new' }, f)).toEqual([]);
    expect(decodeURIComponent(calls[0][0])).toBe('http://127.0.0.1:54399/rest/v1/answer_reports?select=*&order=reports.desc,last_seen.desc&limit=50&status=eq.new');
    expect((calls[0][1].headers as Record<string, string>).Authorization).toBe('Bearer eyJservice');
    await markReport(s, 7, 'rejected', 'not a drink', f);
    expect(calls[1][0]).toBe('http://127.0.0.1:54399/rest/v1/answer_reports?id=eq.7');
    expect(JSON.parse(String(calls[1][1].body))).toEqual({ status: 'rejected', resolution: 'not a drink' });
  });

  it('parses its arguments', () => {
    expect(parseArgs(['approve', '12', '--new', 'Diet Pepsi', '--alias=Pepsi Diet', '--dry'])).toEqual({
      positional: ['approve', '12'], flags: { new: 'Diet Pepsi', alias: 'Pepsi Diet', dry: 'true' },
    });
  });
});
