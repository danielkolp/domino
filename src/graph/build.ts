import { keyVariants, words } from '../engine/normalize';
import { REL } from './relations';
import type { DataModule, Edge, Entity } from './schema';

export interface Graph {
  entities: Map<string, Entity>;
  edges: Edge[];
  out: Map<string, Edge[]>;
  in: Map<string, Edge[]>;
  /** normalised key → entity ids (aliases can collide across types: Mercury). */
  alias: Map<string, string[]>;
  /** All keys for an entity (name + aliases) — used for fuzzy matching. */
  keys: Map<string, string[]>;
  /** Surname keys for people. */
  surname: Map<string, string>;
  wikidataIds: Map<string, string>;
  hubs: string[];
}

function pushMap<K, V>(m: Map<K, V[]>, k: K, v: V) {
  const arr = m.get(k);
  if (arr) arr.push(v);
  else m.set(k, [v]);
}

const PARTICLES = new Set(['van', 'von', 'de', 'da', 'der', 'di', 'du', 'la', 'le', 'del', 'bin', 'ibn']);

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
  const seen = new Set<string>();
  const edges: Edge[] = [];
  const add = (e: Edge) => {
    const k = `${e.s}|${e.rel}|${e.o}`;
    if (seen.has(k)) {
      // Merge edge-specific text into the existing edge rather than duplicating.
      const existing = edges.find((x) => x.s === e.s && x.rel === e.rel && x.o === e.o);
      if (existing) {
        existing.q ??= e.q;
        existing.qi ??= e.qi;
        existing.note ??= e.note;
        existing.objectAliases ??= e.objectAliases;
      }
      return;
    }
    seen.add(k);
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

  const out = new Map<string, Edge[]>();
  const inn = new Map<string, Edge[]>();
  for (const e of edges) {
    pushMap(out, e.s, e);
    pushMap(inn, e.o, e);
  }

  const alias = new Map<string, string[]>();
  const keys = new Map<string, string[]>();
  const surname = new Map<string, string>();
  for (const e of entities.values()) {
    const ks = new Set<string>();
    for (const n of [e.name, ...e.aliases]) for (const k of keyVariants(n)) if (k) ks.add(k);
    keys.set(e.id, [...ks]);
    for (const k of ks) {
      const arr = alias.get(k);
      if (!arr) alias.set(k, [e.id]);
      else if (!arr.includes(e.id)) arr.push(e.id);
    }
    if (e.type === 'person') {
      const w = words(e.name);
      if (w.length >= 2) {
        // "Ludwig van Beethoven" → "beethoven"; "Leonardo da Vinci" → "davinci" and "vinci"
        const last = w[w.length - 1];
        const prev = w[w.length - 2];
        if (last.length >= 4) surname.set(e.id, last);
        if (PARTICLES.has(prev)) surname.set(`${e.id}#p`, prev + last);
      }
    }
  }

  const hubs = [...entities.values()].filter((e) => e.type === 'hub').map((e) => e.id);

  const wikidataIds = new Map<string, string>();
  for (const e of entities.values()) {
    const qid = e.wikidataId ?? /^(?:wd|cls)_(Q\d+)$/.exec(e.id)?.[1];
    if (qid && (!wikidataIds.has(qid) || !/^(?:wd|cls)_/.test(e.id))) wikidataIds.set(qid, e.id);
  }

  return { entities, edges, out, in: inn, alias, keys, surname, wikidataIds, hubs };
}

export function surnamesOf(g: Graph, id: string): string[] {
  const r: string[] = [];
  const a = g.surname.get(id);
  const b = g.surname.get(`${id}#p`);
  if (a) r.push(a);
  if (b) r.push(b);
  return r;
}

