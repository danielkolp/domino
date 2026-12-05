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
  const boost = mult > 1 ? ` · ${link.points} × ${mult} Risky` : '';
  return {
    key: chain.length,
    points,
    text: `+${points} · ${rarityLabel(link.points)}${boost}`,
    headline: kind === 'milestone' ? `Streak ${chain.length}` : HEADLINES[kind],
    kind,
  };
}

export const COUNT_MS = 450;

/** The number to draw `t` ms into counting from `from` to `to`. */
export function countAt(from: number, to: number, t: number, duration = COUNT_MS): number {
  if (t >= duration || duration <= 0) return to;
  const k = Math.max(0, t / duration);
  return Math.round(from + (to - from) * (1 - (1 - k) ** 3));
}
