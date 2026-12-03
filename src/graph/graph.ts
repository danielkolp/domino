import { key, words } from '../engine/normalize';
import { resolvedQid } from './data/qids';
import type { Edge, Entity } from './schema';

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

/**
 * The lookup tables over a finished set of entities and edges. Shared by
 * buildGraph (from the data modules) and unpackGraph (from the prebuilt
 * archive), so both give the same graph.
 */
export function indexGraph(entities: Map<string, Entity>, edges: Edge[]): Graph {
  const out = new Map<string, Edge[]>();
  const inn = new Map<string, Edge[]>();
  for (const e of edges) {
    pushMap(out, e.s, e);
    pushMap(inn, e.o, e);
  }

  const hubs = [...entities.values()].filter((e) => e.type === 'hub').map((e) => e.id);

  const wikidataIds = new Map<string, string>();
  for (const e of entities.values()) {
    const qid = e.qid ?? /^wd_(Q\d+)$/.exec(e.id)?.[1] ?? resolvedQid(e.id);
    if (qid && (!wikidataIds.has(qid) || !e.id.startsWith('wd_'))) wikidataIds.set(qid, e.id);
  }

  const names = nameIndex(entities);
  const graph = {
    entities, edges, out, in: inn, wikidataIds, hubs,
    get alias() { return names.done().alias; },
    get keys() { return names.done().keys; },
    get surname() { return names.done().surname; },
  };
  warmers.set(graph, names.warm);
  return graph;
}

interface Names {
  alias: Map<string, string[]>;
  keys: Map<string, string[]>;
  surname: Map<string, string>;
}

const warmers = new WeakMap<Graph, () => Promise<void>>();

/**
 * Build the name tables while the page is idle, in short slices, so they are
 * ready by the first answer without holding up the first paint. Reading
 * `alias`, `keys` or `surname` before then finishes the rest at once.
 */
export function warmNames(g: Graph): Promise<void> {
  return warmers.get(g)?.() ?? Promise.resolve();
}

/** Name tables, filled lazily: normalising every name and alias takes most of a second. */
function nameIndex(entities: Map<string, Entity>) {
  const t: Names = { alias: new Map(), keys: new Map(), surname: new Map() };
  const queue = entities.values();
  let finished = false;
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      const next = queue.next();
      if (next.done) {
        finished = true;
        return;
      }
      addNames(t, next.value);
    }
  };
  let warming: Promise<void> | null = null;
  return {
    done: () => {
      if (!finished) step(Infinity);
      return t;
    },
    warm: () =>
      (warming ??= (async () => {
        while (!finished) {
          const until = performance.now() + 8;
          while (!finished && performance.now() < until) step(200);
          await new Promise((r) => setTimeout(r, 0));
        }
      })()),
  };
}

function addNames({ alias, keys, surname }: Names, e: Entity) {
  const ks = new Set<string>();
  for (const n of [e.name, ...e.aliases]) {
    const k = key(n);
    if (k) ks.add(k);
  }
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

export function surnamesOf(g: Graph, id: string): string[] {
  const r: string[] = [];
  const a = g.surname.get(id);
  const b = g.surname.get(`${id}#p`);
  if (a) r.push(a);
  if (b) r.push(b);
  return r;
}

