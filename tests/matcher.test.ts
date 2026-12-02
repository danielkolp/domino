import { describe, expect, it } from 'vitest';
import { judge } from '../src/engine/matcher';
import { distance, key, tolerance } from '../src/engine/normalize';
import { buildGraph } from '../src/graph/build';
import { entities, facts, module } from '../src/graph/dsl';
import { questionsFor } from '../src/engine/questions';
import { g, none, q } from './helpers';

describe('normalize', () => {
  it('folds diacritics and transliteration quirks', () => {
    expect(key('Coandă')).toBe(key('Coanda'));
    expect(key('Dvořák')).toBe(key('Dvorak'));
    expect(key('Łódź')).toBe('lodz');
    expect(key('Straße')).toBe('strasse');
  });
  it('drops leading articles, punctuation and case', () => {
    expect(key('The Treaty of Trianon')).toBe(key('treaty of trianon'));
    expect(key('  Austria-Hungary ')).toBe(key('austria hungary'));
    expect(key('Rock & Roll')).toBe(key('rock and roll'));
  });
  it('treats arabic and roman numerals alike', () => {
    expect(key('Franz Joseph 1')).toBe(key('Franz Joseph I'));
    expect(key('Mehmed 2')).toBe(key('Mehmed II'));
  });
  it('expands St and Mt', () => {
    expect(key('St Petersburg')).toBe(key('Saint Petersburg'));
  });
  it('scales typo tolerance with length', () => {
    expect(tolerance(4)).toBe(0);
    expect(tolerance(6)).toBe(1);
    expect(tolerance(10)).toBe(2);
    expect(tolerance(16)).toBe(3);
    expect(distance('porshce', 'porsche')).toBe(1); // transposition
  });
});

describe('judge', () => {
  const founded = q('porsche|founded_by|fwd');

  it.each([
    ['uk|city_in|inv', 'Wrexham'],
    ['south_america|in_continent|inv', 'Suriname'],
    ['canada|borders|fwd', 'Denmark'],
    ['nobel_medicine|won|inv', 'Tu Youyou'],
    ['soccer_2022_world_cup|scored_at|inv', 'Alphonso Davies'],
    ['soccer_2022_world_cup|started_at|inv', 'Alphonso Davies'],
  ])('credits %s with the expanded archive', (id, answer) => {
    expect(judge(g, q(id), answer, none).kind).toBe('accept');
  });

  it('accepts exact names and aliases', () => {
    expect(judge(g, founded, 'Ferdinand Porsche', none)).toMatchObject({ kind: 'accept', id: 'ferdinand_porsche' });
    const usa = q('usa|in_continent|fwd');
    expect(judge(g, usa, 'north america', none)).toMatchObject({ kind: 'accept' });
    const bordersCanada = q('canada|borders|fwd');
    for (const name of ['USA', 'US', 'America', 'United States of America']) {
      expect(judge(g, bordersCanada, name, none)).toMatchObject({ kind: 'accept', id: 'usa' });
    }
  });

  it('accepts a unique surname inside the answer set', () => {
    expect(judge(g, founded, 'Porsche', none)).toMatchObject({ kind: 'accept', id: 'ferdinand_porsche', how: 'surname' });
  });

  it('accepts diacritic-free and lightly misspelled answers', () => {
    const born = q('coanda|born_city|fwd');
    expect(judge(g, born, 'Bucuresti', none)).toMatchObject({ kind: 'accept', id: 'bucharest' });
    expect(judge(g, born, 'Bucharst', none)).toMatchObject({ kind: 'accept', id: 'bucharest', how: 'fuzzy' });
    const coanda = q('romania|born_country|inv|engineer');
    expect(judge(g, coanda, 'Henri Coandă', none)).toMatchObject({ kind: 'accept', id: 'coanda' });
    expect(judge(g, coanda, 'henri coanda', none)).toMatchObject({ kind: 'accept', id: 'coanda' });
  });

  it('marks provably wrong answers as wrong', () => {
    const germanCars = q('germany|hq_country|inv|automaker');
    // Ford is recorded as an American company → provably not German.
    expect(judge(g, germanCars, 'Ford', none)).toMatchObject({ kind: 'wrong', id: 'ford' });
    // Wrong category entirely.
    expect(judge(g, germanCars, 'Berlin', none)).toMatchObject({ kind: 'wrong' });
    // Closed set: Germany's capital.
    expect(judge(g, q('germany|capital|fwd'), 'Munich', none)).toMatchObject({ kind: 'wrong', id: 'munich' });
  });

  it('never kills a run for an uncatalogued answer', () => {
    const germanCars = q('germany|hq_country|inv|automaker');
    expect(judge(g, germanCars, 'Borgward', none)).toEqual({ kind: 'unverified' });
    expect(judge(g, germanCars, 'asdfgh', none)).toEqual({ kind: 'unverified' });
  });

  it('does not accept a typo that is closer to a different archive entity', () => {
    // "Austira" is one transposition from Austria (an archive country), not from Australia.
    const oceania = q('oceania|in_continent|inv');
    const v = judge(g, oceania, 'Austira', none);
    expect(v.kind).not.toBe('accept');
  });

  it('keeps an equally close spelling match unverified', () => {
    const graph = buildGraph([module(
      entities('games', [
        ['start', 'Start', 'concept', 5],
        ['maren', 'Maren', 'concept', 4],
        ['mabel', 'Mabel', 'concept', 4],
      ]),
      facts([['start', 'archive_fact', 'maren', { q: 'Who won the match?' }]]),
    )]);
    const [question] = questionsFor(graph, 'start');
    expect(judge(graph, question, 'Marel', none)).toEqual({ kind: 'unverified' });
  });

  it('flags answers already in the chain as duplicates, not failures', () => {
    const european = q('europe|in_continent|inv');
    expect(judge(g, european, 'Germany', new Set(['germany']))).toMatchObject({ kind: 'duplicate', id: 'germany' });
  });

  it('never rules out a regional official language (open lists)', () => {
    // India's archive list (Hindi, English) is partial: Tamil is a scheduled language.
    expect(judge(g, q('india|official_language|fwd'), 'Tamil', none)).toEqual({ kind: 'unverified' });
    expect(judge(g, q('tamil|official_language|inv'), 'India', none)).toEqual({ kind: 'unverified' });
    // France's list is complete, so German is provably wrong there.
    expect(judge(g, q('france|official_language|fwd'), 'German', none)).toMatchObject({ kind: 'wrong' });
  });

  it('treats empty input as empty', () => {
    expect(judge(g, founded, '   ', none)).toEqual({ kind: 'empty' });
  });
});
