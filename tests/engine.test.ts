import { bestFor, bestKey, load } from '../src/state/storage';
import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, runTier, tierFor, TIERS, type Difficulty } from '../src/config/difficulty';
import { dailyNumber, dailySeed } from '../src/engine/daily';
import { giveUp, startRun, submit, timeout, type Run } from '../src/engine/game';
import { judge } from '../src/engine/matcher';
import { questionsFor } from '../src/engine/questions';
import { difficultyOf } from '../src/engine/selector';
import { scorecard } from '../src/engine/share';
import { LocalGraphSource } from '../src/engine/source';
import { getGraph, STARTERS } from '../src/graph/index';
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

  it('giving up ends the run and shows what would have counted', () => {
    const run = playScripted('GIVEUP', 3);
    const over = giveUp(g, run, 'no idea');
    expect(over.active).toBeNull();
    expect(over.chain.length).toBe(3);
    expect(over.over).toMatchObject({ reason: 'gave_up', typed: 'no idea' });
    expect(over.over?.examples.length).toBeGreaterThan(0);
    expect(over.over?.explanation.length).toBeGreaterThan(5);
    expect(giveUp(g, over, '')).toBe(over);
  });

  it('a provably wrong answer ends the run', () => {
    let run = startRun(g, { mode: 'free', seed: 'WRONG', starters: STARTERS });
    const question = questionsFor(g, 'germany').find((q) => q.id === 'germany|capital|fwd')!;
    const active = run.active!;
    run = { ...run, active: { ...active, subject: 'germany', picked: { ...active.picked, question } }, used: ['germany'] };
    const res = submit(g, run, 'Munich', 1000);
    run = res.run;
    expect(res.verdict.kind).toBe('wrong');
    expect(run.over?.reason).toBe('wrong');
    expect(run.over?.typed).toBe('Munich');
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
  it('shares the same clock across modes and increases the clue target', () => {
    const modes = Object.keys(DIFFICULTIES) as Difficulty[];
    expect(modes.map((mode) => DIFFICULTIES[mode].label)).toEqual(['Easy', 'Medium', 'Hard', 'Expert', 'Deathwish']);
    for (const tier of TIERS) {
      expect(modes.map((mode) => runTier(tier.from, mode).seconds)).toEqual(modes.map(() => tier.seconds));
    }
    const targets = modes.map((mode) => runTier(1, mode).target);
    for (let i = 1; i < targets.length; i++) expect(targets[i]).toBeGreaterThan(targets[i - 1]);
  });

  // Easy and Medium both open on familiar categories (for variety), so Medium only has to be no easier.
  it('selects harder openings for Deathwish across the same set of seeds', () => {
    const total = (difficulty: Difficulty) => Array.from({ length: 8 }, (_, n) => {
      const run = startRun(g, { mode: 'free', seed: `METER-${n}`, difficulty });
      expect(run.active!.picked.viable.length).toBeGreaterThan(0);
      return run.active!.picked.difficulty;
    }).reduce((a, b) => a + b, 0);
    const modes = Object.keys(DIFFICULTIES) as Difficulty[];
    const measured = modes.map(total);
    expect(measured[1]).toBeGreaterThanOrEqual(measured[0]);
    for (let i = 2; i < measured.length; i++) expect(measured[i]).toBeGreaterThan(measured[i - 1]);
  });

  it('offers familiar Easy prompts and accepts short answers to them', () => {
    const women = startRun(g, { mode: 'free', seed: 'EASY-WOMAN', difficulty: 'relaxed', starters: ['kg_woman'] });
    expect(women.active?.picked.question.text).toBe('Name a woman.');
    expect(submit(g, women, 'Beyonce', 1000).verdict.kind).toBe('accept');

    const technology = startRun(g, { mode: 'free', seed: 'EASY-AI', difficulty: 'relaxed', starters: ['tech_chatgpt'] });
    expect(technology.active?.picked.question.text).toBe('What kind of technology lets ChatGPT generate replies?');
    for (const answer of ['AI', 'A.I.', 'Generative AI', 'large language model']) {
      expect(submit(g, technology, answer, 1000).verdict.kind, answer).toBe('accept');
    }
  });

  it('keeps an Easy football list accessible after the opener', () => {
    let run = startRun(g, { mode: 'free', seed: 'EASY-FOOTBALL-LIST', difficulty: 'relaxed', topic: 'soccer', multi: true, starters: ['kg_footballer'] });
    expect(run.active?.prompt).toBe('Name 3 footballers.');
    for (const name of ['Messi', 'Cristiano Ronaldo', 'Pele']) {
      const result = submit(g, run, name, 1000);
      expect(result.verdict.kind).toBe('accept');
      run = result.run;
    }
    expect(run.active?.need).toBe(3);
    expect(run.active?.picked.question.rel).not.toMatch(/^(?:started|scored)_at$/);
    expect(run.active!.picked.difficulty).toBeLessThan(2);
  });

  it('preserves existing records and separates Hard and Deathwish', () => {
    const saved = { ...load(), best: 18, bests: { 'mixed:relaxed': 35, 'mixed:expert': 9, 'soccer:classic:several': 22 } };
    expect(bestFor(saved, { difficulty: 'classic' })).toBe(18);
    expect(bestFor(saved, { difficulty: 'relaxed' })).toBe(35);
    expect(bestFor(saved, { difficulty: 'expert' })).toBe(9);
    expect(bestFor(saved, { topic: 'soccer', difficulty: 'classic', multi: true })).toBe(22);
    expect(bestFor(saved, { difficulty: 'deathwish' })).toBe(0);
    expect(bestKey({ difficulty: 'hard' })).toBe('mixed:hard');
    expect(bestKey({ difficulty: 'deathwish', multi: true })).toBe('mixed:deathwish:several');
  });

  it('keeps Easy runs on easier questions than Hard runs', () => {
    const mean = (difficulty: Difficulty) => {
      const ds: number[] = [];
      for (let i = 0; i < 6; i++) {
        let run = startRun(g, { mode: 'free', difficulty, seed: `MODES-${i}` });
        for (let n = 0; n < 12 && run.active; n++) {
          ds.push(run.active.picked.difficulty);
          run = submit(g, run, g.entities.get(run.active.picked.viable[0])!.name, 1000).run;
        }
      }
      return ds.reduce((a, b) => a + b, 0) / ds.length;
    };
    const easy = mean('relaxed');
    const hard = mean('expert');
    expect(easy).toBeLessThan(2);
    expect(hard - easy).toBeGreaterThan(1);
  });

  it('keeps the daily profile and opening regardless of free-play settings', () => {
    const source = new LocalGraphSource(getGraph());
    const options = { mode: 'daily' as const, seed: dailySeed('2026-12-01'), dateKey: '2026-12-01' };
    expect(source.start({ ...options, topic: 'lol', difficulty: 'deathwish', multi: true })).toEqual(source.start(options));
  });

  it('plays through every topic in each mode, staying in the chosen question pool', () => {
    const source = new LocalGraphSource(getGraph());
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

describe('question difficulty', () => {
  const byText = (text: string) => {
    for (const id of g.entities.keys()) {
      const q = questionsFor(g, id).find((x) => x.text.replace(/\*/g, '') === text);
      if (q) return difficultyOf(g, q, q.answers);
    }
    throw new Error(`No question "${text}"`);
  };

  it('rates broad prompts easiest and stacked conditions harder', () => {
    const woman = byText('Name a woman.');
    const fruit = byText('Name a fruit.');
    const astronomer = byText('Name an astronomer born in what is now Germany.');
    const monotreme = byText('Name a monotreme.');
    expect(woman).toBe(1);
    expect(fruit).toBe(1);
    // Kepler is famous, but naming a German astronomer is still a real ask: harder than a broad prompt.
    expect(astronomer).toBeGreaterThan(1.5);
    // An obscure category is harder than a famous one, even with a famous member.
    expect(monotreme).toBeGreaterThan(1.5);
  });
});
