import snapshot from './qids.snapshot.json';

/**
 * Wikidata links for the archive, built by scripts/resolve-wikidata.ts:
 * ids for entities that lack one, the classes behind each answer bank, and
 * the occupation behind each person category. The live check uses them to
 * ask Wikidata about any question.
 */
interface Snap {
  entities: Record<string, string>;
  hubClasses: Record<string, string[]>;
  occupations: Record<string, string>;
}
const snap = snapshot as Snap;

export const HUB_CLASSES: Readonly<Record<string, readonly string[]>> = snap.hubClasses;
export const OCCUPATIONS: Readonly<Record<string, string>> = snap.occupations;

/**
 * The Wikidata id resolved for an archive entity. Kept apart from `Entity.qid`
 * (reviewed ids the knowledge import merges on): a label match is good enough
 * to ask Wikidata about a clue, not to merge two records.
 */
export function resolvedQid(id: string): string | undefined {
  return Object.hasOwn(snap.entities, id) ? snap.entities[id] : undefined;
}
