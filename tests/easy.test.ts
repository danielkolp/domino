import { describe, expect, it } from 'vitest';
import { easyEnough } from '../src/engine/easy';
import { startRun, submit } from '../src/engine/game';
import { questionsFor } from '../src/engine/questions';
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
});
