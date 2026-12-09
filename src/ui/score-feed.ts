import type { Link } from '../engine/game';
import { rarityLabel } from '../engine/rarity';
import { linkScore, scoreOf } from '../engine/score';

/**
 * What a correct answer earned, as the HUD shows it. There is one slot: a newer
 * award replaces the last, so fast answers never pile up. The total always comes
 * from the chain itself; the count-up only animates towards it.
 */
export type Celebration = 'best' | 'risky' | 'milestone' | 'rare' | 'tick';

export interface Award {
  /** Changes with every answer, to restart the animation. */
  key: number;
  points: number;
  /** "+180 · Very rare · 90 × 2 Risky" */
  text: string;
  headline: string;
  kind: Celebration;
}

/** Rarity points from here up are unusual enough to celebrate ("Very rare", "Deep cut"). */
export const RARE_FROM = 70;
export const MILESTONE_EVERY = 5;

const HEADLINES: Record<Celebration, string> = {
  best: 'New personal best',
  risky: 'Risk paid off',
  milestone: 'Streak',
  rare: 'Rare find',
  tick: '',
};

/**
 * The award for the last link of `chain`. `bestBefore` is the best score this
 * kind of run had when it started: passing it is celebrated once.
 */
export function awardFor(chain: readonly Link[], bestBefore: number): Award | null {
  const link = chain.at(-1);
  if (!link || link.points === undefined) return null;
  const points = linkScore(link);
  const total = scoreOf(chain);
  const mult = link.mult ?? 1;
  const kind: Celebration =
    bestBefore > 0 && total > bestBefore && total - points <= bestBefore ? 'best'
      : link.route === 'risky' && mult > 1 ? 'risky'
      : chain.length % MILESTONE_EVERY === 0 ? 'milestone'
      : link.points >= RARE_FROM ? 'rare'
      : 'tick';
  const boost = mult > 1 ? ` · ${link.points} × ${mult} ${link.route === 'risky' ? 'Risky' : 'Hot hand'}` : '';
  return {
    key: chain.length,
    points,
    text: `+${points} · ${rarityLabel(link.points)}${boost}`,
    headline: kind === 'milestone' ? `Streak ${chain.length}` : HEADLINES[kind],
    kind,
  };
}

/** An answer inside this keeps the heat going. Cosmetic: it never changes a score. */
export const QUICK_MS = 7000;
const HEAT = [
  { from: 7, name: 'On fire' },
  { from: 4, name: 'Blazing' },
  { from: 2, name: 'Heating up' },
] as const;

export interface Heat {
  /** Quick answers in a row, ending on the last one. */
  quick: number;
  /** 0 (cold) to 3. */
  level: number;
  name: string;
}

export function heatOf(chain: readonly Link[]): Heat {
  let quick = 0;
  while (quick < chain.length && chain[chain.length - 1 - quick].ms <= QUICK_MS) quick++;
  const i = HEAT.findIndex((h) => quick >= h.from);
  return { quick, level: i < 0 ? 0 : HEAT.length - i, name: i < 0 ? '' : HEAT[i].name };
}

export interface Stamp {
  key: number;
  /** The card's big number: how little-known the answer is, 0 to 100. */
  rating: number;
  /** Yelled as the meter tops out; empty for a card that isn't about rarity. */
  shout: string;
  title: string;
  sub: string;
  tone: 'gold' | 'rare' | 'deep' | 'risky' | 'best' | 'milestone' | 'heat';
  /** How many dominoes it throws. */
  tiles: number;
}

const shoutFor = (points: number) => (points >= 90 ? 'AIN’T NO WAY!' : points >= 70 ? 'YOU ATE THAT!' : points >= 50 ? 'W ANSWER!' : '');

/** The card pulled for the last answer, if it earned one. Ordinary answers get none. */
export function stampFor(chain: readonly Link[], award: Award | null): Stamp | null {
  const link = chain.at(-1);
  if (!link || !award || link.points === undefined) return null;
  const card = { key: award.key, rating: link.points, shout: shoutFor(link.points) };
  const gain = `+${award.points}`;
  if (award.kind === 'best') return { ...card, title: 'New best', sub: gain, tone: 'best', tiles: 22 };
  // A deep cut outshines the risk or milestone it came with.
  if (link.points >= 90) return { ...card, title: 'Deep cut', sub: gain, tone: 'deep', tiles: 22 };
  if (award.kind === 'risky') return { ...card, title: 'Risk paid', sub: `${gain} · ×${link.mult}`, tone: 'risky', tiles: 12 };
  if (award.kind === 'milestone') return { ...card, title: `${chain.length} deep`, sub: gain, tone: 'milestone', tiles: 14 };
  if (award.kind === 'rare') return { ...card, title: 'Very rare', sub: gain, tone: 'rare', tiles: 10 };
  const heat = heatOf(chain);
  if (heat.level > heatOf(chain.slice(0, -1)).level) return { ...card, title: heat.name, sub: `${heat.quick} quick in a row`, tone: 'heat', tiles: 0 };
  if (link.points >= 50) return { ...card, title: 'Rare', sub: gain, tone: 'gold', tiles: 0 };
  return null;
}

export const COUNT_MS = 450;

/** The number to draw `t` ms into counting from `from` to `to`. */
export function countAt(from: number, to: number, t: number, duration = COUNT_MS): number {
  if (t >= duration || duration <= 0) return to;
  const k = Math.max(0, t / duration);
  return Math.round(from + (to - from) * (1 - (1 - k) ** 3));
}
