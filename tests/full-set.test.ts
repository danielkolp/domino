import { expect, it } from 'vitest';
import { fullSet } from '../src/ui/full-set';

it('uses base rarity, not multipliers, for the five slots', () => {
  const run = [{ points: 30, scored: 90 }, { points: 49, scored: 98 }];
  expect(fullSet(run)).toEqual({ collected: new Set([2]), lastNew: false, complete: false });
  expect(fullSet([{}, {}]).collected.size).toBe(0);
});
it('completes once in any order, and remains complete', () => {
  const links = [30, 90, 50, 10, 70].map(points => ({ points }));
  expect(fullSet(links)).toMatchObject({ complete: true, lastNew: true });
  expect(fullSet([...links, {points: 31}])).toMatchObject({ complete: true, lastNew: false });
});
