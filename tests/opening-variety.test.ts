import { afterEach, describe, expect, it, vi } from 'vitest';
import { advanceNow, startRun, submit, type StartOptions } from '../src/engine/game';
import { openingKey } from '../src/engine/opening-variety';
import { load, openingHistory, rememberPrompt } from '../src/state/storage';
import { g } from './helpers';

const keyOf = (run: ReturnType<typeof startRun>) => openingKey(run.active!.picked.question.text);
const base = { mode: 'free', roguelike: true } as const;

afterEach(() => vi.unstubAllGlobals());

describe('variety across regular runs', () => {
  it('remembers visible early clues from only the last five runs, even without a result', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k), setItem: (k: string, v: string) => data.set(k, v) });
    for (let i = 1; i <= 6; i++) {
      rememberPrompt(`Name a Group ${i}.`, `run-${i}`, 1);
      rememberPrompt(`Name an *Alias* ${i}!`, `run-${i}`, 3);
      rememberPrompt(`Name a Late ${i}.`, `run-${i}`, 4);
    }
    rememberPrompt('Name a challenge clue.');
    const saved = load();
    expect(saved.recentOpeningRuns.map((r) => r.seed)).toEqual(['run-2', 'run-3', 'run-4', 'run-5', 'run-6']);
    expect(openingHistory(saved)).toContain('name alias 6');
    expect(openingHistory(saved)).not.toContain('name group 1');
    expect(openingHistory(saved)).not.toContain('name late 6');
    expect(openingHistory(saved)).not.toContain('name challenge clue');
  });

  it('avoids a recent starter even when the same seed would pick it again', () => {
    const opts = { ...base, seed: 'opening-repeat' };
    const old = startRun(g, opts);
    const previous = old.active!.picked.question.text.toLowerCase().replace(/[.!?]+$/, '!');
    expect(keyOf(startRun(g, { ...opts, recentOpenings: [openingKey(previous)] }))).not.toBe(keyOf(old));
  });

  it('finds fresh linked follow-ups instead of repeatedly taking an early stale clue', () => {
    let alternate = 0;
    let linked = 0;
    for (let i = 0; i < 12; i++) {
      const run = startRun(g, { ...base, seed: `opening-linked-${i}` });
      const answer = g.entities.get(run.active!.picked.viable[0])!.name;
      const next = (r: typeof run) => advanceNow(g, submit(g, r, answer, 1000).run);
      const before = next(run);
      if (!before.active || before.active.topicPivot) continue;
      linked++;
      const after = next({ ...run, recentOpenings: [keyOf(before)] });
      expect(after.active).not.toBeNull();
      expect(after.active!.topicPivot).not.toBe(true);
      if (keyOf(after) !== keyOf(before)) alternate++;
    }
    expect(linked).toBeGreaterThan(5);
    expect(alternate).toBeGreaterThan(5);
  }, 45_000);

  it('does not apply opening history to Daily, Crazy or shared challenges', () => {
    const modes: StartOptions[] = [
      { mode: 'daily', seed: 'DAILY-2026-12-08' },
      { mode: 'free', crowd: true, seed: 'GOLDEN-1' },
      { ...base, seed: 'shared', challenge: 'shared' },
    ];
    for (const opts of modes) {
      const before = startRun(g, opts);
      const after = startRun(g, { ...opts, recentOpenings: [keyOf(before)] });
      expect(after).toEqual(before);
    }
  });

  it('still opens when the only eligible prompt is recent', () => {
    const opts = { ...base, seed: 'limited', starters: ['lex_fruit'] };
    const before = startRun(g, opts);
    expect(keyOf(startRun(g, { ...opts, recentOpenings: [keyOf(before)] }))).toBe(keyOf(before));
  });
});
