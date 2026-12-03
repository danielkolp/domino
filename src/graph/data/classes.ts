import { key } from '../../engine/normalize';
import { REL } from '../relations';
import type { DataModule, Domain, Edge, Entity, EType } from '../schema';
import snapshot from './classes.snapshot.json';

/**
 * Bulk class data from Wikidata (CC0), fetched at build time by
 * scripts/fetch-classes.ts. Members of each class become members of a hub, so a
 * "Name a video game" question accepts every game in the snapshot, under all
 * of its aliases. Footballers, cast lists and fictional characters also carry
 * relationship edges.
 *
 * Curated data wins: when a snapshot item matches an existing entity by name and
 * type, the curated entity is reused and nothing is overwritten. Hubs whose noun
 * matches an existing hub join that hub rather than competing with it.
 */

interface Snap {
  hubs: Record<string, { noun: string; name: string; domain: string }>;
  entities: [qid: string, name: string, type: string, domain: string, sl: number, aliases: string][];
  memberOf: [qid: string, hub: string][];
  edges: [s: string, rel: string, o: string][];
}
const snap = snapshot as unknown as Snap;

function fameFor(sl: number): number {
  return sl >= 90 ? 5 : sl >= 50 ? 4 : sl >= 28 ? 3 : sl >= 14 ? 2 : 1;
}

const MEMBER_TYPES = new Set(REL.member_of.subj);

export function classesModule(existing: DataModule[]): DataModule {
  const have = existing.flatMap((m) => m.entities);
  const byKey = new Map<string, Entity[]>();
  const verified = new Map<string, Entity>();
  for (const e of have) {
    const qid = e.wikidataId ?? /^wd_(Q\d+)$/.exec(e.id)?.[1];
    if (qid) verified.set(qid, e);
    const k = key(e.name);
    const arr = byKey.get(k);
    if (arr) arr.push(e);
    else byKey.set(k, [e]);
  }
  const hubByNoun = new Map<string, string>();
  for (const e of have) if (e.type === 'hub' && e.noun) hubByNoun.set(e.noun.toLowerCase(), e.id);

  const entities: Entity[] = [];
  const edges: Edge[] = [];
  const idOf = new Map<string, string>(); // qid → entity id
  const typeOf = new Map<string, EType>();
  const taken = new Set(have.map((e) => e.id));
  for (const e of have) typeOf.set(e.id, e.type);
  const identity = (name: string, type: string, domain: string) => `${type}|${domain}|${key(name)}`;
  const counts = new Map<string, number>();
  for (const [, name, type, domain] of snap.entities) {
    const k = identity(name, type, domain);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }

  /* hubs */
  const hubId = new Map<string, string>();
  for (const [key, h] of Object.entries(snap.hubs)) {
    const found = hubByNoun.get(h.noun.toLowerCase());
    if (found) {
      hubId.set(key, found);
      continue;
    }
    const id = `cls_hub_${key}`;
    if (taken.has(id)) continue;
    taken.add(id);
    entities.push({ id, name: h.name, type: 'hub', domain: h.domain as Domain, fame: 5, aliases: [], tags: [], noun: h.noun });
    typeOf.set(id, 'hub');
    hubId.set(key, id);
  }

  /* entities */
  for (const [qid, rawName, type, domain, sl, aliases] of snap.entities) {
    const t = type as EType;
    const alias = aliases ? aliases.split('|') : [];
    // A name with no Latin letters or digits can't be typed or matched: use a Latin alias or skip.
    const name = key(rawName) ? rawName : alias.find((a) => key(a)) ?? '';
    if (!name) continue;
    // Short names are for answering, never for joining imported records.
    const sameName = (byKey.get(key(name)) ?? []).filter((e) => !e.wikidataId && !e.id.startsWith('wd_') && e.type === t && e.domain === domain);
    const hit = verified.get(qid) ?? (sameName.length === 1 && counts.get(identity(name, t, domain)) === 1 ? sameName[0] : undefined);
    if (hit) {
      hit.wikidataId ??= qid;
      hit.aliases = [...new Set([...hit.aliases, ...alias])];
      idOf.set(qid, hit.id);
      continue;
    }
    const id = `cls_${qid}`;
    if (taken.has(id)) continue;
    taken.add(id);
    const clean = name.replace(/\.{2,}$|…$/, '');
    const e: Entity = { id, name: clean, type: t, domain: domain as Domain, fame: fameFor(sl), aliases: alias, tags: [], wikidataId: qid };
    entities.push(e);
    typeOf.set(id, t);
    idOf.set(qid, id);
  }

  /* memberships */
  const seen = new Set<string>();
  for (const [qid, hub] of snap.memberOf) {
    const s = idOf.get(qid);
    const o = hubId.get(hub);
    if (!s || !o) continue;
    if (!MEMBER_TYPES.has(typeOf.get(s)!)) continue;
    const k = `${s}|${o}`;
    if (seen.has(k)) continue;
    seen.add(k);
    edges.push({ s, rel: 'member_of', o });
  }

  /* relationships */
  for (const [sq, rel, oq] of snap.edges) {
    const s = idOf.get(sq);
    const o = idOf.get(oq);
    const def = REL[rel];
    if (!s || !o || !def || s === o) continue;
    if (!def.subj.includes(typeOf.get(s)!) || !def.obj.includes(typeOf.get(o)!)) continue;
    const k = `${s}|${rel}|${o}`;
    if (seen.has(k)) continue;
    seen.add(k);
    edges.push({ s, rel, o });
  }

  // Drop entities that ended up with no edge at all.
  const touched = new Set<string>();
  for (const e of edges) {
    touched.add(e.s);
    touched.add(e.o);
  }
  return { entities: entities.filter((e) => touched.has(e.id)), edges };
}
