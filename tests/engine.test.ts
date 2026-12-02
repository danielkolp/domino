import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, tierFor, TIERS, type Difficulty } from '../src/config/difficulty';
import { dailyNumber, dailySeed } from '../src/engine/daily';
import { startRun, submit, timeout, type Run } from '../src/engine/game';
import { judge } from '../src/engine/matcher';
import { questionsFor } from '../src/engine/questions';
import { difficultyOf } from '../src/engine/selector';
import { scorecard } from '../src/engine/share';
import { getSource } from '../src/engine/source';
import { FREE_STARTERS, STARTERS } from '../src/graph/index';
import { DOMAINS } from '../src/graph/schema';
import { g } from './helpers';

/** Play a run by always answering with the first viable answer. */
function playScripted(seed: string, steps: number): Run {
  let run = startRun(g, { mode: 'free', seed, starters: STARTERS });
  for (let i = 0; i < steps && run.active; i++) {
    const a = run.active.picked.viable[0];
    run = submit(g, run, g.entities.get(a)!.name, 2000).run;
  }
  return run;
}

describe('determinism', () => {
  it('same seed + same answers → same questions', () => {
    const a = playScripted('SEED-A', 15);
    const b = playScripted('SEED-A', 15);
    expect(a.usedQuestions).toEqual(b.usedQuestions);
    expect(a.chain.map((l) => l.answer)).toEqual(b.chain.map((l) => l.answer));
  });

  it('different seeds diverge', () => {
    const a = playScripted('SEED-A', 10);
    const b = playScripted('SEED-B', 10);
    expect(a.usedQuestions).not.toEqual(b.usedQuestions);
  });

  it('daily challenge is reproducible for a date', () => {
    const key = '2026-12-01';
    const r1 = startRun(g, { mode: 'daily', seed: dailySeed(key), dateKey: key, starters: STARTERS });
    const r2 = startRun(g, { mode: 'daily', seed: dailySeed(key), dateKey: key, starters: STARTERS });
    expect(r1.active!.picked.question.id).toBe(r2.active!.picked.question.id);
    expect(dailyNumber(key)).toBe(1);
    expect(dailyNumber('2026-12-31')).toBe(31);
  });
});

describe('run lifecycle', () => {
  it('accepts, advances, and never repeats an answer', () => {
    const run = playScripted('LIFE', 25);
    const answers = run.chain.map((l) => l.answer);
    expect(new Set(answers).size).toBe(answers.length);
    expect(run.chain.length).toBe(25);
    run.chain.forEach((l, i) => expect(l.tier).toBe(tierFor(i + 1).index));
  });

  it('timeout ends the run with examples and an explanation', () => {
    const run = startRun(g, { mode: 'free', seed: 'TIMEOUT', starters: STARTERS });
    const over = timeout(g, run, '');
    expect(over.active).toBeNull();
    expect(over.over?.reason).toBe('timeout');
    expect(over.over?.examples.length).toBeGreaterThan(0);
    expect(over.over?.explanation.length).toBeGreaterThan(5);
  });

  it('a provably wrong answer ends the run', () => {
    // Germany's capital is a hand-checked, complete fact: Munich is provably wrong.
    const base = startRun(g, { mode: 'free', seed: 'WRONG' });
    const question = questionsFor(g, 'germany').find((x) => x.id === 'germany|capital|fwd')!;
    let run: Run = {
      ...base,
      used: ['germany'],
      active: { ...base.active!, subject: 'germany', picked: { ...base.active!.picked, question, viable: question.answers, open: question.answers.length } },
    };
    const res = submit(g, run, 'Munich', 1000);
    run = res.run;
    expect(res.verdict.kind).toBe('wrong');
    expect(run.over?.reason).toBe('wrong');
    expect(run.over?.typed).toBe('Munich');
  });

  it('an open question never ends the run on an unconfirmed guess', () => {
    const run = startRun(g, { mode: 'free', seed: 'OPEN-1' });
    const q = run.active!.picked.question;
    if (q.closed) return;
    const res = submit(g, run, 'Definitely Not A Real Answer', 1000);
    expect(['unverified', 'near']).toContain(res.verdict.kind);
    expect(res.run.over).toBeUndefined();
  });

  it('explains the recorded birthplace when it contradicts the submitted answer', () => {
    const run = startRun(g, { mode: 'free', seed: 'PARIS', starters: ['paris'] });
    const active = run.active!;
    const question = questionsFor(g, 'paris').find((q) => q.id === 'paris|born_city|inv|philosopher')!;
    const result = submit(g, { ...run, active: { ...active, picked: { ...active.picked, question } } }, 'Albert Camus', 2000);
    expect(result.verdict.kind).toBe('wrong');
    expect(result.run.over?.correction).toBe('Albert Camus was born in Mondovi (now Dréan), Algeria.');
  });

  it('unverified answers keep the run alive', () => {
    const run = startRun(g, { mode: 'free', seed: 'UNV', starters: STARTERS });
    const res = submit(g, run, 'Zzyzx Qwertyuiop', 500);
    expect(res.verdict.kind).toBe('unverified');
    expect(res.run.active).toBeTruthy();
    expect(res.run.over).toBeUndefined();
  });

  it('dev startAt begins in a later tier', () => {
    const run = startRun(g, { mode: 'free', seed: 'T6', starters: STARTERS, startAt: TIERS[5].from });
    expect(run.active!.tier.index).toBe(5);
  });

  it('scorecard never leaks answers', () => {
    const run = playScripted('SHARE', 7);
    const over = timeout(g, run, '');
    const text = scorecard(over);
    expect(text).toMatch(/CHAIN 7/);
    for (const l of over.chain) expect(text).not.toContain(g.entities.get(l.answer)!.name);
  });
});

