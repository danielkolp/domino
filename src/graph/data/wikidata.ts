import { key } from '../../engine/normalize';
import { REL } from '../relations';
import type { DataModule, Domain, Edge, Entity, EType } from '../schema';
import snapshot from './wikidata.snapshot.json';

/**
 * Merges the build-time Wikidata snapshot (CC0) into the curated graph.
 *
 * Rules:
 *  - Curated data is the authority. A snapshot entity that matches a curated one
 *    (same type, same normalised name) is merged into it, and the snapshot never
 *    adds a relation the curated entity already describes.
 *  - Places are only accepted when their country resolves to exactly one
 *    curated country; anything ambiguous is dropped rather than guessed.
 *  - Entities left without any edge are pruned.
 */

interface SnapEntity {
  qid: string;
  name: string;
  type: string;
  domain: string;
  links: number;
  aliases: string[];
  tags: string[];
  countries?: string[];
}
interface Snapshot {
  entities: SnapEntity[];
  edges: { s: string; rel: string; o: string }[];
  refs: Record<string, { name: string; aliases: string[] }>;
}

const snap = snapshot as unknown as Snapshot;

function fameFor(type: string, links: number): number {
  const t =
    type === 'element'
      ? [230, 190, 160, 140]
      : type === 'city'
        ? [260, 160, 90, 50]
        : type === 'moon'
          ? [300, 100, 80, 70]
          : [200, 120, 70, 35];
  return links >= t[0] ? 5 : links >= t[1] ? 4 : links >= t[2] ? 3 : links >= t[3] ? 2 : 1;
}

