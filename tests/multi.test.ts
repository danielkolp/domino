import { describe, expect, it } from 'vitest';
import { CROWD, crowdNeed } from '../src/config/difficulty';
import { needsAt, roundSeconds, startRun, submit } from '../src/engine/game';
import { tierFor } from '../src/config/difficulty';
import { g } from './helpers';

describe('crowd answers (Crazy mode)', () => {
  it('asks for more answers as the chain grows, and more on harder modes', () => {
    expect(crowdNeed(1)).toBe(10);
    expect(crowdNeed(4)).toBe(20);
    expect(crowdNeed(99)).toBe(50);
    expect(crowdNeed(1, 'relaxed')).toBeLessThan(crowdNeed(1, 'hard'));
    expect(needsAt({ crowd: true }, 1)[0]).toBe(10);
    expect(needsAt({ crowd: true }, 1)).toEqual([...needsAt({ crowd: true }, 1)].sort((a, b) => b - a));
    expect(roundSeconds(tierFor(1), 20, true)).toBe(CROWD.baseSeconds + 20 * CROWD.secondsPerAnswer);
  });

  it('opens with a crowd question and keeps the chain going', () => {
    let run = startRun(g, { mode: 'free', seed: 'CROWD', crowd: true });
    expect(run.crowd).toBe(true);
    expect(run.multi).toBeUndefined();
    const needs: number[] = [];
    for (let i = 0; i < 3 && run.active; i++) {
      const a = run.active;
      expect(a.need, a.picked.question.text).toBeGreaterThanOrEqual(5);
      expect(a.prompt).toMatch(new RegExp(`^Name ${a.need} `));
      needs.push(a.need!);
      const qid = a.picked.question.id;
      const byFame = [...a.picked.question.answers].sort((x, y) => g.entities.get(y)!.fame - g.entities.get(x)!.fame);
      for (const id of byFame) {
        if (run.active?.picked.question.id !== qid) break;
        run = submit(g, run, g.entities.get(id)!.name, 500).run;
      }
      expect(run.active?.picked.question.id, `round ${i + 1} should be complete`).not.toBe(qid);
    }
    expect(needs[0]).toBe(10);
    expect(run.chain.length).toBeGreaterThanOrEqual(needs.reduce((s, n) => s + n, 0));
  });

  it('never asks for a crowd in the default mode', () => {
    for (let i = 0; i < 20; i++) {
      expect(startRun(g, { mode: 'free', seed: `single-${i}` }).active!.need).toBeUndefined();
    }
  });
});
