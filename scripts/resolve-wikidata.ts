import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLASS_RULES } from '../src/graph/class-rules';
import { allModules } from '../src/graph/index';
import { PERSON_NOUNS } from '../src/graph/relations';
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
  // Ids that came from an earlier run of this script are re-resolved, not trusted.
  const previous: Record<string, string> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')).entities ?? {} : {};
  const hasQid = (e: Entity) => !!(/^(?:wd|cls)_(Q\d+)$/.exec(e.id)?.[1] ?? (e.wikidataId !== previous[e.id] ? e.wikidataId : undefined));
  const missing = all.filter((e) => !hasQid(e));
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
          for (const n of pass === 'label' ? [e.name] : e.aliases.filter((a) => a.length > 3)) {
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
        for (const [n, es] of names) {
          const hit = best.get(n);
          // A famous entity whose best label match is a barely-linked item has matched a
          // namesake ("Napoleon Bonaparte" the obscure painter, not Q517): leave it unresolved.
          if (hit) for (const e of es) if (hit.sl >= MIN_LINKS[e.fame]) entities[e.id] ??= hit.item;
        }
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

  /* Bank nouns → classes. "train or railway system" → train, railway system. */
  const hubClasses: Record<string, string[]> = {};
  const phrases = new Map<string, string[]>();
  for (const h of all.filter((e) => e.type === 'hub' && e.noun && !e.complete && !CLASS_RULES[e.noun])) {
    for (const p of h.noun!.split(/ or |, /).map((s) => s.trim()).filter(Boolean)) {
      (phrases.get(p) ?? phrases.set(p, []).get(p)!).push(h.id);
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
  for (const h of all.filter((e) => hubClasses[e.id])) {
    const parts = h.noun!.split(/ or |, /).filter(Boolean);
    if (hubClasses[h.id].length < parts.length) delete hubClasses[h.id];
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

  writeFileSync(OUT, JSON.stringify({ entities, hubClasses, occupations }));
  const got = Object.keys(entities).length;
  console.log(`entities: ${got} of ${missing.length} resolved · hubs: ${Object.keys(hubClasses).length} · occupations: ${Object.keys(occupations).length}/${nouns.length}`);
  const unresolvedHubs = all.filter((e) => e.type === 'hub' && e.noun && !e.complete && !CLASS_RULES[e.noun] && !hubClasses[e.id]);
  console.log(`banks without a class: ${unresolvedHubs.map((h) => h.noun).join(' | ')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
