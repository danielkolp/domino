import { describe, expect, it } from 'vitest';
import { advanceNow, choosePerk, clueSeconds, giveUp, letterHint, prepareNext, roundSeconds, startRun, submit, timeout, type Run, type StartOptions } from '../src/engine/game';
import { MAX_LIVES, offerFor, type PerkId } from '../src/engine/perks';
import { rngFrom } from '../src/engine/rng';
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
        expect(run.active!.route).toBeUndefined();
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

/** A run just after its fifth answer, with a perk on offer. */
function atOffer(seed = 'PERK-1', opts: Partial<StartOptions> = {}): Run {
  let run = start({ seed, ...opts });
  for (let i = 0; i < 4; i++) run = advanceNow(g, submit(g, run, right(run), 1000).run);
  return submit(g, run, right(run), 1000).run;
}
const offering = (run: Run, id: PerkId): Run => ({ ...run, classic: { ...run.classic!, offer: [id] } });

describe('perks', () => {
  it('offers three after the fifth round, and holds the next clue until one is taken', () => {
    const run = atOffer();
    expect(run.classic!.offer).toHaveLength(3);
    expect(atOffer().classic!.offer).toEqual(run.classic!.offer);
    expect(prepareNext(g, run)).toBe(run);
    const taken = choosePerk(run, run.classic!.offer![0]);
    expect(taken.classic!.offer).toBeUndefined();
    expect(taken.classic!.perks).toEqual([run.classic!.offer![0]]);
    const next = prepareNext(g, taken);
    expect(next.active ?? next.classic!.fork).toBeTruthy();
  });

  it('adds a life and reloads Ricochet', () => {
    const run = atOffer();
    expect(choosePerk(offering(run, 'life'), 'life').classic!.lives).toBe(4);
    const spent: Run = { ...run, classic: { ...run.classic!, ricochetUsed: true } };
    expect(choosePerk(offering(spent, 'reload'), 'reload').classic!.ricochetUsed).toBe(false);
    expect(offerFor(rngFrom('x'), { lives: MAX_LIVES, ricochetUsed: false })).not.toContain('life');
    expect(offerFor(rngFrom('x'), { lives: MAX_LIVES, ricochetUsed: false })).not.toContain('reload');
  });

  it('gives extra time and a first letter, then runs out', () => {
    let run = advanceNow(g, offering(atOffer(), 'overtime'));
    expect(clueSeconds(run, run.active!)).toBe(roundSeconds(run.active!.tier) + 15);
    for (let i = 0; i < 4; i++) run = advanceNow(g, submit(g, run, right(run), 1000).run);
    expect(run.classic!.overtime).toBe(1);

    let hinted = advanceNow(g, offering(atOffer(), 'letter'));
    const best = letterHint(g, hinted)!;
    expect(hinted.active!.picked.question.answers.some((id) => g.entities.get(id)!.name.toUpperCase().startsWith(best))).toBe(true);
    for (let i = 0; i < 3; i++) hinted = advanceNow(g, submit(g, hinted, right(hinted), 1000).run);
    expect(letterHint(g, hinted)).toBeNull();
  });

  it('keeps Hot hand at ×2 or better, never above ×3', () => {
    let run = advanceNow(g, offering(atOffer(), 'hot'));
    for (let i = 0; i < 3; i++) run = advanceNow(g, submit(g, run, right(run), 1000).run);
    expect(run.chain.slice(-3).map((l) => l.mult)).toEqual([2, 2, 2]);
    expect(run.classic!.boost).toBe(0);
    const risky: Run = { ...run, classic: { ...run.classic!, boost: 1 }, active: { ...run.active!, route: 'risky', mult: 3 } };
    expect(submit(g, risky, right(risky), 1000).run.chain.at(-1)!.mult).toBe(3);
  });
});
