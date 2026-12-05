import { describe, expect, it } from 'vitest';
import { deadlineOf, elapsedOn, holdClock, showClue } from '../src/ui/clock';

describe('the round clock', () => {
  it('starts when the clue is shown: choosing a route costs nothing', () => {
    let clock = showClue(null, '1:a', 60_000, 1000);
    // The answer is in; the next clue is being chosen for eight seconds.
    clock = showClue(clock, null, 60_000, 5000);
    expect(clock).toBeNull();
    clock = showClue(clock, '2:b', 55_000, 13_000)!;
    expect(deadlineOf(clock)).toBe(68_000);
    expect(elapsedOn(clock, 13_000)).toBe(0);
  });

  it('keeps running through partial list answers', () => {
    const first = showClue(null, '1:a', 60_000, 1000);
    expect(showClue(first, '1:a', 60_000, 20_000)).toBe(first);
  });

  it('gives a different clue its own clock, as after a Ricochet', () => {
    const first = showClue(null, '3:a', 50_000, 0);
    expect(deadlineOf(showClue(first, '3:b', 50_000, 30_000)!)).toBe(80_000);
  });

  it('hands back lookup time, only to the clue that was looked up', () => {
    let clock = showClue(null, '1:a', 60_000, 0)!;
    clock = holdClock(clock, '1:a', 2500)!;
    clock = holdClock(clock, '9:z', 9000)!;
    expect(deadlineOf(clock)).toBe(62_500);
    expect(elapsedOn(clock, 12_500)).toBe(10_000);
  });
});
