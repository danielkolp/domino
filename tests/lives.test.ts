import { describe, expect, it } from 'vitest';
import { advanceNow, giveUp, startRun, submit, timeout, type Run, type StartOptions } from '../src/engine/game';
import { questionsFor } from '../src/engine/questions';
import { g } from './helpers';

const start = (opts: Partial<StartOptions> = {}) => startRun(g, { mode: 'free', seed: 'LIVES-1', roguelike: true, ...opts });
const right = (run: Run) => g.entities.get(run.active!.picked.viable[0])!.name;

/** The run asking for Germany's capital, where another city is provably wrong. */
function capital(run: Run): Run {
  const question = questionsFor(g, 'germany').find((q) => q.id === 'germany|capital|fwd')!;
  const active = run.active!;
  return { ...run, active: { ...active, subject: 'germany', picked: { ...active.picked, question } }, used: ['germany'] };
}

describe('lives', () => {
  it('starts Classic with three, Deathwish with one, and leaves Daily and Crazy alone', () => {
    expect(start().classic!.lives).toBe(3);
    expect(start({ difficulty: 'deathwish' }).classic!.lives).toBe(1);
    expect(start({ crowd: true }).classic).toBeUndefined();
    expect(startRun(g, { mode: 'daily', seed: 'DAILY-2026-12-08', roguelike: true }).classic).toBeUndefined();
  });

  it('keeps the clue after a wrong answer and ends on the last life', () => {
    let run = capital(start());
    const clue = run.active!.picked.question.id;
    const [a, b, c] = ['Munich', 'Hamburg', 'Cologne'];
    let res = submit(g, run, a, 1000);
    expect(res.lifeLost).toBe(true);
    expect(res.run.classic).toMatchObject({ lives: 2, level: 0, miss: { reason: 'wrong' } });
    expect(res.run.active!.picked.question.id).toBe(clue);
    expect(res.run.classic!.miss!.examples.length).toBeGreaterThan(0);
    // The same wrong answer again is not a second mistake.
    const again = submit(g, res.run, a, 1500);
    expect(again.lifeLost).toBeUndefined();
    expect(again.run).toBe(res.run);
    run = submit(g, res.run, b, 2000).run;
    res = submit(g, run, c, 3000);
    expect(res.run.over?.reason).toBe('wrong');
  });

  it('swaps the clue after a timeout or a skip, then ends', () => {
    for (const miss of [timeout, giveUp]) {
      let run = start({ seed: 'LIVES-2' });
      run = advanceNow(g, submit(g, run, right(run), 1000).run);
      for (const lives of [2, 1]) {
        const before = run.active!;
        run = miss(g, run, '');
        expect(run.over).toBeUndefined();
        expect(run.classic!.lives).toBe(lives);
        expect(run.active!.picked.question.id).not.toBe(before.picked.question.id);
        expect(run.active!.n).toBe(before.n);
        expect(run.chain).toHaveLength(1);
      }
      expect(miss(g, run, '').over).toBeDefined();
    }
  });

  it('can miss the very first clue, and forgets the miss once an answer lands', () => {
    let run = giveUp(g, start({ seed: 'LIVES-3' }), '');
    expect(run.over).toBeUndefined();
    run = submit(g, run, right(run), 1000).run;
    expect(run.classic!.miss).toBeUndefined();
    expect(run.classic!.lives).toBe(2);
  });

  it('treats a run saved without lives as one mistake and out', () => {
    const run = capital(start());
    const old: Run = { ...run, classic: { level: 0, ricochetUsed: false } };
    expect(timeout(g, old, '').over?.reason).toBe('timeout');
    expect(submit(g, old, 'Munich', 1000).run.over?.reason).toBe('wrong');
  });
});
