import { describe, expect, it } from 'vitest';
import { startRun, submit, type Run } from '../src/engine/game';
import { multiText, pluralWord } from '../src/engine/plural';
import { FREE_STARTERS } from '../src/graph/index';
import { g } from './helpers';

describe('plural wording', () => {
  it.each([
    ['Name a woman.', 'Name 3 women.'],
    ['Name a football player.', 'Name 3 football players.'],
    ['Name a footballer who played for Arsenal F.C.', 'Name 3 footballers who played for Arsenal F.C.'],
    ['Name a film directed by Christopher Nolan.', 'Name 3 films directed by Christopher Nolan.'],
    ['Name a moon of Saturn.', 'Name 3 moons of Saturn.'],
    ['Name a TV series.', 'Name 3 TV series.'],
    ['Name a country that hosted the 1978 World Cup.', 'Name 3 countries that hosted the 1978 World Cup.'],
  ])('%s', (text, expected) => {
    // The sentence-final period belongs to the tail of the original text.
    expect(multiText(text.endsWith('.') ? text : `${text}.`, 3)).toBe(expected);
  });
  it('leaves wording it cannot pluralise alone', () => {
    expect(multiText('Name a country or continent where the tiger is native.', 3)).toBeNull();
    expect(multiText('Who founded Porsche?', 3)).toBeNull();
  });
  it('pluralises common words', () => {
    expect(pluralWord('company')).toBe('companies');
    expect(pluralWord('box')).toBe('boxes');
    expect(pluralWord('sportsman')).toBe('sportsmen');
  });
});

describe('multi-answer runs', () => {
  function multiRun(): Run {
    for (let i = 0; i < 400; i++) {
      const run = startRun(g, { mode: 'free', seed: `multi-${i}`, starters: FREE_STARTERS, answers: 'several' });
      if (run.active?.need) return run;
    }
    throw new Error('no multi-answer opening in 400 seeds');
  }

  it('asks for N answers, keeps the question open, then advances once', () => {
    let run = multiRun();
    const a = run.active!;
    const need = a.need!;
    expect(a.text).toMatch(new RegExp(`^Name ${need} `));
    const qid = a.picked.question.id;
    const picks = a.picked.viable.slice(0, need);
    for (let i = 0; i < need; i++) {
      const name = g.entities.get(picks[i])!.name;
      const res = submit(g, run, name, 1000 * (i + 1));
      expect(res.verdict.kind, name).toBe('accept');
      run = res.run;
      if (i < need - 1) {
        expect(run.chain).toHaveLength(0);
        expect(run.active!.picked.question.id).toBe(qid);
        expect(run.active!.got).toHaveLength(i + 1);
      }
    }
    expect(run.chain).toHaveLength(1);
    expect(run.chain[0].answers).toEqual(picks);
    expect(run.chain[0].answer).toBe(picks[need - 1]);
    expect(run.active!.picked.question.id).not.toBe(qid);
  });

  it('does not accept the same answer twice', () => {
    let run = multiRun();
    const first = run.active!.picked.viable[0];
    run = submit(g, run, g.entities.get(first)!.name, 500).run;
    const again = submit(g, run, g.entities.get(first)!.name, 900);
    expect(again.verdict.kind).toBe('duplicate');
  });

  it('never asks for several in the default mode', () => {
    for (let i = 0; i < 60; i++) {
      const run = startRun(g, { mode: 'free', seed: `single-${i}`, starters: FREE_STARTERS });
      expect(run.active!.need).toBeUndefined();
    }
  });
});

describe('crowd answers', () => {
  it('pluralises "another" prompts', () => {
    expect(multiText('Name another woman.', 20)).toBe('Name 20 other women.');
  });

  it('asks for a growing crowd every question and keeps the chain going', () => {
    let run = startRun(g, { mode: 'free', seed: 'CROWD', starters: FREE_STARTERS, answers: 'crowd' });
    const needs: number[] = [];
    for (let i = 0; i < 5 && run.active; i++) {
      const a = run.active;
      expect(a.need, a.picked.question.text).toBeGreaterThanOrEqual(10);
      expect(a.text).toMatch(new RegExp(`^Name ${a.need} `));
      needs.push(a.need!);
      const pool = [...a.picked.viable].sort((x, y) => g.entities.get(y)!.fame - g.entities.get(x)!.fame);
      for (let k = 0; k < a.need!; k++) run = submit(g, run, g.entities.get(pool[k])!.name, 500).run;
    }
    expect(needs).toEqual([10, 12, 15, 20, 25]);
    expect(run.chain).toHaveLength(5);
  });
});
