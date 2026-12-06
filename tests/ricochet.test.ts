import { describe, expect, it } from 'vitest';
import { canRicochet, chooseRoute, prepareNext, ricochet, startRun, submit, type Run, type StartOptions } from '../src/engine/game';
import { scoreOf } from '../src/engine/score';
import { promptKey } from '../src/engine/selector';
import { LocalGraphSource } from '../src/engine/source';
import { g } from './helpers';

function answerRound(run: Run): Run {
  const a = run.active!;
  for (const id of [...a.picked.viable, ...a.picked.question.answers]) {
    if (!run.active || run.active.n !== a.n || run.over) break;
    run = submit(g, run, g.entities.get(id)!.name, 1000).run;
  }
  return run;
}

/** Classic run with `answers` answers and a clue on screen. */
function reach(opts: StartOptions, answers: number): Run {
  let run = startRun(g, { roguelike: true, ...opts });
  for (let i = 0; i < 300 && !run.over && (run.chain.length < answers || !run.active); i++) {
    if (run.active) run = answerRound(run);
    else if (run.classic?.fork) run = chooseRoute(g, run, 'risky');
    else run = prepareNext(g, run);
  }
  return run;
}

describe('Ricochet', () => {
  it('swaps the clue once, keeping the chain and score', () => {
    // Some clue has no other linked branch (about one in ten): those seeds are skipped, not counted.
    let tried = 0;
    for (let s = 0; tried < 6 && s < 30; s++) {
      const run = reach({ mode: 'free', seed: `RICO-${s}`, multi: s % 3 === 2 }, 3 + (s % 6));
      if (run.over || !run.active || !canRicochet(run)) continue;
      const r = ricochet(g, run);
      // No branch to take: it isn't spent (tested below), and the clue stays.
      if (!r.ok) {
        expect(r.run).toBe(run);
        continue;
      }
      tried++;
      const old = run.active!;
      const next = r.run.active!;
      expect(next.route).toBe('ricochet');
      expect(next.mult).toBe(1);
      expect(next.n).toBe(old.n);
      expect(next.need).toBe(old.need);
      expect(next.topicPivot).toBeFalsy();
      expect(next.picked.question.id).not.toBe(old.picked.question.id);
      expect(promptKey(next.picked.question)).not.toBe(promptKey(old.picked.question));
      expect(run.usedQuestions).not.toContain(next.picked.question.id);
      expect(r.run.usedQuestions).toContain(old.picked.question.id);
      expect(r.run.usedQuestions).toContain(next.picked.question.id);
      expect(r.run.chain).toBe(run.chain);
      expect(scoreOf(r.run.chain)).toBe(scoreOf(run.chain));
      expect(r.run.classic).toMatchObject({ level: 0, ricochetUsed: true });
      // Genuinely linked: the last answer itself or a subject it has an edge with.
      const from = run.chain.at(-1)!.answer;
      const linked = next.subject === from || (g.out.get(from) ?? []).some((e) => e.o === next.subject)
        || (g.in.get(from) ?? []).some((e) => e.s === next.subject);
      expect(linked).toBe(true);

      expect(canRicochet(r.run)).toBe(false);
      const again = ricochet(g, r.run);
      expect(again).toEqual({ run: r.run, ok: false, reason: 'unavailable' });
      // Deterministic.
      expect(ricochet(g, run).run.active!.picked.question.id).toBe(next.picked.question.id);
      // The streak goes on from the new clue.
      const after = answerRound(r.run);
      expect(after.chain.length).toBeGreaterThan(run.chain.length);
      expect(after.chain.at(-1)!.route).toBe('ricochet');
    }
    expect(tried).toBe(6);
  });

  it('is unavailable before an answer, mid-round, while choosing, outside Classic', () => {
    const fresh = startRun(g, { mode: 'free', seed: 'RICO-OPEN', roguelike: true });
    expect(canRicochet(fresh)).toBe(false);
    expect(ricochet(g, fresh)).toEqual({ run: fresh, ok: false, reason: 'unavailable' });

    const multi = reach({ mode: 'free', seed: 'RICO-MID', multi: true }, 2);
    const a = multi.active!;
    const one = submit(g, multi, g.entities.get(a.picked.viable[0])!.name, 1000).run;
    if (one.active?.got?.length) expect(ricochet(g, one).ok).toBe(false);

    let pending = reach({ mode: 'free', seed: 'RICO-PEND' }, 2);
    pending = answerRound(pending);
    expect(pending.active).toBeNull();
    expect(ricochet(g, pending).run).toBe(pending);
    const forked = prepareNext(g, pending);
    if (forked.classic?.fork) expect(ricochet(g, forked).run).toBe(forked);

    let plain = startRun(g, { mode: 'free', seed: 'RICO-PLAIN' });
    plain = answerRound(plain);
    expect(canRicochet(plain)).toBe(false);
    expect(ricochet(g, plain).ok).toBe(false);
  });

  it('is not consumed when there is no linked branch', () => {
    const run = reach({ mode: 'free', seed: 'RICO-NONE' }, 2);
    const last = run.chain.at(-1)!;
    const stranded: Run = { ...run, chain: [...run.chain.slice(0, -1), { ...last, answer: 'zz_nowhere', subject: 'zz_nowhere', questionId: 'zz_nowhere|x|fwd' }] };
    const r = ricochet(g, stranded);
    expect(r).toEqual({ run: stranded, ok: false, reason: 'no-branch' });
    expect(canRicochet(r.run)).toBe(true);
  });

  it('refuses a live answer for a clue that is no longer on screen', () => {
    const source = new LocalGraphSource(g);
    for (let s = 0; s < 30; s++) {
      const run = reach({ mode: 'free', seed: `RICO-LIVE-${s}` }, 2);
      const r = ricochet(g, run);
      if (!r.ok || !source.canVerify(r.run)) continue;
      const q = r.run.active!.picked.question;
      const answer = r.run.active!.picked.viable.find((id) => g.entities.get(id)?.qid && !r.run.used.includes(id));
      if (!answer) continue;
      const ext = { qid: g.entities.get(answer)!.qid!, label: g.entities.get(answer)!.name };
      const stale = source.acceptExternal(r.run, ext, ext.label, 900, run.active!.picked.question.id);
      expect(stale.verdict.kind).toBe('unverified');
      expect(stale.run).toBe(r.run);
      const live = source.acceptExternal(r.run, ext, ext.label, 900, q.id);
      expect(live.verdict.kind).toBe('accept');
      expect(live.run.chain.at(-1)!.route).toBe('ricochet');
      return;
    }
    throw new Error('no verifiable clue after a Ricochet');
  });

  it('unverified answers never end the run or spend Ricochet', () => {
    const source = new LocalGraphSource(g);
    let checked = 0;
    for (let s = 0; s < 10; s++) {
      const run = reach({ mode: 'free', seed: `RICO-UNV-${s}` }, 2);
      const res = submit(g, run, 'Qwertyuiop Zxcvbnm', 1000);
      if (res.verdict.kind !== 'unverified') continue;
      checked++;
      expect(res.run).toBe(run);
      expect(res.run.over).toBeUndefined();
      expect(canRicochet(res.run)).toBe(true);
      // A lookup that could not finish ("unavailable") leaves the run to the player: nothing is accepted.
      const refused = source.acceptExternal(res.run, { qid: 'Q1', label: 'x' }, 'x', 1000, 'another|clue|fwd');
      expect(refused.run).toBe(run);
      expect(refused.run.classic!.ricochetUsed).toBe(false);
    }
    expect(checked).toBeGreaterThan(0);
  });
});
