import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLASS_RULES } from '../src/graph/class-rules';
import { allModules } from '../src/graph/index';
import { COMPANY_NOUNS, PERSON_NOUNS } from '../src/graph/relations';
import type { Entity } from '../src/graph/schema';
import { TYPE_CLASSES } from '../src/graph/wikidata-map';

/**
 * Links the archive to Wikidata so the live check can verify *any* answer.
 * Writes src/graph/data/qids.snapshot.json:
 *
 * - entities: a Wikidata id for every archive entity that lacks one
 *   (GeoNames cities by their GeoNames id, countries by ISO code, the rest by
 *   exact English label within their type's classes, most-linked item first);
 * - hubs: the Wikidata classes behind every "Name a <noun>" bank, found from
 *   the noun ("train or railway system" → train, railway system);
 * - occupations: the Wikidata occupation behind each person category
 *   ("astronomer"), for "Name an astronomer born in Germany".
 *
 * Uses QLever (a fast public SPARQL endpoint over the full Wikidata dump).
 *
 *   npx tsx scripts/resolve-wikidata.ts            # cached per query
 *   npx tsx scripts/resolve-wikidata.ts --fresh
 */

const ENDPOINT = 'https://qlever.dev/api/wikidata';
const PREFIX = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
`;
const CACHE = join('scripts', '.cache', 'resolve');
const OUT = join('src', 'graph', 'data', 'qids.snapshot.json');
const fresh = process.argv.includes('--fresh');
mkdirSync(CACHE, { recursive: true });

type Row = Record<string, string>;

async function run(name: string, query: string): Promise<Row[]> {
  // Keyed by content: a batch whose members change must not reuse an old answer.
  const file = join(CACHE, `${name}-${createHash('sha1').update(query).digest('hex').slice(0, 10)}.json`);
  if (!fresh && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as Row[];
  await new Promise((r) => setTimeout(r, 1500)); // QLever rate-limits bursts
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          Accept: 'application/sparql-results+json',
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'DominoTrivia-data-build/0.1',
        },
        body: new URLSearchParams({ query: PREFIX + query }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const json = (await res.json()) as { results: { bindings: Record<string, { value: string }>[] } };
      const rows = json.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
      writeFileSync(file, JSON.stringify(rows));
      console.log(`${name}: ${rows.length} rows`);
      return rows;
    } catch (e) {
      console.warn(`${name}: attempt ${attempt} failed (${String(e)})`);
      await new Promise((r) => setTimeout(r, 15000 * attempt));
    }
  }
  console.warn(`${name}: giving up`);
  return [];
}

const qid = (uri: string) => uri.slice(uri.lastIndexOf('/') + 1);
/** Fewest Wikipedia links a label match needs, by the entity's fame (0–5). */
const MIN_LINKS = [0, 0, 1, 4, 12, 30];
const lit = (s: string) => JSON.stringify(s) + '@en';
const chunks = <T>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

async function main() {
  const modules = allModules();
  const all = modules.flatMap((m) => m.entities);
  // Reviewed ids (Entity.qid) and imported Wikidata items need nothing; earlier runs of this script are redone.
  const hasQid = (e: Entity) => !!(e.qid || /^wd_Q\d+$/.test(e.id));
  // Species are checked by taxonomy and bulk rosters (Olympians, World Cup squads) are only
  // answers, never the subject of an open question: matching them would cost thousands of queries.
  const bulk = (e: Entity) => !!e.taxon || e.type === 'thing' || /^(?:olympic|worldcup|species)_/.test(e.id);
  const missing = all.filter((e) => !hasQid(e) && !bulk(e));
  const entities: Record<string, string> = {};

  /* GeoNames cities: exact by GeoNames id (P1566). */
  const geo = missing.filter((e) => e.id.startsWith('geo_city_'));
  for (const [i, batch] of chunks(geo, 1500).entries()) {
    const rows = await run(`geonames-${i}`, `SELECT ?gn ?item WHERE {
      VALUES ?gn { ${batch.map((e) => JSON.stringify(e.id.slice('geo_city_'.length))).join(' ')} }
      ?item wdt:P1566 ?gn . }`);
    for (const r of rows) entities[`geo_city_${r.gn}`] ??= qid(r.item);
  }

  /* GeoNames countries: by ISO 3166 code (P297). */
  const isoCountries = missing.filter((e) => e.id.startsWith('geo_country_'));
  const isoRows = await run('iso', `SELECT ?iso ?item WHERE {
    VALUES ?iso { ${isoCountries.map((e) => JSON.stringify(e.id.slice('geo_country_'.length).toUpperCase())).join(' ')} }
    ?item wdt:P297 ?iso . }`);
  for (const r of isoRows) entities[`geo_country_${r.iso.toLowerCase()}`] = qid(r.item);

  /* Everything else: exact English label (then aliases) within the type's classes, most-linked item. */
  const rest = missing.filter((e) => !e.id.startsWith('geo_') && e.type !== 'hub');
  const byType = new Map<string, Entity[]>();
  for (const e of rest) (byType.get(e.type) ?? byType.set(e.type, []).get(e.type)!).push(e);
  for (const pass of ['label', 'alias'] as const) {
    for (const [type, list] of byType) {
      const todo = list.filter((e) => !entities[e.id]);
      const classes = type === 'person' ? null : TYPE_CLASSES[type as keyof typeof TYPE_CLASSES];
      const constraint = type === 'person'
        ? '?item wdt:P31 wd:Q5 .'
        : classes ? `?item wdt:P31/wdt:P279* ?class . VALUES ?class { ${classes.map((c) => `wd:${c}`).join(' ')} }` : '';
      for (const [i, batch] of chunks(todo, 200).entries()) {
        const names = new Map<string, Entity[]>();
        for (const e of batch) {
          // Common nouns are lower-case on Wikidata ("snow"), names are not ("Snow", the novel).
          const own = pass === 'label' ? [e.name] : e.aliases.filter((a) => a.length > 3);
          for (const n of new Set([...own, ...own.map((x) => x[0].toLowerCase() + x.slice(1))])) {
            (names.get(n) ?? names.set(n, []).get(n)!).push(e);
          }
        }
        if (!names.size) continue;
        const prop = pass === 'label' ? 'rdfs:label' : 'skos:altLabel|rdfs:label';
        const rows = await run(`${pass}-${type}-${i}`, `SELECT ?name ?item ?sl WHERE {
          VALUES ?name { ${[...names.keys()].map(lit).join(' ')} }
          ?item ${prop} ?name .
          ${constraint}
          ?item wikibase:sitelinks ?sl . }`);
        const best = new Map<string, { item: string; sl: number }>();
        for (const r of rows) {
          const sl = Number(r.sl);
          const cur = best.get(r.name);
          if (!cur || sl > cur.sl) best.set(r.name, { item: qid(r.item), sl });
        }
        // Each entity takes its best-linked match across its spellings.
        const pick = new Map<Entity, { item: string; sl: number }>();
        for (const [n, es] of names) {
          const hit = best.get(n);
          if (hit) for (const e of es) if (!pick.has(e) || hit.sl > pick.get(e)!.sl) pick.set(e, hit);
        }
        // A famous entity whose best label match is a barely-linked item has matched a
        // namesake ("Napoleon Bonaparte" the obscure painter, not Q517): leave it unresolved.
        for (const [e, hit] of pick) if (hit.sl >= MIN_LINKS[e.fame]) entities[e.id] ??= hit.item;
      }
    }
  }

  /* Hub entities themselves ("Nobel Prize in Physics") by label, for relations such as won. */
  const hubs = all.filter((e) => e.type === 'hub' && !hasQid(e));
  const hubRows = await run('hub-labels', `SELECT ?name ?item ?sl WHERE {
    VALUES ?name { ${hubs.map((e) => lit(e.name)).join(' ')} }
    ?item rdfs:label ?name ; wikibase:sitelinks ?sl . }`);
  const hubBest = new Map<string, { item: string; sl: number }>();
  for (const r of hubRows) {
    const sl = Number(r.sl);
    if (sl >= 5 && (!hubBest.has(r.name) || sl > hubBest.get(r.name)!.sl)) hubBest.set(r.name, { item: qid(r.item), sl });
  }
  for (const e of hubs) if (hubBest.has(e.name)) entities[e.id] = hubBest.get(e.name)!.item;

  /*
   * Bank nouns → classes. "train or railway system" → train, railway system;
   * "type of bread" → bread. Company categories ("automaker") are keyed `group:<key>`.
   */
  const hubClasses: Record<string, string[]> = {};
  const phrases = new Map<string, string[]>();
  const nounOf = new Map<string, string>();
  const banks = all.filter((e) => e.type === 'hub' && e.noun && !e.complete && !e.wd?.length && !CLASS_RULES[e.noun]);
  for (const h of banks) nounOf.set(h.id, h.noun!);
  for (const [k, noun] of Object.entries(COMPANY_NOUNS)) if (!CLASS_RULES[noun]) nounOf.set(`group:${k}`, noun);
  for (const [id, noun] of nounOf) {
    for (const p of noun.split(/ or |, /).map((s) => s.trim().replace(/^(?:type|kind|form|variety) of /, '')).filter(Boolean)) {
      (phrases.get(p) ?? phrases.set(p, []).get(p)!).push(id);
    }
  }
  const classRows = await run('noun-classes', `SELECT ?name ?class (COUNT(?x) AS ?n) WHERE {
    VALUES ?name { ${[...phrases.keys()].map(lit).join(' ')} }
    ?class rdfs:label ?name .
    ?x wdt:P31|wdt:P279 ?class .
  } GROUP BY ?name ?class`);
  const bestClass = new Map<string, { c: string; n: number }>();
  for (const r of classRows) {
    const n = Number(r.n);
    if (n >= 15 && (!bestClass.has(r.name) || n > bestClass.get(r.name)!.n)) bestClass.set(r.name, { c: qid(r.class), n });
  }
  for (const [p, ids] of phrases) {
    const hit = bestClass.get(p);
    if (!hit) continue;
    for (const id of ids) hubClasses[id] = [...new Set([...(hubClasses[id] ?? []), hit.c])];
  }
  // A noun only partly resolved ("big cat (genus Panthera…)") must not stand in for the whole.
  for (const [id, noun] of nounOf) {
    if (hubClasses[id] && hubClasses[id].length < noun.split(/ or |, /).filter(Boolean).length) delete hubClasses[id];
  }

  /* Person categories → occupations ("astronomer" → Q11063). */
  const occupations: Record<string, string> = {};
  const nouns = Object.entries(PERSON_NOUNS);
  const occRows = await run('occupations', `SELECT ?name ?occ (COUNT(?p) AS ?n) WHERE {
    VALUES ?name { ${nouns.map(([, n]) => lit(n)).join(' ')} }
    ?occ rdfs:label ?name .
    ?p wdt:P106 ?occ .
  } GROUP BY ?name ?occ`);
  const bestOcc = new Map<string, { o: string; n: number }>();
  for (const r of occRows) {
    const n = Number(r.n);
    if (!bestOcc.has(r.name) || n > bestOcc.get(r.name)!.n) bestOcc.set(r.name, { o: qid(r.occ), n });
  }
  for (const [k, n] of nouns) if (bestOcc.has(n)) occupations[k] = bestOcc.get(n)!.o;

  // QLever sometimes fails a whole batch: keep what an earlier run found, and let this run's answers win.
  const before = existsSync(OUT) ? (JSON.parse(readFileSync(OUT, 'utf8')) as Record<string, Record<string, string>>) : {};
  const got = Object.keys(entities).length;
  writeFileSync(
    OUT,
    JSON.stringify({
      entities: { ...before.entities, ...entities },
      hubClasses: { ...before.hubClasses, ...hubClasses },
      occupations: { ...before.occupations, ...occupations },
    }),
  );
  console.log(`entities: ${got} of ${missing.length} resolved · hubs: ${Object.keys(hubClasses).length} · occupations: ${Object.keys(occupations).length}/${nouns.length}`);
  console.log(`banks without a class: ${[...nounOf].filter(([id]) => !hubClasses[id]).map(([, n]) => n).join(' | ')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
