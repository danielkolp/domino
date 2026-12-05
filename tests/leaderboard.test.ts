import { describe, expect, it } from 'vitest';
import { startRun, submit, type Run } from '../src/engine/game';
import { boardFor, cleanName, entryFor, placeOf, submitEntry, topOf } from '../src/engine/leaderboard';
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
