import { describe, expect, it } from 'vitest';
import { judge } from '../src/engine/matcher';
import { questionsFor } from '../src/engine/questions';
import { buildGraph } from '../src/graph/build';
import { entities, module } from '../src/graph/dsl';

const set = new Set<string>();
const graph = buildGraph([
  module(
    entities('sports', [
      ['olympics', 'Winter Olympic sports', 'hub', 5, { noun: 'winter Olympic sport' }],
      ['xc', 'Cross-country skiing', 'concept', 4],
      ['bobsled', 'Bobsleigh', 'concept', 4, { a: 'Bobsled' }],
      ['apple_inc', 'Apple Inc.', 'company', 5],
      ['arsenal', 'Arsenal F.C.', 'org', 5],
      ['united_states', 'United States', 'country', 5],
      ['united_kingdom', 'United Kingdom', 'country', 5],
    ]),
    [
      { s: 'xc', rel: 'member_of', o: 'olympics' },
      { s: 'bobsled', rel: 'member_of', o: 'olympics' },
    ],
  ),
]);
const question = questionsFor(graph, 'olympics').find((x) => x.rel === 'member_of')!;

describe('answer variants', () => {
  it('accepts the start of a name when exactly one answer begins that way', () => {
    expect(judge(graph, question, 'cross country', set)).toMatchObject({ kind: 'accept', id: 'xc' });
    expect(judge(graph, question, 'Cross-country', set)).toMatchObject({ kind: 'accept', id: 'xc' });
  });
  it('accepts boilerplate-free forms of company and club names', () => {
    expect(judge(graph, { ...question, answers: ['apple_inc'] }, 'Apple', set)).toMatchObject({ kind: 'accept', id: 'apple_inc' });
    expect(judge(graph, { ...question, answers: ['arsenal'] }, 'Arsenal F.C.', set)).toMatchObject({ kind: 'accept', id: 'arsenal' });
  });
  it('treats extra boilerplate typed by the player as the same name', () => {
    const q2 = { ...question, answers: ['arsenal'] };
    expect(judge(graph, q2, 'Arsenal FC', set)).toMatchObject({ kind: 'accept', id: 'arsenal' });
    expect(judge(graph, q2, 'Arsenal', set)).toMatchObject({ kind: 'accept', id: 'arsenal' });
  });
  it('does not guess between ambiguous beginnings', () => {
    const q2 = { ...question, answers: ['united_states', 'united_kingdom'] };
    expect(judge(graph, q2, 'united', set).kind).not.toBe('accept');
  });
  it('accepts alternate names', () => {
    expect(judge(graph, question, 'bobsled', set)).toMatchObject({ kind: 'accept', id: 'bobsled' });
  });
});

describe('name suffixes', () => {
  const people = buildGraph([
    module(entities('film', [['rdj', 'Robert Downey Jr.', 'person', 5], ['mlk', 'Martin Luther King Jr.', 'person', 5]]), []),
  ]);
  const q3 = { ...question, answers: ['rdj', 'mlk'] };
  it.each(['Robert Downey Junior', 'Robert Downey Jr', 'Robert Downey Jr.', 'Robert Downey', 'robert downey junior'])('accepts %s', (typed) => {
    expect(judge(people, q3, typed, set)).toMatchObject({ kind: 'accept', id: 'rdj' });
  });
  it('accepts senior/junior forms of other names', () => {
    expect(judge(people, q3, 'Martin Luther King Junior', set)).toMatchObject({ kind: 'accept', id: 'mlk' });
  });
});

describe('words the question already says', () => {
  const cars = buildGraph([
    module(entities('transport', [['air', 'Air cooling', 'concept', 4], ['water', 'Water cooling', 'concept', 4]]), []),
  ]);
  const text = 'What type of engine cooling did the classic Volkswagen Beetle use instead of a liquid radiator?';
  const q4 = { ...question, text, answers: ['air'] };
  it('accepts the part of the answer the question leaves open', () => {
    expect(judge(cars, q4, 'air', set)).toMatchObject({ kind: 'accept', id: 'air' });
    expect(judge(cars, q4, 'Air', set)).toMatchObject({ kind: 'accept', id: 'air' });
  });
  it('still needs the deciding word', () => {
    expect(judge(cars, q4, 'cooling', set).kind).not.toBe('accept');
    expect(judge(cars, { ...q4, text: 'Name a way to stop an engine overheating' }, 'air', set).kind).not.toBe('accept');
  });
});
