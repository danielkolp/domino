import { describe, expect, it, vi, afterEach } from 'vitest';
import { gild, targetFor } from '../src/engine/gold';
import { collect, readCollection } from '../src/state/collection';
import type { Link } from '../src/engine/game';
import { scoreOf } from '../src/engine/score';
import { rarityPips } from '../src/engine/rarity';

describe('Gold tiles', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses a consistent number of pips across the score guide, chain and results', () => {
    expect([10, 25, 30, 45, 50, 65, 70, 85, 90, 100].map(rarityPips)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });

  it('offers achievable targets, including when the choice is very small', () => {
    const names = ['Pelé', 'Lionel Messi', 'Alex Morgan', 'Leah Williamson', 'Bukayo Saka', 'Marta', 'Éder', 'Ederson'];
    const labels = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const t = targetFor(String(i), names);
      expect(t.label).toBe(targetFor(String(i), names).label);
      expect(names.filter(t.matches).length).toBeGreaterThanOrEqual(2);
      labels.add(t.label);
    }
    expect(labels.has('Starts with E')).toBe(true);
    expect(labels.has('Ends in a vowel')).toBe(true);
    expect(targetFor('x', ['one']).matches('one')).toBe(true);
    expect(targetFor('y', []).matches('live answer')).toBe(true);
  });

  it('awards once per question using the resolved name and leaves scores unchanged', () => {
    const link = { n: 1, typed: 'Messi', points: 20, mult: 2, scored: 40 } as Link;
    const t = { label: 'Two words', matches: (s: string) => s.includes(' ') };
    const first = gild([link], 'soccer', t, 'Lionel Messi');
    expect(first[0].gold).toBe('soccer');
    expect(link.gold).toBeUndefined();
    expect(scoreOf(first)).toBe(scoreOf([link]));
    const next = [...first, link];
    expect(gild(next, 'soccer', t, 'Alex Morgan')).toBe(next);
    expect(gild([...first, { ...link, n: 2 }], 'sports', t, 'Alex Morgan')[1].gold).toBe('sports');
  });

  it('remembers the rarest match per topic, even across runs', () => {
    let raw = 'bad storage';
    vi.stubGlobal('localStorage', { getItem: () => raw, setItem: (_: string, v: string) => { raw = v; } });
    expect(readCollection()).toEqual({});
    collect('space', { name: 'Mars', points: 10 });
    collect('space', { name: 'Ceres', points: 75 });
    collect('space', { name: 'Earth', points: 10 });
    collect('food', { name: 'Latte', points: 20 });
    expect(readCollection()).toEqual({ space: { name: 'Ceres', points: 75 }, food: { name: 'Latte', points: 20 } });
  });
});
