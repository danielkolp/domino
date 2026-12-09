import { describe, expect, it } from 'vitest';
import { startRun, submit, type Run } from '../src/engine/game';
import {
  boardFor, boardParts, boardTarget, classicAvailable, classicBoardFor, classicBoardsEnabled, classicEntryFor, cleanName, entryFor, placeClassic,
  placeOf, submitClassic, submitEntry, topClassic, topOf,
} from '../src/engine/leaderboard';
import { scoreOf } from '../src/engine/score';
import { g } from './helpers';

const config = { url: 'https://x.supabase.co', key: 'sb_publishable_abc' };

/** A run with a few right answers. */
function goodRun(n = 3): Run {
  let run: Run = startRun(g, { mode: 'free', seed: 'BOARD-1', difficulty: 'hard', multi: false });
  for (let i = 0; i < n && run.active; i++) run = submit(g, run, g.entities.get(run.active.picked.viable[0])!.name, 3000).run;
  return run;
}

describe('leaderboard', () => {
  it('puts runs on a board with the same rules', () => {
    expect(boardFor({ mode: 'daily', dateKey: '2026-12-04' })).toBe('daily:2026-12-04');
    expect(boardFor({ mode: 'free' })).toBe('free:mixed:classic:single');
    expect(boardFor({ mode: 'free', topic: 'soccer', difficulty: 'expert', multi: true })).toBe('free:soccer:expert:several');
    expect(boardFor({ mode: 'free', crowd: true, multi: true })).toBe('free:mixed:classic:crazy');
  });

  it('matches the board names the database accepts', () => {
    const allowed = /^(daily:\d{4}-\d{2}-\d{2}|free:[a-z_]{2,20}:[a-z]{2,20}:(single|several|crazy))$/;
    for (const topic of [undefined, 'soccer', 'geography'] as const) {
      for (const difficulty of ['relaxed', 'classic', 'deathwish'] as const) expect(boardFor({ mode: 'free', topic, difficulty })).toMatch(allowed);
    }
  });

  it('describes the run under a cleaned-up name', () => {
    const run = goodRun();
    const entry = entryFor(run, '   Ada   Lovelace the Great and Powerful ', (id) => g.entities.get(id)!.name)!;
    expect(entry).toMatchObject({ board: 'free:mixed:hard:single', name: 'Ada Lovelace the Gre', score: run.chain.length });
    expect(entry.answers).toHaveLength(run.chain.length);
    expect(entry.points).toBeGreaterThan(0);
    expect(cleanName('  ')).toBe('');
    expect(entryFor(run, '   ', String)).toBeNull();
    expect(entryFor(startRun(g, { mode: 'free', seed: 'BOARD-2' }), 'Ada', String)).toBeNull();
  });

  it('adds runs and reads the board through the REST API', async () => {
    const calls: [string, RequestInit][] = [];
    const f = (async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      if (init.method === 'HEAD') return new Response(null, { status: 200, headers: { 'content-range': url.includes('or=') ? '*/4' : '*/9' } });
      return new Response(init.method === 'POST' ? null : '[]', { status: init.method === 'POST' ? 201 : 200 });
    }) as unknown as typeof fetch;
    const entry = entryFor(goodRun(), 'Ada', String)!;
    expect(await submitEntry(entry, config, f)).toBe(true);
    expect(calls[0][0]).toBe('https://x.supabase.co/rest/v1/leaderboard');
    expect(JSON.parse(calls[0][1].body as string)).toMatchObject({ name: 'Ada', board: entry.board });
    expect(await topOf(entry.board, config, 10, f)).toEqual([]);
    expect(decodeURIComponent(calls[1][0])).toContain('leaderboard_best?select=id,name,score,points,avg_ms,created_at&board=eq.free:mixed:hard:single');
    expect(await placeOf(entry, config, f)).toEqual({ rank: 5, of: 9 });
  });

  it('says so when the board can’t be reached', async () => {
    const down = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect(await topOf('daily:2026-12-04', config, 10, down)).toBeNull();
    expect(await placeOf({ board: 'daily:2026-12-04', score: 3, points: 50, avg_ms: 4000 }, config, down)).toBeNull();
  });
});

