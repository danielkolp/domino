import { describe, expect, it } from 'vitest';
import { featuredTopics } from '../src/config/topics';
import { EASY_CLUES } from '../src/engine/easy-clues';
import { judge } from '../src/engine/matcher';
import { DOMAINS } from '../src/graph/schema';
import { easyEnough } from '../src/engine/easy';
import { startRun, submit } from '../src/engine/game';
import { extraQuestionsFor, questionsFor } from '../src/engine/questions';
import { getGraph } from '../src/graph/index';

const g = getGraph();

describe('Easy asks what most people can answer', () => {
  it('opens and follows on with easy clues', () => {
    for (let i = 0; i < 12; i++) {
      let run = startRun(g, { mode: 'free', seed: `easy-${i}`, difficulty: 'relaxed' });
      for (let n = 0; n < 6 && run.active; n++) {
        const { picked } = run.active;
        expect(easyEnough(g, picked.question), picked.question.text).toBe(true);
        run = submit(g, run, g.entities.get(picked.viable[0])!.name, 1000).run;
      }
    }
  }, 60_000);

  it('keeps basic geography to well-known countries', () => {
    const borders = (name: string) => [...g.entities.values()]
      .filter((e) => e.name === name && e.type === 'country')
      .flatMap((e) => questionsFor(g, e.id)).find((q) => q.rel === 'borders')!;
    expect(easyEnough(g, borders('France'))).toBe(true);
    expect(easyEnough(g, borders('Azerbaijan'))).toBe(false);
  });

  it('gives a single-topic run more than a dozen clues to draw on', () => {
    const pool = (topical: boolean) => new Set([...g.entities.values()]
      .filter((e) => e.type === 'hub' || e.fame === 5)
      .flatMap((e) => questionsFor(g, e.id))
      .filter((q) => q.domain === 'technology' && easyEnough(g, q, topical))
      .map((q) => q.text)).size;
    expect(pool(true)).toBeGreaterThan(pool(false) + 8);
  }, 60_000);

  it('asks only clues that exist, and takes numbers as words', () => {
    for (const clues of Object.values(EASY_CLUES)) {
      for (const [anchor, answer, text] of clues!) {
        const q = extraQuestionsFor(g, anchor).find((x) => x.text === text);
        expect(q, text).toBeDefined();
        expect(judge(g, q!, g.entities.get(answer)!.name, new Set()).kind, text).toBe('accept');
      }
    }
    const even = extraQuestionsFor(g, 'math_primes_under_100').find((q) => q.text.includes('even prime'))!;
    expect(judge(g, even, 'two', new Set()).kind).toBe('accept');
  }, 60_000);

  it('features different topics each day and gets round to all of them', () => {
    expect(featuredTopics(9)).not.toEqual(featuredTopics(8));
    const seen = new Set(Array.from({ length: DOMAINS.length }, (_, day) => featuredTopics(day)).flat());
    expect(seen.size).toBe(DOMAINS.length);
  });
});
