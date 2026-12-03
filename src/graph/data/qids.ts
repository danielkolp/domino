/**
 * Wikidata links for the archive, built by scripts/resolve-wikidata.ts
 * (qids.snapshot.json), plus hand-checked ids for clue subjects the resolver
 * missed or got wrong (qids.manual.json, which wins and the resolver never touches):
 * ids for entities that lack one, the classes behind each answer bank, and
 * the occupation behind each person category. The live check uses them to
 * ask Wikidata about any question.
 */
export interface QidTables {
  entities: Record<string, string>;
  hubClasses: Record<string, string[]>;
  occupations: Record<string, string>;
}

/**
 * Filled by qid-tables.ts when the graph is built from source, or from the
 * prebuilt archive in the browser (so the 1.8 MB table isn't in the app code).
 */
const tables: QidTables = { entities: {}, hubClasses: {}, occupations: {} };
export function useQidTables(t: QidTables): void {
  Object.assign(tables, t);
}
export function qidTables(): QidTables {
  return tables;
}

export const HUB_CLASSES: Readonly<Record<string, readonly string[]>> = new Proxy({}, { get: (_, k) => tables.hubClasses[k as string] });
export const OCCUPATIONS: Readonly<Record<string, string>> = new Proxy({}, { get: (_, k) => tables.occupations[k as string] });

/**
 * The Wikidata id resolved for an archive entity. Kept apart from `Entity.qid`
 * (reviewed ids the knowledge import merges on): a label match is good enough
 * to ask Wikidata about a clue, not to merge two records.
 */
export function resolvedQid(id: string): string | undefined {
  return Object.hasOwn(tables.entities, id) ? tables.entities[id] : undefined;
}
