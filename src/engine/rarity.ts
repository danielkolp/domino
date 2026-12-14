import type { Graph } from '../graph/build';
import type { Entity } from '../graph/schema';
import type { Question } from './questions';

/**
 * Rarity: how far off the beaten path an answer is, among every answer the
 * question accepts. "Name a film starring Tom Hanks": Forrest Gump earns 10,
 * The 'Burbs earns far more. Fame is the archive's 1–5 scale (from how many
 * Wikipedias cover the thing), so ties are common and split the difference.
 */
export interface Rarity {
  points: number;
  label: string;
}

/** Highest first. */
export const RARITY_LABELS = [
  { min: 90, label: 'Deep cut' },
  { min: 70, label: 'Very rare' },
  { min: 50, label: 'Rare' },
  { min: 30, label: 'Uncommon' },
  { min: 0, label: 'Common' },
] as const;

export const MIN_POINTS = 10;
export const MAX_POINTS = 100;
/** Below this many answers there is little to choose from ("the capital of France"): every answer is common. */
const MIN_ANSWERS = 5;

export const rarityLabel = (points: number) => RARITY_LABELS.find((r) => points >= r.min)!.label;

/** The pip count on both the table and the results sheet follows the printed scale. */
export const rarityPips = (points: number) =>
  RARITY_LABELS.length - RARITY_LABELS.findIndex(r => points >= r.min);

/** The actual range available from a clue's archive, including ties. */
export function scoringRange(g: Graph, q: Question): [number, number] {
  let common = q.answers[0], rare = common;
  for (const id of q.answers) {
    const fame = g.entities.get(id)!.fame;
    if (fame > g.entities.get(common)!.fame) common = id;
    if (fame < g.entities.get(rare)!.fame) rare = id;
  }
  return [rarity(g, q, common).points, rarity(g, q, rare).points];
}

/** The archive's fame for an item Wikidata covers in `links` Wikipedias (as for reference items). */
export function fameFromLinks(links: number): number {
  return links >= 150 ? 5 : links >= 80 ? 4 : links >= 40 ? 3 : links >= 15 ? 2 : 1;
}

/**
 * Points for answering `q` with `id`: the share of the other answers that are
 * better known (ties count half), from 10 to 100 in steps of 5. An answer the
 * archive doesn't list (accepted by the live check) uses `external`'s fame.
 */
export function rarity(g: Graph, q: Question, id: string, external?: Pick<Entity, 'fame'>): Rarity {
  const others = q.answers.filter((a) => a !== id);
  if (others.length + 1 < MIN_ANSWERS) return { points: MIN_POINTS, label: rarityLabel(MIN_POINTS) };
  const fame = g.entities.get(id)?.fame ?? external?.fame ?? 1;
  let above = 0;
  for (const a of others) {
    const f = g.entities.get(a)?.fame ?? 1;
    above += f > fame ? 1 : f === fame ? 0.5 : 0;
  }
  const share = above / others.length;
  const steps = (MAX_POINTS - MIN_POINTS) / 5;
  const points = MIN_POINTS + 5 * Math.round(share * steps);
  return { points, label: rarityLabel(points) };
}

/** A run's rarity score: the sum over its answers. */
export function rarityTotal(chain: readonly { points?: number }[]): number {
  return chain.reduce((sum, l) => sum + (l.points ?? 0), 0);
}