export function wikidataModule(curated: DataModule[]): DataModule {
  const all = curated.flatMap((m) => m.entities);
  const curatedEdges = curated.flatMap((m) => m.edges);
  const byKey = new Map<string, Entity[]>();
  for (const e of all) {
    for (const n of [e.name, ...e.aliases]) {
      const k = key(n);
      if (!k) continue;
      const arr = byKey.get(k) ?? [];
      if (!arr.includes(e)) arr.push(e);
      byKey.set(k, arr);
    }
  }
  const find = (names: string[], types: EType[]): Entity | undefined => {
    for (const n of names) {
      const hit = (byKey.get(key(n)) ?? []).find((e) => types.includes(e.type));
      if (hit) return hit;
    }
    return undefined;
  };

  const cityCountry = new Map<string, string>();
  for (const e of curatedEdges) {
    if (e.rel === 'city_in') cityCountry.set(e.s, e.o);
    if (e.rel === 'capital') cityCountry.set(e.o, e.s);
  }
  const has = new Set(curatedEdges.map((e) => `${e.s}|${e.rel}`));
  const exact = new Set(curatedEdges.map((e) => `${e.s}|${e.rel}|${e.o}`));
  // born_city implies born_country for curated people.
  for (const e of curatedEdges) if (e.rel === 'born_city') has.add(`${e.s}|born_country`);

  /* ---- resolve referenced (non-imported) items: countries, planets, continents … ---- */
  const refMap = new Map<string, string>();
  for (const [qid, r] of Object.entries(snap.refs)) {
    const hit = find([r.name, ...r.aliases], ['country', 'planet', 'continent', 'state', 'deity', 'city', 'concept']);
    if (hit) refMap.set(qid, hit.id);
  }
  const countryOf = (qids: string[] = []): string | undefined => {
    const ids = [...new Set(qids.map((q) => refMap.get(q)).filter((id): id is string => !!id))].filter(
      (id) => all.find((e) => e.id === id)?.type === 'country',
    );
    return ids.length === 1 ? ids[0] : undefined;
  };

  /* ---- resolve imported entities ---- */
  const idMap = new Map<string, string>(refMap);
  const created: Entity[] = [];
  const extraEdges: Edge[] = [];
  for (const s of snap.entities) {
    const type = s.type as EType;
    const names = [s.name, ...s.aliases];
    if (type === 'city') {
      const c = countryOf(s.countries);
      if (!c) continue;
      const hit = (byKey.get(key(s.name)) ?? []).find((e) => e.type === 'city' && cityCountry.get(e.id) === c);
      if (hit) {
        idMap.set(s.qid, hit.id);
        continue;
      }
      const id = `wd_${s.qid}`;
      created.push(mk(s, id, 'city', 'geography'));
      extraEdges.push({ s: id, rel: 'city_in', o: c, src: 'wd' });
      idMap.set(s.qid, id);
      continue;
    }
    // People match on their label or a full-name alias ("Henri Becquerel" for
    // "Antoine Henri Becquerel"); single-word aliases are too ambiguous.
    const hit = find(type === 'person' ? [s.name, ...s.aliases.filter((a) => /\S\s+\S/.test(a))] : names, [type]);
    if (hit) {
      idMap.set(s.qid, hit.id);
      continue;
    }
    const id = `wd_${s.qid}`;
    created.push(mk(s, id, type, s.domain as Domain));
    idMap.set(s.qid, id);
  }

  const types = new Map<string, EType>();
  for (const e of all) types.set(e.id, e.type);
  for (const e of created) types.set(e.id, e.type);

  /* ---- edges ---- */
  const edges: Edge[] = [...extraEdges];
  const bornCountries = new Map<string, Set<string>>();
  for (const e of snap.edges) {
    const s = idMap.get(e.s);
    if (!s) continue;
    if (e.rel === 'born_country_wd') {
      const c = refMap.get(e.o);
      if (c && types.get(c) === 'country') (bornCountries.get(s) ?? bornCountries.set(s, new Set()).get(s)!).add(c);
      continue;
    }
    const o = /^Q\d+$/.test(e.o) ? idMap.get(e.o) : e.o;
    if (!o || o === s) continue;
    const def = REL[e.rel];
    const st = types.get(s);
    const ot = types.get(o);
    if (!def || !st || !ot || !def.subj.includes(st) || !def.obj.includes(ot)) continue;
    if (def.fwdClosed && has.has(`${s}|${e.rel}`)) continue; // curated wins
    const k = `${s}|${e.rel}|${o}`;
    if (exact.has(k)) continue;
    exact.add(k);
    edges.push({ s, rel: e.rel, o, src: 'wd' });
  }
  for (const [p, cs] of bornCountries) {
    if (cs.size !== 1 || has.has(`${p}|born_country`)) continue;
    // Skip when a snapshot birth city already implies the country (derived in build).
    const bc = edges.find((e) => e.s === p && e.rel === 'born_city');
    const [c] = [...cs];
    if (bc) {
      const cityC = cityCountry.get(bc.o) ?? extraEdges.find((x) => x.s === bc.o && x.rel === 'city_in')?.o;
      if (cityC && cityC !== c) {
        // Conflicting records: drop the city, keep nothing rather than guess.
        edges.splice(edges.indexOf(bc), 1);
        continue;
      }
      if (cityC) continue;
    }
    edges.push({ s: p, rel: 'born_country', o: c, src: 'wd' });
  }

  /* ---- prune created entities without edges ---- */
  const touched = new Set<string>();
  for (const e of edges) {
    if (e.rel === 'city_in') continue;
    touched.add(e.s);
    touched.add(e.o);
  }
  const keep = created.filter((e) => touched.has(e.id));
  const keepIds = new Set(keep.map((e) => e.id));
  const finalEdges = edges.filter(
    (e) => (!e.s.startsWith('wd_') || keepIds.has(e.s)) && (!e.o.startsWith('wd_') || keepIds.has(e.o)),
  );
  return { entities: keep, edges: finalEdges };
}

/**
 * Wikidata labels are often full legal names ("Glenn Theodore Seaborg").
 * For people, prefer the familiar two-word alias that keeps the same surname.
 */
function displayName(s: SnapEntity, type: EType): string {
  if (type !== 'person') return s.name;
  const toks = s.name.split(/\s+/);
  if (toks.length < 3 && !/\b[A-Z]\.\s/.test(s.name)) return s.name;
  const last = toks[toks.length - 1];
  const short = s.aliases.find((a) => {
    const t = a.split(/\s+/);
    return t.length === 2 && t[1] === last && !/\./.test(a) && toks.includes(t[0]);
  });
  return short ?? s.name;
}

function mk(s: SnapEntity, id: string, type: EType, domain: Domain): Entity {
  const name = displayName(s, type);
  return {
    id,
    name,
    type,
    domain,
    fame: fameFor(type, s.links),
    aliases: [s.name, ...s.aliases].filter((a, i, arr) => a !== name && arr.indexOf(a) === i),
    tags: s.tags,
  };
}

export const WIKIDATA_ATTRIBUTION = 'Includes data from Wikidata (CC0).';
