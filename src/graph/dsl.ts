import type { DataModule, Domain, Edge, Entity, EType } from './schema';

/**
 * Compact authoring helpers for the curated dataset.
 *
 * Entities:  [id, name, type, fame, extra?]
 *   extra.a    aliases separated by "|"
 *   extra.t    tags separated by spaces
 *   extra.dem  adjective ("German")
 *   extra.the  render with a leading "the"
 *   extra.d    override the module's default domain
 *
 * Links (one fact family per line):  "subject relation object1 object2 …"
 */

export interface Extra {
  a?: string;
  t?: string;
  dem?: string;
  the?: boolean;
  d?: Domain;
  noun?: string;
  complete?: boolean;
  wikidataId?: string;
  answerSource?: string;
}

export type Row = [string, string, EType, number, Extra?];

const TITLE_TYPES = new Set<EType>([
  'novel',
  'play',
  'poem',
  'book',
  'opera',
  'composition',
  'album',
  'film',
  'painting',
  'sculpture',
]);

export function entities(domain: Domain, rows: Row[]): Entity[] {
  return rows.map(([id, name, type, fame, x = {}]) => ({
    id,
    name,
    type,
    domain: x.d ?? domain,
    fame,
    aliases: x.a ? x.a.split('|').map((s) => s.trim()).filter(Boolean) : [],
    tags: x.t ? x.t.split(/\s+/).filter(Boolean) : [],
    dem: x.dem,
    the: x.the,
    title: TITLE_TYPES.has(type) || undefined,
    noun: x.noun,
    complete: x.complete,
    wikidataId: x.wikidataId,
    answerSource: x.answerSource,
  }));
}

export function links(text: string): Edge[] {
  const out: Edge[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const [s, rel, ...objs] = line.split(/\s+/);
    if (!s || !rel || objs.length === 0) throw new Error(`Malformed link line: "${raw}"`);
    for (const o of objs) out.push({ s, rel, o });
  }
  return out;
}

export type FactRow = [string, string, string, { q?: string; qi?: string; note?: string }?];

export function facts(rows: FactRow[]): Edge[] {
  return rows.map(([s, rel, o, x = {}]) => ({ s, rel, o, ...x }));
}

export function module(...parts: Array<Entity[] | Edge[]>): DataModule {
  const m: DataModule = { entities: [], edges: [] };
  for (const p of parts) {
    for (const item of p) {
      if ('rel' in item) m.edges.push(item);
      else m.entities.push(item);
    }
  }
  return m;
}
