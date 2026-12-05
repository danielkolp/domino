import { describe, expect, it } from 'vitest';
import { dailySeed } from '../src/engine/daily';
import { startRun, submit, type Run, type StartOptions } from '../src/engine/game';
import { g } from './helpers';

/**
 * Daily and Crazy keep their rules through the Classic changes: the clues a fixed
 * seed serves, answering with the first viable answers, must not move.
 */
function clues(opts: StartOptions, rounds: number): string[] {
  let run: Run = startRun(g, opts);
  const seen: string[] = [];
  for (let i = 0; i < rounds && run.active; i++) {
    const active = run.active;
    seen.push(`${active.picked.question.id}${active.need ? ` x${active.need}` : ''}`);
    const pool = [...active.picked.viable, ...active.picked.question.answers];
    for (const id of pool) {
      if (!run.active || run.active.n !== active.n || run.over) break;
      run = submit(g, run, g.entities.get(id)!.name, 1000).run;
    }
  }
  return seen;
}

describe('Daily and Crazy sequences are unchanged', () => {
  it('daily', () => {
    for (const day of ['2026-12-07', '2026-12-08', '2026-12-09']) {
      expect(clues({ mode: 'daily', seed: dailySeed(day), dateKey: day }, 10)).toMatchSnapshot(day);
    }
  });

  it('crazy', () => {
    for (const seed of ['GOLDEN-1', 'GOLDEN-2']) {
      expect(clues({ mode: 'free', seed, crowd: true }, 4)).toMatchSnapshot(seed);
    }
  });
});
