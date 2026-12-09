import { describe, expect, it } from 'vitest';
import { chooseRoute, prepareNext, ricochet, startRun, submit, type Run, type StartOptions } from '../src/engine/game';
import { MAX_LEVEL, multAt, scoreOf } from '../src/engine/score';
import { g } from './helpers';

function answerRound(run: Run): Run {
  const a = run.active!;
  for (const id of [...a.picked.viable, ...a.picked.question.answers]) {
    if (!run.active || run.active.n !== a.n || run.over) break;
    run = submit(g, run, g.entities.get(id)!.name, 1000).run;
  }
  return run;
}

interface Step { level: number; route?: string; mult?: number; n: number }

/** Play Classic, taking `choice` at every fork, and record the level each round was played at. */
function play(opts: StartOptions, answers: number, choice: 'safe' | 'risky'): { run: Run; steps: Step[] } {
  let run = startRun(g, { roguelike: true, ...opts });
  const steps: Step[] = [];
  for (let i = 0; i < 400 && !run.over && (run.chain.length < answers || !run.active); i++) {
    if (run.active) {
      steps.push({ level: run.classic!.level, route: run.active.route, mult: run.active.mult, n: run.active.n });
      run = answerRound(run);
    // Perks are tested in lives.test.ts; here they are passed up.
    } else if (run.classic?.offer) run = { ...run, classic: { ...run.classic, offer: undefined } };
    else if (run.classic?.fork) run = chooseRoute(g, run, choice);
    else run = prepareNext(g, run);
  }
  return { run, steps };
}

describe('Classic scoring', () => {
  it('climbs x1.5, x2, x2.5, x3 on Risky and caps there', () => {
    const risky: number[] = [];
    for (let s = 0; s < 8 && risky.length < 6; s++) {
      const { run, steps } = play({ mode: 'free', seed: `SCORE-${s}` }, 40, 'risky');
      const mults = run.chain.filter((l) => l.route === 'risky').map((l) => l.mult!);
      if (mults.length > risky.length) risky.splice(0, risky.length, ...mults);
      for (const step of steps) if (step.route === 'risky') expect(step.mult).toBe(multAt(step.level + 1));
      // The level only ever rises by one per Risky round and never past the cap.
      for (let i = 1; i < steps.length; i++) {
        const prev = steps[i - 1];
        expect(steps[i].level).toBe(prev.route === 'risky' ? Math.min(MAX_LEVEL, prev.level + 1) : prev.level);
      }
    }
    expect(risky.length).toBeGreaterThanOrEqual(5);
    expect(risky.slice(0, 5)).toEqual([1.5, 2, 2.5, 3, 3]);
  });

  it('keeps the level on Safe, scores x1, and derives the score from the chain', () => {
    for (let s = 0; s < 3; s++) {
      const { run, steps } = play({ mode: 'free', seed: `SAFE-${s}` }, 20, 'safe');
      expect(steps.every((x) => x.level === 0)).toBe(true);
      for (const l of run.chain) {
        expect(l.mult).toBe(1);
        expect(l.scored).toBe(l.points);
        expect(l.route === undefined || l.route === 'safe').toBe(true);
      }
      expect(scoreOf(run.chain)).toBe(run.chain.reduce((sum, l) => sum + l.scored!, 0));
    }
  });

  it('multiplies every answer of a several-mode Risky round and raises the level once', () => {
    let seen = 0;
    for (let s = 0; s < 10 && !seen; s++) {
      const { run, steps } = play({ mode: 'free', seed: `MULTI-SCORE-${s}`, multi: true }, 30, 'risky');
      for (const step of steps.filter((x) => x.route === 'risky')) {
        const links = run.chain.filter((l) => l.n === step.n);
        if (links.length < 2) continue;
        seen++;
        for (const l of links) {
          expect(l.mult).toBe(step.mult);
          expect(l.scored).toBe(Math.round(l.points! * step.mult!));
        }
        const after = steps.find((x) => x.n === step.n + 1);
        if (after) expect(after.level).toBe(Math.min(MAX_LEVEL, step.level + 1));
      }
      expect(scoreOf(run.chain)).toBe(run.chain.reduce((sum, l) => sum + l.scored!, 0));
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('Ricochet resets the level', () => {
    for (let s = 0; s < 8; s++) {
      const { run } = play({ mode: 'free', seed: `SCORE-${s}` }, 12, 'risky');
      if (!run.active || !(run.classic!.level > 0)) continue;
      const r = ricochet(g, run);
      if (!r.ok) continue;
      expect(r.run.classic!.level).toBe(0);
      expect(r.run.active!.mult).toBe(1);
      expect(scoreOf(r.run.chain)).toBe(scoreOf(run.chain));
      return;
    }
    throw new Error('no Classic run reached a level above 0 with Ricochet available');
  });
});
