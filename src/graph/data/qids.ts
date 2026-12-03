import manual from './qids.manual.json';
import snapshot from './qids.snapshot.json';

/**
 * Wikidata links for the archive, built by scripts/resolve-wikidata.ts
 * (qids.snapshot.json), plus hand-checked ids for clue subjects the resolver
 * missed or got wrong (qids.manual.json, which wins and the resolver never touches):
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
  if (Object.hasOwn(manual, id)) return (manual as Record<string, string>)[id];
  return Object.hasOwn(snap.entities, id) ? snap.entities[id] : undefined;
}
