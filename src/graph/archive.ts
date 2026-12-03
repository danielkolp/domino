import { qidTables, useQidTables, type QidTables } from './data/qids';
import { indexGraph, type Graph } from './graph';
import type { Edge, Entity } from './schema';

/**
 * The built graph as compact JSON, made at build time (src/graph/make-archive.ts)
 * so the browser skips merging the data modules: it parses this and rebuilds
 * the lookup tables with indexGraph, the same code buildGraph ends with.
 */
export interface Archive {
  v: 1;
  qids: QidTables;
  rels: string[];
  /** id, name, type, domain, fame, aliases, then any other fields. */
  entities: [string, string, string, string, number, string[], Partial<Entity>?][];
  /** Subject and object as indexes into `entities`, relation as an index into `rels`, then any other fields. */
  edges: [number, number, number, Partial<Edge>?][];
  /** Precomputed engine tables (see make-archive.ts). */
  prompts?: [string, [string, string][] | null][];
}

export function packGraph(g: Graph): Archive {
  const index = new Map<string, number>();
  const entities: Archive['entities'] = [];
  for (const e of g.entities.values()) {
    index.set(e.id, entities.length);
    const { id, name, type, domain, fame, aliases, tags, ...rest } = e;
    const more: Partial<Entity> = { ...rest, ...(tags.length && { tags }) };
    entities.push(Object.keys(more).length ? [id, name, type, domain, fame, aliases, more] : [id, name, type, domain, fame, aliases]);
  }
  const rels: string[] = [];
  const relIndex = new Map<string, number>();
  const edges: Archive['edges'] = g.edges.map(({ s, rel, o, ...rest }) => {
    let r = relIndex.get(rel);
    if (r === undefined) relIndex.set(rel, (r = rels.push(rel) - 1));
    return Object.keys(rest).length ? [index.get(s)!, r, index.get(o)!, rest] : [index.get(s)!, r, index.get(o)!];
  });
  return { v: 1, qids: qidTables(), rels, entities, edges };
}

export function unpackGraph(a: Archive): Graph {
  if (a.v !== 1) throw new Error(`Unknown archive version ${a.v}`);
  useQidTables(a.qids);
  const ids: string[] = [];
  const entities = new Map<string, Entity>();
  for (const [id, name, type, domain, fame, aliases, more] of a.entities) {
    ids.push(id);
    entities.set(id, { id, name, type, domain, fame, aliases, tags: [], ...more } as Entity);
  }
  const edges: Edge[] = a.edges.map(([s, r, o, more]) => ({ s: ids[s], rel: a.rels[r], o: ids[o], ...more }));
  return indexGraph(entities, edges);
}
