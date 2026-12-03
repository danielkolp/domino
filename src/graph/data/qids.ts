import type { DataModule } from '../schema';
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

/** Give every entity the snapshot knows a Wikidata id (existing ids win). */
export function applyWikidataIds(modules: DataModule[]): void {
  for (const m of modules) {
    for (const e of m.entities) {
      const q = snap.entities[e.id];
      if (q && !e.wikidataId && !/^(?:wd|cls)_Q\d+$/.test(e.id)) e.wikidataId = q;
    }
  }
}
