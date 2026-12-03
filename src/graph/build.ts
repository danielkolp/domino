import './data/qid-tables';
import { indexGraph, type Graph } from './graph';
import { REL } from './relations';
import type { DataModule, Edge, Entity } from './schema';

export { surnamesOf, type Graph } from './graph';

const COMMON_TYPES = new Set(['concept', 'invention', 'law', 'theorem', 'animal', 'instrument']);
const NAMED_TYPES = new Set(['person', 'deity', 'city', 'country', 'state', 'continent', 'planet', 'moon', 'river', 'mountain']);
/** Proper-noun leads that no archive entity is named after. */
const PROPER_LEADS = new Set(['komodo', 'bengal', 'siberian', 'galapagos']);

/**
 * "Who discovered Penicillin?" → "Who discovered penicillin?". A name is a common
 * noun when its first word is a plain capitalised word that is not a person or
 * place in the archive ("Tesla coil", "Planck constant"), not a proper adjective
 * ("Mendelian", "American"), and the next word isn't capitalised ("Big Bang").
 */
function markCommonNouns(entities: Map<string, Entity>) {
  const proper = new Set(PROPER_LEADS);
  for (const e of entities.values())
    if (NAMED_TYPES.has(e.type)) for (const w of e.name.split(/[\s-]+/)) proper.add(w.toLowerCase());
  for (const e of entities.values()) {
    if (e.common !== undefined || e.title || !COMMON_TYPES.has(e.type)) continue;
    const [w1, w2] = e.name.split(/\s+/);
    e.common =
      /^[A-Z][a-z]+$/.test(w1) && !(w2 && /^[A-Z]/.test(w2)) && !/(an|aic)$/.test(w1) && !proper.has(w1.toLowerCase());
  }
}

export function buildGraph(modules: DataModule[]): Graph {
  const entities = new Map<string, Entity>();
  for (const m of modules) {
    for (const e of m.entities) {
      if (entities.has(e.id)) throw new Error(`Duplicate entity id: ${e.id}`);
      entities.set(e.id, e);
    }
  }

  markCommonNouns(entities);

  const raw: Edge[] = modules.flatMap((m) => m.edges);
  const seen = new Map<string, Edge>();
  const edges: Edge[] = [];
  const add = (e: Edge) => {
    const k = `${e.s}|${e.rel}|${e.o}`;
    const existing = seen.get(k);
    if (existing) {
      // Merge edge-specific text into the existing edge rather than duplicating.
      existing.q ??= e.q;
      existing.qi ??= e.qi;
      existing.note ??= e.note;
      existing.objectAliases ??= e.objectAliases;
      existing.clueBase ??= e.clueBase;
      return;
    }
    seen.set(k, e);
    edges.push(e);
  };

  for (const e of raw) {
    if (!REL[e.rel]) throw new Error(`Unknown relation "${e.rel}" (${e.s} → ${e.o})`);
    if (!entities.has(e.s)) throw new Error(`Unknown subject "${e.s}" in ${e.rel} → ${e.o}`);
    if (!entities.has(e.o)) throw new Error(`Unknown object "${e.o}" in ${e.s} ${e.rel}`);
    add(e);
  }

  // Symmetric mirrors (borders).
  for (const e of edges.slice()) {
    if (REL[e.rel].symmetric) add({ s: e.o, rel: e.rel, o: e.s, derived: true });
  }

  // A capital is a city in its country.
  for (const e of edges.slice()) {
    if (e.rel === 'capital') add({ s: e.o, rel: 'city_in', o: e.s, derived: true });
  }

  // Derived facts: a person born in a city was born in that city's country;
  // a company headquartered in a city is headquartered in its country.
  const cityCountry = new Map<string, string>();
  for (const e of edges) if (e.rel === 'city_in') cityCountry.set(e.s, e.o);
  for (const e of edges.slice()) {
    const c = cityCountry.get(e.o);
    if (!c) continue;
    if (e.rel === 'born_city') add({ s: e.s, rel: 'born_country', o: c, derived: true });
    if (e.rel === 'hq_city' && entities.get(e.s)!.type === 'company')
      add({ s: e.s, rel: 'hq_country', o: c, derived: true });
  }

  return indexGraph(entities, edges);
}
