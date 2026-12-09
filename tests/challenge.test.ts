import { describe, expect, it } from 'vitest';
import {
  challengeFor, challengeId, compareChains, decodeChallenge, decodeReply, encodeChallenge, encodeReply, openingMissed,
  replyFor, startOptionsFor, type ChallengePayload, type ReplyLink,
} from '../src/engine/challenge';
import { chooseRoute, prepareNext, startRun, submit, type Run, type StartOptions } from '../src/engine/game';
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

function play(opts: StartOptions, answers: number): Run {
  let run = startRun(g, opts);
  for (let i = 0; i < 200 && !run.over && run.chain.length < answers; i++) {
    if (run.active) run = answerRound(run);
    else if (run.classic?.fork) run = chooseRoute(g, run, i % 2 ? 'risky' : 'safe');
    else run = prepareNext(g, run);
  }
  return run;
}

const nameOf = (id: string) => g.entities.get(id)?.name;

describe('challenge links', () => {
  it('round-trips and replays the same opening whatever the recent prompts', () => {
    for (const opts of [
      { mode: 'free', seed: 'CH-1', roguelike: true },
      { mode: 'free', seed: 'CH-2', difficulty: 'hard', roguelike: true },
      { mode: 'free', seed: 'CH-3', multi: true, roguelike: true },
      { mode: 'free', seed: 'CH-4', topic: 'music', roguelike: true },
    ] as StartOptions[]) {
      const mine = play(opts, 4);
      const payload = challengeFor(mine)!;
      expect(payload).toBeTruthy();
      expect(decodeChallenge(`#c=${encodeChallenge(payload)}`)).toEqual(payload);
      const openerPrompt = promptKey({ text: mine.chain[0].text.replace(/^Name \d+ /, 'Name a ') });
      for (const recentPrompts of [undefined, [openerPrompt], mine.usedPrompts!]) {
        const start = { ...startOptionsFor(payload), recentPrompts };
        const theirs = startRun(g, start);
        expect(theirs.active!.picked.question.id).toBe(mine.chain[0].questionId);
        expect(theirs.active!.need).toBe(mine.active?.n === 1 ? mine.active.need : payload.n);
        expect(theirs.recentPrompts).toBeUndefined();
        expect(theirs.challenge).toBe(challengeId(payload));
        expect(theirs.classic).toEqual({ level: 0, ricochetUsed: false, lives: 3 });
        expect(openingMissed(theirs, payload)).toBe(false);
      }
      if (opts.multi && payload.n) expect(mine.chain.filter((l) => l.n === 1).length).toBe(payload.n);
    }
  });

  it('works for a run that ended on the opening clue', () => {
    let run = startRun(g, { mode: 'free', seed: 'CH-ZERO', roguelike: true });
    run = submit(g, run, 'zzzz qqqq', 500).run;
    run = { ...run, active: null, over: { reason: 'gave_up', question: run.active!.picked.question, examples: [], explanation: '', tier: 0 } };
    const payload = challengeFor(run)!;
    expect(startRun(g, startOptionsFor(payload)).active!.picked.question.id).toBe(run.over!.question!.id);
  });

  it('falls back to the seeded opening when the clue is gone', () => {
    const real = challengeFor(startRun(g, { mode: 'free', seed: 'CH-GONE', roguelike: true }))!;
    const payload: ChallengePayload = { ...real, h: '0' };
    const run = startRun(g, startOptionsFor(payload));
    expect(openingMissed(run, payload)).toBe(true);
    const seeded = startRun(g, { mode: 'free', seed: 'CH-GONE' });
    expect(run.active!.picked.question.id).toBe(seeded.active!.picked.question.id);
    expect(openingMissed(run, real)).toBe(false);
  });

  it('is null for Daily and Crazy', () => {
    expect(challengeFor(startRun(g, { mode: 'daily', seed: 'D', dateKey: '2026-12-07' }))).toBeNull();
    expect(challengeFor(startRun(g, { mode: 'free', seed: 'C', crowd: true }))).toBeNull();
  });

  it('never carries the opening clue\'s answers', () => {
    for (let i = 0; i < 12; i++) {
      const run = startRun(g, { mode: 'free', seed: `LEAK-${i}`, multi: i % 3 === 0, roguelike: true });
      const q = run.active!.picked.question;
      const token = encodeChallenge(challengeFor(run)!);
      const payload = decodeChallenge(token)!;
      const decoded = JSON.stringify(payload).toLowerCase();
      // The subject is the clue's own topic ("Name an emotion." about lex_emotion), so names are checked without it.
      // Nor with the fixed words of the link itself ("single", "classic").
      const rest = JSON.stringify({ ...payload, o: '', m: '', d: '' }).toLowerCase();
      for (const id of q.answers) {
        const e = g.entities.get(id)!;
        expect(decoded).not.toContain(id.toLowerCase());
        expect(token).not.toContain(id);
        for (const name of [e.name, ...e.aliases].filter((x) => x.length >= 4)) {
          expect(rest).not.toContain(JSON.stringify(name.toLowerCase()).slice(1, -1));
          expect(token).not.toContain(name);
        }
      }
      expect(decoded).not.toContain(q.id.toLowerCase());
    }
  });

  it('rejects malformed links', () => {
    const good = challengeFor(startRun(g, { mode: 'free', seed: 'CH-BAD', roguelike: true }))!;
    const enc = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url');
    for (const bad of [
      '', '#c=', 'not base64!!', '#c=%%%', enc([1, 2]), enc('x'), enc(null), Buffer.from('{oops').toString('base64url'),
      enc({ ...good, v: 2 }), enc({ ...good, d: 'impossible' }), enc({ ...good, t: 'nowhere' }), enc({ ...good, m: 'crowd' }),
      enc({ ...good, o: `${good.o}|rel|edge|answer` }), enc({ ...good, h: 'XYZ' }), enc({ ...good, n: 1 }), enc({ ...good, extra: 1 }),
      enc({ ...good, s: '' }), enc({ ...good, b: undefined }), 'A'.repeat(20_000),
    ]) expect(decodeChallenge(bad)).toBeNull();

    const run = play({ mode: 'free', seed: 'CH-REPLY', roguelike: true }, 3);
    const reply = replyFor(run, good, nameOf, 'Sam');
    expect(decodeReply(`#r=${encodeReply(reply)}`)).toEqual(reply);
    for (const bad of [
      { ...reply, sc: reply.len * 300 + 1 },
      { ...reply, sc: -1 },
      { ...reply, a: [['x'.repeat(41), 10, 'safe']] },
      { ...reply, a: [['x', 10, 'sideways']] },
      { ...reply, a: [['x', 301, 'safe']] },
      { ...reply, len: 70, a: Array.from({ length: 61 }, () => ['x', 10, '']) },
      { ...reply, name: 'x'.repeat(21) },
      { ...reply, name: 'a\u0000b' },
      { ...reply, more: true },
    ]) expect(decodeReply(enc(bad))).toBeNull();
    expect(decodeChallenge(`#c=${encodeReply(reply)}`)).toBeNull();
  });

  it('builds replies and compares chains', () => {
    const run = play({ mode: 'free', seed: 'CH-CMP', roguelike: true }, 70);
    const reply = replyFor(run, challengeFor(run)!, nameOf, '  A name that is far too long  ');
    expect(reply.a.length).toBe(Math.min(60, run.chain.length));
    expect(reply.len).toBe(run.chain.length);
    expect(reply.name!.length).toBeLessThanOrEqual(20);
    expect(reply.sc).toBe(run.chain.reduce((s, l) => s + (l.scored ?? 0), 0));
    for (const [label] of reply.a) expect(label.length).toBeLessThanOrEqual(40);

    const a: ReplyLink[] = [['Pelé', 50, ''], ['Brazil', 80, 'risky'], ['Rio', 20, 'safe']];
    const b: ReplyLink[] = [['pele', 50, ''], ['Argentina', 30, 'safe']];
    const cmp = compareChains(a, b);
    expect(cmp.divergeAt).toBe(1);
    expect(cmp.rows.map((r) => r.same)).toEqual([true, false, false]);
    expect(cmp.rows[2].theirs).toBeUndefined();
    expect(compareChains(a, a).divergeAt).toBeNull();
  });
});