describe('classic boards', () => {
  /** A run under Classic rules, some answers at a multiplier. */
  function classicRun(n = 3): Run {
    const run = goodRun(n);
    return {
      ...run,
      classic: { level: 1, ricochetUsed: false },
      chain: run.chain.map((l, i) => (i === 1 ? { ...l, route: 'risky' as const, mult: 1.5, scored: (l.points ?? 0) * 1.5 } : l)),
    };
  }

  it('is off unless VITE_CLASSIC_BOARDS says so', () => {
    expect(classicBoardsEnabled({})).toBe(false);
    expect(classicBoardsEnabled({ VITE_CLASSIC_BOARDS: '0' })).toBe(false);
    expect(classicBoardsEnabled({ VITE_CLASSIC_BOARDS: '1' })).toBe(true);
    expect(classicBoardsEnabled({ VITE_CLASSIC_BOARDS: 'true' })).toBe(true);
  });

  it('never puts a Classic or challenge run on the old boards', () => {
    const classic = classicRun();
    expect(entryFor(classic, 'Ada', String)).toBeNull();
    expect(entryFor({ ...goodRun(), challenge: 'abc' }, 'Ada', String)).toBeNull();
    expect(boardTarget(classic, false)).toBeNull();
    expect(boardTarget(classic, true)).toEqual({ kind: 'classic', board: 'classic:mixed:hardlives:single' });
    expect(boardTarget({ ...classic, challenge: 'abc' }, true)).toBeNull();
    expect(boardTarget({ ...goodRun(), challenge: 'abc' }, true)).toBeNull();
    expect(classicEntryFor({ ...classic, challenge: 'abc' }, 'Ada', String)).toBeNull();
    expect(classicEntryFor(goodRun(), 'Ada', String)).toBeNull();
  });

  it('leaves Daily and Crazy exactly as they were', () => {
    const daily = { ...goodRun(), mode: 'daily' as const, dateKey: '2026-12-04' };
    const crazy = { ...goodRun(), crowd: true };
    for (const run of [daily, crazy, goodRun()]) {
      expect(boardTarget(run, true)).toEqual({ kind: 'legacy', board: boardFor(run) });
      expect(boardTarget(run, false)).toEqual({ kind: 'legacy', board: boardFor(run) });
      const entry = entryFor(run, 'Ada', String)!;
      expect(Object.keys(entry)).toEqual(['board', 'name', 'score', 'points', 'avg_ms', 'answers']);
      expect(entry.score).toBe(run.chain.length);
    }
    expect(boardFor(daily)).toBe('daily:2026-12-04');
    expect(boardFor(crazy)).toBe('free:mixed:hard:crazy');
  });

  it('describes a Classic run by its Score', () => {
    const run = classicRun();
    const entry = classicEntryFor(run, ' Ada ', (id) => g.entities.get(id)!.name)!;
    expect(entry).toMatchObject({ board: 'classic:mixed:hardlives:single', name: 'Ada', chain: 3, score: Math.round(scoreOf(run.chain)) });
    expect(entry.score).toBeGreaterThan(entry.points);
    expect(entry.score).toBeLessThanOrEqual(entry.chain * 300);
    expect(entry.answers).toHaveLength(3);
    expect(entry.build).toBeTruthy();
    expect(classicBoardFor({ topic: 'soccer', difficulty: 'expert', multi: true })).toBe('classic:soccer:expertlives:several');
    expect(boardParts('classic:soccer:expertlives:several')).toEqual({ topic: 'soccer', difficulty: 'expert', answers: 'several', classic: true });
    expect(boardParts('free:soccer:expert:several')).toEqual({ topic: 'soccer', difficulty: 'expert', answers: 'several' });
  });

  it('matches the board names the database accepts', () => {
    const allowed = /^classic:[a-z_]{2,20}:[a-z]{2,20}:(single|several)$/;
    for (const topic of [undefined, 'soccer', 'geography'] as const) {
      for (const difficulty of ['relaxed', 'classic', 'deathwish'] as const) {
        for (const multi of [false, true]) expect(classicBoardFor({ topic, difficulty, multi })).toMatch(allowed);
      }
    }
  });

  it('adds runs to and reads the Classic tables only', async () => {
    const calls: [string, RequestInit][] = [];
    const f = (async (url: string, init: RequestInit = {}) => {
      calls.push([url, init]);
      if (init.method === 'HEAD') return new Response(null, { status: 200, headers: { 'content-range': url.includes('or=') ? '*/2' : '*/7' } });
      return new Response(init.method === 'POST' ? null : '[]', { status: init.method === 'POST' ? 201 : 200 });
    }) as unknown as typeof fetch;
    const entry = classicEntryFor(classicRun(), 'Ada', String)!;
    expect(await submitClassic(entry, config, f)).toBe(true);
    expect(calls[0][0]).toBe('https://x.supabase.co/rest/v1/classic_scores');
    expect(JSON.parse(calls[0][1].body as string)).toMatchObject({ name: 'Ada', board: entry.board, chain: 3 });
    expect(await topClassic(entry.board, config, 10, f)).toEqual([]);
    expect(decodeURIComponent(calls[1][0])).toContain('classic_best?select=id,name,score,chain,points,avg_ms,created_at&board=eq.classic:mixed:hardlives:single&order=score.desc,chain.desc');
    expect(await placeClassic(entry, config, f)).toEqual({ rank: 3, of: 7 });
    expect(calls.every(([url]) => !/\/leaderboard/.test(url))).toBe(true);
    // An old-board entry can't be sent to the Classic table.
    expect(await submitClassic({ ...entry, board: 'free:mixed:hard:single' }, config, f)).toBe(false);
  });

  it('is unavailable when switched off or before the migration', async () => {
    const ok = (async () => new Response('[]', { status: 200 })) as unknown as typeof fetch;
    const missing = (async () => new Response('{"code":"PGRST205"}', { status: 404 })) as unknown as typeof fetch;
    const down = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect(await classicAvailable(config, ok, false)).toBe(false);
    expect(await classicAvailable(config, ok, true)).toBe(true);
    expect(await classicAvailable(config, missing, true)).toBe(false);
    expect(await classicAvailable(config, down, true)).toBe(false);
    expect(await topClassic('classic:mixed:classic:single', config, 10, missing)).toBeNull();
  });
});