describe('run setup', () => {
  it('changes the question targets, not the time, between profiles', () => {
    const play = (difficulty: Difficulty) => startRun(g, {
      mode: 'free', difficulty, seed: 'PROFILES', starters: FREE_STARTERS,
    }).active!;
    const relaxed = play('relaxed');
    const classic = play('classic');
    const expert = play('expert');
    // Difficulty changes the prompts, not the clock.
    expect([relaxed.tier.seconds, classic.tier.seconds, expert.tier.seconds]).toEqual([60, 60, 60]);
    expect(relaxed.picked.difficulty).toBeLessThan(expert.picked.difficulty);
  });

  it('keeps the daily profile and opening regardless of free-play settings', () => {
    const source = getSource();
    const options = { mode: 'daily' as const, seed: dailySeed('2026-12-01'), dateKey: '2026-12-01' };
    expect(source.start({ ...options, topic: 'lol', difficulty: 'expert' })).toEqual(source.start(options));
  });

  it('plays through every topic in each mode, staying in the chosen question pool', () => {
    const source = getSource();
    for (const topic of DOMAINS) {
      for (const difficulty of Object.keys(DIFFICULTIES) as Difficulty[]) {
        let run = source.start({ mode: 'free', topic, difficulty, seed: 'TOPIC-COVERAGE' });
        for (let i = 0; i < 12; i++) {
          expect(run.active, `${topic}/${difficulty}, question ${i + 1}`).toBeTruthy();
          const { picked, subject } = run.active!;
          expect(questionsFor(g, subject, topic)).toContain(picked.question);
          const answer = source.entity(picked.viable[0])!;
          const result = source.submit(run, answer.name, 1000);
          expect(result.verdict.kind).toBe('accept');
          run = result.run;
        }
      }
    }
  });
});

/**
 * The reference chain from the brief. The selector picks among many questions,
 * so for each hop we check that SOME question about the current node accepts
 * the next answer, and that a run forced onto that question accepts it too.
 */
describe('reference chain', () => {
  const path: Array<[string, string]> = [
    ['europe', 'Germany'],
    ['germany', 'Porsche'],
    ['porsche', 'Ferdinand Porsche'],
    ['ferdinand_porsche', 'Austria-Hungary'],
    ['austria_hungary', 'Treaty of Trianon'],
    ['treaty_trianon', 'Romania'],
    ['romania', 'Henri Coandă'],
  ];

  it.each(path)('%s → %s', (node, answer) => {
    const used = new Set([node]);
    const qs = questionsFor(g, node).filter((qq) => judge(g, qq, answer, used).kind === 'accept');
    expect(qs.length, `no question about ${node} accepts "${answer}"`).toBeGreaterThan(0);
    const question = qs[0];
    const forced: Run = {
      mode: 'free',
      seed: 'FORCED',
      chain: [],
      used: [node],
      usedQuestions: [question.id],
      active: {
        n: 1,
        subject: node,
        tier: TIERS[0],
        picked: { question, viable: question.answers, open: question.answers.length, difficulty: difficultyOf(g, question, question.answers), domain: 'history' },
      },
    };
    const res = submit(g, forced, answer, 1000);
    expect(res.verdict.kind).toBe('accept');
    expect(res.run.chain[0].text).toBe(question.text);
  });

  it('includes the hand-written Transylvania question', () => {
    const t = questionsFor(g, 'treaty_trianon').find((x) => /Transylvania/.test(x.text));
    expect(t?.answers).toEqual(['romania']);
  });
});
