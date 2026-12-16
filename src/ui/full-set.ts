import { rarityPips, RARITY_LABELS } from '../engine/rarity';

/** A cosmetic side goal. Multipliers, gold and repeated pips don't unlock extra slots. */
export function fullSet(chain: readonly { points?: number }[]) {
  const collected = new Set<number>();
  let lastNew = false;
  for (const l of chain) {
    const pips = l.points === undefined ? 0 : rarityPips(l.points);
    lastNew = pips > 0 && !collected.has(pips);
    if (lastNew) collected.add(pips);
  }
  return { collected, lastNew, complete: collected.size === RARITY_LABELS.length };
}
