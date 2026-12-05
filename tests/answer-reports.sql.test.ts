import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * The Supabase migrations, run for real in an in-memory Postgres (PGlite), with
 * Supabase's roles and its default grants (new tables and functions are open to
 * anon and authenticated until a migration takes that back).
 */
const DIR = join(__dirname, '..', 'supabase', 'migrations');
const reporter = (n: number) => n.toString(16).padStart(64, '0');

let db: PGlite;

async function as<T>(role: string, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec(`set role ${role}`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec('reset role');
  }
}

const report = (clue: string, guess: string, who: string, mode = 'classic', build = '0.1.0+abc1234', role = 'anon') =>
  as<{ r: string }>(role, 'select public.report_answer($1, $2, $3, $4, $5) as r', [clue, guess, mode, build, who]).then((rows) => rows[0].r);

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role somebody nologin;
    grant usage on schema public to anon, authenticated, somebody;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on sequences to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `);
  for (const file of readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(DIR, file), 'utf8'));
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe('answer reports (report_answer)', () => {
  it('groups spellings that differ in case, spacing and punctuation', async () => {
    const clue = 'kg_drink|member_of|inv';
    expect(await report(clue, 'Kool-Aid', reporter(1))).toBe('ok');
    expect(await report(clue, '  kool aid ', reporter(2), 'daily')).toBe('ok');
    expect(await report(clue, 'KOOL AID!', reporter(3), 'crazy', '0.1.1+def5678')).toBe('ok');
    expect(await report(clue, 'The Kool’Aid', reporter(4), 'daily')).toBe('ok');
    // Another clue is another group.
    expect(await report('kg_dish|member_of|inv', 'Kool-Aid', reporter(1))).toBe('ok');
    const rows = (await db.query<{ clue_id: string; norm_guess: string; sample_guess: string; reports: number; modes: string[]; builds: string[]; status: string }>(
      'select clue_id, norm_guess, sample_guess, reports, modes, builds, status from public.answer_reports order by id')).rows;
    expect(rows).toEqual([
      { clue_id: clue, norm_guess: 'koolaid', sample_guess: 'Kool-Aid', reports: 4, modes: ['classic', 'daily', 'crazy'], builds: ['0.1.0+abc1234', '0.1.1+def5678'], status: 'new' },
      { clue_id: 'kg_dish|member_of|inv', norm_guess: 'koolaid', sample_guess: 'Kool-Aid', reports: 1, modes: ['classic'], builds: ['0.1.0+abc1234'], status: 'new' },
    ]);
  });

  it('counts one reporter once per group', async () => {
    const clue = 'kg_drink|member_of|inv';
    expect(await report(clue, 'Sunny D', reporter(10))).toBe('ok');
    expect(await report(clue, 'sunny-d', reporter(10))).toBe('duplicate');
    expect(await report(clue, 'Sunny D', reporter(10), 'daily', '0.2.0', 'authenticated')).toBe('duplicate');
    expect(await report(clue, 'Sunny D', reporter(11))).toBe('ok');
    const [row] = (await db.query<{ reports: number; modes: string[] }>(`select reports, modes from public.answer_reports where norm_guess = 'sunnyd'`)).rows;
    expect(row).toEqual({ reports: 2, modes: ['classic'] });
  });

  it('refuses malformed input', async () => {
    const ok = ['kg_drink|member_of|inv', 'Diet Coke', 'classic', '0.1.0+abc', reporter(20)] as const;
    const call = (i: number, value: string | null) => {
      const args: (string | null)[] = [...ok];
      args[i] = value;
      return as<{ r: string }>('anon', 'select public.report_answer($1, $2, $3, $4, $5) as r', args).then((rows) => rows[0].r);
    };
    for (const [i, bad] of [
      [0, ''], [0, 'x'.repeat(301)], [0, 'clue\nid'], [0, null],
      [1, ''], [1, '   '], [1, 'x'.repeat(121)], [1, '!!!'], [1, null],
      [2, 'free'], [2, 'Classic'], [2, null],
      [3, ''], [3, 'x'.repeat(41)], [3, '0.1 beta'], [3, null],
      [4, 'abc'], [4, reporter(20).toUpperCase().replace(/0/g, 'A')], [4, reporter(20) + '0'], [4, null],
    ] as const) expect(await call(i, bad), `${i}=${bad}`).toBe('invalid');
    expect(await call(1, 'x'.repeat(120))).toBe('ok');
    expect((await db.query(`select 1 from public.answer_reports where sample_guess = 'Diet Coke'`)).rows).toHaveLength(0);
  });

  it('limits each reporter to 20 calls an hour', async () => {
    const who = reporter(30);
    for (let i = 0; i < 20; i++) expect(await report(`clue_${i}|member_of|inv`, 'guess', who)).toBe('ok');
    expect(await report('clue_x|member_of|inv', 'guess', who)).toBe('rate_limited');
    // Duplicates count too, and nothing was stored for the refused call.
    expect((await db.query(`select 1 from public.answer_reports where clue_id = 'clue_x|member_of|inv'`)).rows).toHaveLength(0);
    expect(await report('clue_x|member_of|inv', 'guess', reporter(31))).toBe('ok');
    // An hour later the reporter may report again.
    await db.exec(`update public.answer_report_rate set at = at - interval '61 minutes' where reporter = '${who}'`);
    expect(await report('clue_y|member_of|inv', 'guess', who)).toBe('ok');
  });

  it('caps everyone together at 500 calls in 10 minutes', async () => {
    await db.exec('delete from public.answer_report_rate');
    for (let i = 0; i < 500; i++) expect(await report('kg_cap|member_of|inv', `guess ${i}`, reporter(1000 + i))).toBe('ok');
    expect(await report('kg_cap|member_of|inv', 'one more', reporter(5000))).toBe('rate_limited');
    await db.exec(`update public.answer_report_rate set at = at - interval '11 minutes'`);
    expect(await report('kg_cap|member_of|inv', 'one more', reporter(5000))).toBe('ok');
    // Rows older than an hour are cleared as calls come in.
    await db.exec(`update public.answer_report_rate set at = at - interval '2 hours'`);
    expect(await report('kg_cap|member_of|inv', 'and another', reporter(5001))).toBe('ok');
    expect((await db.query<{ n: number }>('select count(*)::int as n from public.answer_report_rate')).rows[0].n).toBe(1);
  });

  it('gives the public key no way into the tables', async () => {
    for (const role of ['anon', 'authenticated']) {
      for (const table of ['answer_reports', 'answer_report_hits', 'answer_report_rate']) {
        await expect(as(role, `select * from public.${table}`)).rejects.toThrow(/permission denied/);
        await expect(as(role, `delete from public.${table}`)).rejects.toThrow(/permission denied/);
      }
      await expect(as(role, `insert into public.answer_reports (clue_id, norm_guess, sample_guess) values ('a|b', 'x', 'x')`)).rejects.toThrow(/permission denied/);
      await expect(as(role, `update public.answer_reports set status = 'approved'`)).rejects.toThrow(/permission denied/);
      await expect(as(role, `insert into public.answer_report_hits (report_id, reporter) values (1, '${reporter(1)}')`)).rejects.toThrow(/permission denied/);
    }
    // A role that wasn't granted it can't call the function (execute was revoked from public).
    await expect(report('kg_drink|member_of|inv', 'x', reporter(9), 'classic', '1', 'somebody')).rejects.toThrow(/permission denied/);
  });

  it('runs with a fixed search path, as a definer', async () => {
    const [fn] = (await db.query<{ secdef: boolean; config: string[] }>(
      `select prosecdef as secdef, proconfig as config from pg_proc where proname = 'report_answer'`)).rows;
    expect(fn.secdef).toBe(true);
    expect(fn.config).toEqual(['search_path=""']);
  });
});

describe('classic boards (classic_scores)', () => {
  const row = { board: 'classic:mixed:classic:single', name: 'Ada', score: 540, chain: 3, points: 180, avg_ms: 4200, answers: ['a', 'b', 'c'], build: '0.1.0+abc' };
  const insert = (r: Record<string, unknown>, role = 'anon') => as(role,
    'insert into public.classic_scores (board, name, score, chain, points, avg_ms, answers, build) values ($1, $2, $3, $4, $5, $6, $7, $8)',
    [r.board, r.name, r.score, r.chain, r.points, r.avg_ms, r.answers, r.build]);

  it('takes valid runs from the public key and shows each name’s best', async () => {
    await insert(row);
    await insert({ ...row, score: 600, avg_ms: 9000 }, 'authenticated');
    await insert({ ...row, name: 'ADA', score: 100 });
    await insert({ ...row, name: 'Grace', score: 600, chain: 3, avg_ms: 3000 });
    await insert({ ...row, board: 'classic:soccer:expert:several', name: 'Ada' });
    const best = await as<{ name: string; score: number; avg_ms: number }>('anon',
      `select name, score, avg_ms from public.classic_best where board = 'classic:mixed:classic:single' order by score desc, chain desc, avg_ms`);
    expect(best).toEqual([{ name: 'Grace', score: 600, avg_ms: 3000 }, { name: 'Ada', score: 600, avg_ms: 9000 }]);
  });

  it('refuses runs outside the rules', async () => {
    for (const bad of [
      { board: 'free:mixed:classic:single' }, { board: 'classic:mixed:classic:crazy' }, { board: 'daily:2026-12-04' },
      { name: '' }, { name: ' Ada' }, { name: 'x'.repeat(21) },
      { score: 901 }, { score: -1 }, { chain: 0, answers: [] }, { points: 301 }, { avg_ms: 600001 },
      { answers: ['a', 'b'] }, { build: 'x'.repeat(41) },
    ]) await expect(insert({ ...row, ...bad }), JSON.stringify(bad)).rejects.toThrow();
  });

  it('lets nobody change or delete a run with the public key', async () => {
    for (const role of ['anon', 'authenticated']) {
      await expect(as(role, `update public.classic_scores set score = 0`)).rejects.toThrow(/permission denied/);
      await expect(as(role, `delete from public.classic_scores`)).rejects.toThrow(/permission denied/);
      await expect(as(role, `insert into public.classic_scores (created_at, board, name, score, chain, avg_ms, answers) values ('2020-01-01', 'classic:mixed:classic:single', 'X', 1, 1, 1, '{a}')`)).rejects.toThrow(/permission denied/);
    }
  });

  it('leaves the old leaderboard as it was', async () => {
    await as('anon', `insert into public.leaderboard (board, name, score, points, avg_ms, answers) values ('free:mixed:classic:single', 'Ada', 3, 50, 4000, '{a,b,c}')`);
    expect(await as('anon', 'select name, score from public.leaderboard_best')).toEqual([{ name: 'Ada', score: 3 }]);
  });
});
