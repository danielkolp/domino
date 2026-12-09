import { describe, expect, it } from 'vitest';
import { dailySeed } from '../src/engine/daily';
import {
  advanceNow, chooseRoute, clueHash, giveUp, isPending, prepareNext, startRun, submit, timeout, type Fork, type Run, type StartOptions,
} from '../src/engine/game';
import { key } from '../src/engine/normalize';
import { answerable } from '../src/engine/questions';
import { RISKY, routePreview } from '../src/engine/routes';
import { promptKey } from '../src/engine/selector';
import { g } from './helpers';

function answerRound(run: Run): Run {
  const a = run.active!;
  for (const id of [...a.picked.viable, ...a.picked.question.answers]) {
    if (!run.active || run.active.n !== a.n || run.over) break;
    run = submit(g, run, g.entities.get(id)!.name, 1000).run;
  }
  return run;
}

interface Played {
  run: Run;
  forks: { fork: Fork; before: Run }[];
  prepared: number;
}

/** Play a Classic run, recording every fork; `choose` picks a side. */
function play(opts: StartOptions, answers: number, choose = (i: number) => (i % 2 ? 'risky' : 'safe') as 'safe' | 'risky'): Played {
  let run = startRun(g, { roguelike: true, ...opts });
  const forks: Played['forks'] = [];
  let prepared = 0;
  for (let i = 0; i < 400 && !run.over && run.chain.length < answers; i++) {
    if (run.active) run = answerRound(run);
    // Perks are tested in lives.test.ts; here they are passed up.
    else if (run.classic?.offer) run = { ...run, classic: { ...run.classic, offer: undefined } };
    else if (run.classic?.fork) run = chooseRoute(g, run, choose(forks.length));
    else {
      const before = run;
      run = prepareNext(g, run);
      prepared++;
      if (run.classic?.fork) forks.push({ fork: run.classic.fork, before });
    }
  }
  return { run, forks, prepared };
}

const linkedTo = (from: string, subject: string) => subject === from
  || (g.out.get(from) ?? []).some((e) => e.o === subject) || (g.in.get(from) ?? []).some((e) => e.s === subject);

const SEEDS = Array.from({ length: 10 }, (_, i) => `ROUTE-${i}`);
const games = new Map<string, Played>();
const game = (seed: string, i: number) => {
  if (!games.has(seed)) {
    const difficulty = (['relaxed', 'classic', 'hard'] as const)[i % 3];
    games.set(seed, play({ mode: 'free', seed, difficulty, multi: i % 4 === 3 }, 18));
  }
  return games.get(seed)!;
};

