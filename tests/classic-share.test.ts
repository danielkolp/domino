import { describe, expect, it } from 'vitest';
import { chooseRoute, prepareNext, startRun, submit, type Run, type StartOptions } from '../src/engine/game';
import { scoreOf } from '../src/engine/score';
import { scorecard } from '../src/engine/share';
import { scoreKey } from '../src/state/storage';
import { g } from './helpers';

function play(opts: StartOptions, answers: number): Run {
  let run = startRun(g, opts);
  for (let i = 0; i < 200 && !run.over && run.chain.length < answers; i++) {
    if (run.active) run = submit(g, run, g.entities.get(run.active.picked.viable[0])!.name, 1500).run;
    else if (run.classic?.fork) run = chooseRoute(g, run, i % 2 ? 'risky' : 'safe');
    else run = prepareNext(g, run);
  }
  return run;
}

describe('Classic scorecard', () => {
  it('leads with the score and never names an answer', () => {
    const run = play({ mode: 'free', seed: 'SHARE-1', roguelike: true }, 8);
    expect(run.chain.length).toBeGreaterThan(3);
    const text = scorecard(run);
    expect(text).toContain(`SCORE ${scoreOf(run.chain)} · CHAIN ${run.chain.length}`);
    expect(text.split('\n')[0]).toMatch(/CLASSIC$/);
    for (const l of run.chain) {
      const name = g.entities.get(l.answer)?.name ?? l.typed;
      if (name.length > 3) expect(text.toLowerCase()).not.toContain(name.toLowerCase());
    }
  });

  it('leaves the Daily card as it was', () => {
    const run = play({ mode: 'daily', seed: 'DAILY-2026-12-05', dateKey: '2026-12-05' }, 4);
    const text = scorecard(run);
    expect(text).not.toContain('SCORE');
    expect(text).not.toContain('CLASSIC');
    expect(text.split('\n')[1]).toMatch(/^CHAIN \d+/);
  });
});

describe('score bests', () => {
  it('are kept apart for Daily, Classic and Crazy', () => {
    const classic = { level: 0, ricochetUsed: false };
    const keys = [
      scoreKey({ mode: 'daily' }),
      scoreKey({ mode: 'free', classic }),
      scoreKey({ mode: 'free', classic, multi: true }),
      scoreKey({ mode: 'free', crowd: true }),
      scoreKey({ mode: 'free' }),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });
});
