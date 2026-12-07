import { describe, expect, it } from 'vitest';
import type { Link } from '../src/engine/game';
import { scoreOf } from '../src/engine/score';
import { awardFor, countAt, COUNT_MS, heatOf, QUICK_MS, stampFor } from '../src/ui/score-feed';

const link = (points: number, extra: Partial<Link> = {}): Link => ({
  n: 1, questionId: 'q', text: '', label: '', subject: 's', answer: 'a', typed: 'a', ms: 0, tier: 0, domain: 'pop', difficulty: 1, points, ...extra,
});

describe('score feedback', () => {
  it('shows exactly what the engine awarded, and why', () => {
    expect(awardFor([link(40)], 0)).toMatchObject({ points: 40, text: '+40 · Uncommon', kind: 'tick' });
    expect(awardFor([link(90, { route: 'risky', mult: 2, scored: 180 })], 0)).toMatchObject({ points: 180, text: '+180 · Deep cut · 90 × 2 Risky', kind: 'risky' });
  });

  it('picks one celebration, the biggest', () => {
    const four = [link(10), link(10), link(10), link(10)];
    expect(awardFor([...four, link(75)], 0)!.kind).toBe('milestone');
    expect(awardFor([link(75)], 0)!.kind).toBe('rare');
    expect(awardFor([...four, link(75, { route: 'risky', mult: 1.5, scored: 113 })], 100)!.kind).toBe('best');
  });

  it('celebrates passing the best once, and never on a first-ever run', () => {
    const chain = [link(60), link(60)];
    expect(awardFor(chain, 100)!.kind).toBe('best');
    expect(awardFor([...chain, link(20)], 100)!.kind).toBe('tick');
    expect(awardFor(chain, 0)!.kind).toBe('tick');
  });

  it('stays accurate through fast consecutive answers', () => {
    const chain: Link[] = [];
    let shown = 0;
    for (let i = 0; i < 40; i++) {
      chain.push(link(10 + (i % 9) * 10));
      // A new answer arrives a third of the way through the last count: it carries on from there.
      shown = countAt(shown, scoreOf(chain), COUNT_MS / 3);
      expect(shown).toBeLessThanOrEqual(scoreOf(chain));
      expect(awardFor(chain, 0)!.key).toBe(chain.length);
    }
    expect(countAt(shown, scoreOf(chain), COUNT_MS)).toBe(scoreOf(chain));
  });
});

describe('heat and big moments', () => {
  const quick = (n: number) => Array.from({ length: n }, () => link(10, { ms: 2000 }));
  const stamp = (chain: Link[]) => stampFor(chain, awardFor(chain, 0));

  it('counts quick answers in a row, and a slow one cools it', () => {
    expect(heatOf(quick(1)).level).toBe(0);
    expect(heatOf(quick(2)).level).toBe(1);
    expect(heatOf(quick(7))).toMatchObject({ quick: 7, level: 3, name: 'On fire' });
    expect(heatOf([...quick(4), link(10, { ms: QUICK_MS + 1 })]).quick).toBe(0);
  });

  it('stamps only what stands out', () => {
    expect(stamp([link(40, { ms: 20000 })])).toBeNull();
    expect(stamp([link(95)])!.title).toBe('Deep cut');
    expect(stamp([link(75)])!.title).toBe('Very rare'); expect(stamp([link(60, { ms: 20000 })])).toMatchObject({ title: 'Rare', rating: 60, tiles: 0 });
    expect(stamp(quick(2))!.title).toBe('Heating up');
    expect(stamp(quick(3))).toBeNull();
    expect(stamp(quick(5))!.title).toBe('5 deep');
  });
});