describe('Classic forks', () => {
  it('pairs two genuinely linked clues, Risky harder and never thinner', () => {
    let total = 0;
    SEEDS.forEach((seed, i) => {
      for (const { fork, before } of game(seed, i).forks) {
        total++;
        const { safe, risky } = fork;
        const last = before.chain.at(-1)!;
        expect(fork.from).toBe(last.answer);
        expect(safe.n).toBe(last.n + 1);
        expect(risky.n).toBe(safe.n);
        expect(safe.topicPivot).toBeFalsy();
        expect(risky.topicPivot).toBeFalsy();
        expect(linkedTo(fork.from, safe.subject)).toBe(true);
        expect(linkedTo(fork.from, risky.subject)).toBe(true);
        expect(risky.subject).not.toBe(safe.subject);
        expect(promptKey(risky.picked.question)).not.toBe(promptKey(safe.picked.question));
        expect(risky.picked.open).toBeGreaterThanOrEqual(Math.max(RISKY.minOpen, safe.picked.open));
        expect(risky.picked.difficulty).toBeGreaterThanOrEqual(safe.picked.difficulty + RISKY.gap - 1e-9);
        expect(risky.picked.difficulty).toBeLessThanOrEqual(safe.tier.target + RISKY.above + 1e-9);
        expect(answerable(g, risky.picked.question, true)).toBe(true);
        expect(risky.need).toBe(safe.need);
        expect([safe.route, safe.mult, risky.route]).toEqual(['safe', 1, 'risky']);
        expect(before.usedQuestions).not.toContain(risky.picked.question.id);
      }
    });
    expect(total).toBeGreaterThan(5);
  });

  it('offers a fork on a fair share of rounds', () => {
    let forks = 0;
    let prepared = 0;
    SEEDS.forEach((seed, i) => {
      forks += game(seed, i).forks.length;
      prepared += game(seed, i).prepared;
    });
    const rate = forks / prepared;
    console.log(`fork rate ${(rate * 100).toFixed(1)}% over ${prepared} rounds`);
    // route-bench measures about 35% over 430 rounds; this smaller sample varies around it.
    expect(rate).toBeGreaterThan(0.25);
    expect(rate).toBeLessThan(0.75);
  });

  it('records only the chosen side', () => {
    SEEDS.forEach((seed, i) => {
      const { run } = game(seed, i);
      for (const id of run.usedQuestions) expect(run.usedQuestions.filter((x) => x === id)).toHaveLength(1);
    });
    const { forks } = game(SEEDS[0], 0);
    const { fork, before } = forks[0];
    const pending = before;
    const forked = prepareNext(g, pending);
    const risky = chooseRoute(g, forked, 'risky');
    expect(risky.active!.picked.question.id).toBe(fork.risky.picked.question.id);
    expect(risky.usedQuestions).not.toContain(fork.safe.picked.question.id);
    expect(risky.classic!.fork).toBeUndefined();
    expect(risky.active!.mult).toBe(1.5);
    const safe = chooseRoute(g, forked, 'safe');
    expect(safe.active!.picked.question.id).toBe(fork.safe.picked.question.id);
    expect(safe.usedQuestions).not.toContain(fork.risky.picked.question.id);
  });

  it('is deterministic', () => {
    const a = play({ mode: 'free', seed: 'ROUTE-DET' }, 12);
    const b = play({ mode: 'free', seed: 'ROUTE-DET' }, 12);
    expect(a.forks.map((f) => [f.fork.safe.picked.question.id, f.fork.risky.picked.question.id]))
      .toEqual(b.forks.map((f) => [f.fork.safe.picked.question.id, f.fork.risky.picked.question.id]));
    expect(a.run.usedQuestions).toEqual(b.run.usedQuestions);
  });

  it('never forks at the opening, in Daily or in Crazy, or without the opt-in', () => {
    const opening = startRun(g, { mode: 'free', seed: 'ROUTE-OPEN', roguelike: true });
    expect(opening.active!.route).toBeUndefined();
    expect(opening.classic).toEqual({ level: 0, ricochetUsed: false, lives: 3 });
    for (const opts of [
      { mode: 'daily', seed: dailySeed('2026-12-07'), dateKey: '2026-12-07', roguelike: true },
      { mode: 'free', seed: 'ROUTE-CRAZY', crowd: true, roguelike: true },
      { mode: 'free', seed: 'ROUTE-PLAIN' },
    ] as StartOptions[]) {
      let run = startRun(g, opts);
      expect(run.classic).toBeUndefined();
      for (let i = 0; i < 4 && run.active; i++) {
        run = answerRound(run);
        expect(isPending(run)).toBe(false);
        if (!run.over) expect(run.active).not.toBeNull();
      }
      for (const l of run.chain) expect([l.route, l.mult, l.scored]).toEqual([undefined, undefined, undefined]);
    }
  });

  it('is a safe no-op in the wrong state, and no clock action works while choosing', () => {
    const { forks } = game(SEEDS[1], 1);
    const { before } = forks[0];
    const forked = prepareNext(g, before);
    expect(prepareNext(g, forked)).toBe(forked);
    expect(timeout(g, before, '')).toBe(before);
    expect(giveUp(g, before, '')).toBe(before);
    expect(timeout(g, forked, '')).toBe(forked);
    expect(giveUp(g, forked, '')).toBe(forked);
    expect(submit(g, forked, 'anything', 10).run).toBe(forked);
    expect(chooseRoute(g, before, 'risky')).toBe(before);
    const active = chooseRoute(g, forked, 'safe');
    expect(chooseRoute(g, active, 'risky')).toBe(active);
    expect(prepareNext(g, active)).toBe(active);
    const plain = startRun(g, { mode: 'free', seed: 'ROUTE-NOOP' });
    expect(prepareNext(g, plain)).toBe(plain);
    expect(advanceNow(g, active)).toBe(active);
    expect(advanceNow(g, before).active).toBeTruthy();
  });

  it('previews the topic without naming an answer of that side', () => {
    let checked = 0;
    SEEDS.forEach((seed, i) => {
      for (const { fork, before } of game(seed, i).forks) {
        for (const side of [fork.safe, fork.risky]) {
          const { topic, domain } = routePreview(g, side);
          expect(topic.length).toBeGreaterThan(0);
          expect(domain).toBe(side.picked.domain);
          const t = key(topic);
          for (const id of side.picked.question.answers) {
            for (const k of g.keys.get(id) ?? []) {
              expect(k === t || (k.length >= 4 && t.includes(k))).toBe(false);
            }
          }
          checked++;
        }
        expect(fork.risky.picked.question.answers).not.toContain(fork.safe.subject);
        if (fork.safe.picked.question.answers.includes(fork.risky.subject)) expect(before.used).toContain(fork.risky.subject);
      }
    });
    expect(checked).toBeGreaterThan(0);
  });

  it('links the next clue from the accepting clue after an approved new answer', () => {
    const clue = 'kg_drink|member_of|inv';
    const related = new Set([
      ...(g.out.get('kg_drink') ?? []).filter((e) => e.rel === 'related_topic').map((e) => e.o),
      ...(g.in.get('kg_drink') ?? []).filter((e) => e.rel === 'related_topic').map((e) => e.s),
    ]);
    for (const roguelike of [true, false]) {
      let run = startRun(g, { mode: 'free', seed: 'KOOL', opening: { subject: 'kg_drink', qhash: clueHash(clue) }, roguelike });
      expect(run.active!.picked.question.id).toBe(clue);
      const res = submit(g, run, 'Kool-Aid', 1000);
      expect(res.verdict).toMatchObject({ kind: 'accept', id: 'ap_kool_aid' });
      run = roguelike ? advanceNow(g, res.run) : res.run;
      const next = run.active!;
      expect(next.topicPivot).toBeFalsy();
      expect(next.via).toBe('ap_kool_aid');
      expect(next.subject === 'kg_drink' || related.has(next.subject)).toBe(true);
    }
  });
});
