import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Bulk class data from Wikidata (CC0) through QLever, a fast public SPARQL
 * endpoint for the full Wikidata dump. Writes src/graph/data/classes.snapshot.json.
 *
 * Each hub below becomes a "Name a {noun}" question whose answer set is the
 * top-N members of that Wikidata class by number of Wikipedia articles, with
 * their aliases. Footballers and clubs, films and cast, and fictional
 * characters also get relationship edges so chains can run through them.
 *
 *   npx tsx scripts/fetch-classes.ts            # fetch everything (cached)
 *   npx tsx scripts/fetch-classes.ts --fresh    # ignore the cache
 */

const ENDPOINT = 'https://qlever.dev/api/wikidata';
const PREFIX = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
`;
const CACHE = join('scripts', '.cache');
const fresh = process.argv.includes('--fresh');
mkdirSync(CACHE, { recursive: true });

type Row = Record<string, string>;

async function run(name: string, query: string): Promise<Row[]> {
  const file = join(CACHE, `${name}.json`);
  if (!fresh && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as Row[];
  await new Promise((r) => setTimeout(r, 2500)); // be polite: QLever rate-limits bursts
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      // POST: some queries (long VALUES lists) are far too big for a URL.
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          Accept: 'application/sparql-results+json',
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'DominoTrivia-data-build/0.1',
        },
        body: new URLSearchParams({ query: PREFIX + query }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { results: { bindings: Record<string, { value: string }>[] } };
      const rows = json.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
      writeFileSync(file, JSON.stringify(rows));
      console.log(`${name}: ${rows.length} rows`);
      return rows;
    } catch (e) {
      console.warn(`${name}: attempt ${attempt} failed (${String(e)})`);
      await new Promise((r) => setTimeout(r, 20000 * attempt));
    }
  }
  // Fall back to the previous successful fetch rather than silently dropping a class.
  if (existsSync(file)) {
    console.warn(`${name}: using cached copy`);
    return JSON.parse(readFileSync(file, 'utf8')) as Row[];
  }
  console.warn(`${name}: giving up`);
  return [];
}
const qid = (uri: string) => uri.slice(uri.lastIndexOf('/') + 1);

/* ------------------------------------------------------------------ */

interface HubSpec {
  key: string;
  noun: string;
  name: string;
  domain: string;
  /** Archive type given to created members. */
  type: 'concept' | 'person' | 'film' | 'band' | 'building';
  /** SPARQL pattern binding ?i to members. */
  where: string;
  min: number;
  limit: number;
}

const HUBS: HubSpec[] = [
  { key: 'video_game', noun: 'video game', name: 'Video games', domain: 'games', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q7889 .', min: 20, limit: 3000 },
  { key: 'board_game', noun: 'board game', name: 'Board games', domain: 'games', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q131436 .', min: 10, limit: 500 },
  { key: 'card_game', noun: 'card game', name: 'Card games', domain: 'games', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q142714 .', min: 8, limit: 200 },
  { key: 'sport', noun: 'sport', name: 'Sports', domain: 'sports', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q349 .', min: 18, limit: 600 },
  { key: 'sports_venue', noun: 'sports venue', name: 'Sports venues', domain: 'sports', type: 'building', where: '?i wdt:P31/wdt:P279* wd:Q1076486 .', min: 12, limit: 1800 },
  { key: 'football_player', noun: 'football player', name: 'Football players', domain: 'soccer', type: 'person', where: '?i wdt:P106 wd:Q937857 .', min: 28, limit: 8000 },
  { key: 'basketball_player', noun: 'basketball player', name: 'Basketball players', domain: 'sports', type: 'person', where: '?i wdt:P106 wd:Q3665646 .', min: 25, limit: 1500 },
  { key: 'tennis_player', noun: 'tennis player', name: 'Tennis players', domain: 'sports', type: 'person', where: '?i wdt:P106 wd:Q10833314 .', min: 25, limit: 1200 },
  { key: 'athlete', noun: 'Olympic athlete', name: 'Olympic athletes', domain: 'sports', type: 'person', where: '?i wdt:P106 wd:Q11513337 .', min: 35, limit: 2000 },
  { key: 'actor', noun: 'actor', name: 'Actors', domain: 'film', type: 'person', where: '?i wdt:P106 wd:Q33999 .', min: 40, limit: 5000 },
  { key: 'woman', noun: 'woman', name: 'Women', domain: 'pop', type: 'person', where: '?i wdt:P31 wd:Q5 ; wdt:P21 wd:Q6581072 .', min: 70, limit: 4000 },
  { key: 'man', noun: 'man', name: 'Men', domain: 'pop', type: 'person', where: '?i wdt:P31 wd:Q5 ; wdt:P21 wd:Q6581097 .', min: 110, limit: 4000 },
  { key: 'singer', noun: 'singer', name: 'Singers', domain: 'music', type: 'person', where: '?i wdt:P106 wd:Q177220 .', min: 45, limit: 3000 },
  { key: 'film', noun: 'film', name: 'Films', domain: 'film', type: 'film', where: '?i wdt:P31 wd:Q11424 .', min: 45, limit: 3500 },
  { key: 'band', noun: 'band', name: 'Bands', domain: 'music', type: 'band', where: '?i wdt:P31 wd:Q215380 .', min: 35, limit: 1500 },
  { key: 'company', noun: 'company', name: 'Companies', domain: 'technology', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q4830453 .', min: 40, limit: 2000 },
  { key: 'car_maker', noun: 'car manufacturer', name: 'Car manufacturers', domain: 'transport', type: 'concept', where: '?i wdt:P31 wd:Q786820 .', min: 18, limit: 350 },
  { key: 'dish', noun: 'dish', name: 'Dishes', domain: 'food', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q746549 .', min: 18, limit: 900 },
  { key: 'fruit', noun: 'fruit', name: 'Fruits', domain: 'food', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q3314483 .', min: 12, limit: 250 },
  { key: 'vegetable', noun: 'vegetable', name: 'Vegetables', domain: 'food', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q11004 .', min: 12, limit: 200 },
  { key: 'instrument', noun: 'musical instrument', name: 'Musical instruments', domain: 'music', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q34379 .', min: 15, limit: 500 },
  { key: 'programming_language', noun: 'programming language', name: 'Programming languages', domain: 'technology', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q9143 .', min: 15, limit: 350 },
  { key: 'tv_series', noun: 'TV series', name: 'TV series', domain: 'pop', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q5398426 .', min: 30, limit: 2000 },
  { key: 'anime', noun: 'anime series', name: 'Anime series', domain: 'pop', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q63952888 .', min: 15, limit: 500 },
  { key: 'fictional_character', noun: 'fictional character', name: 'Fictional characters', domain: 'pop', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q95074 .', min: 12, limit: 4000 },
  { key: 'superhero', noun: 'superhero', name: 'Superheroes', domain: 'pop', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q188784 .', min: 8, limit: 400 },
  { key: 'mountain', noun: 'mountain', name: 'Mountains', domain: 'geography', type: 'concept', where: '?i wdt:P31 wd:Q8502 .', min: 25, limit: 600 },
  { key: 'island', noun: 'island', name: 'Islands', domain: 'geography', type: 'concept', where: '?i wdt:P31 wd:Q23442 .', min: 30, limit: 600 },
  { key: 'museum', noun: 'museum', name: 'Museums', domain: 'art', type: 'building', where: '?i wdt:P31/wdt:P279* wd:Q33506 .', min: 25, limit: 700 },
  { key: 'university', noun: 'university', name: 'Universities', domain: 'science', type: 'concept', where: '?i wdt:P31/wdt:P279* wd:Q3918 .', min: 40, limit: 1200 },
  { key: 'animal_dog', noun: 'dog breed', name: 'Dog breeds', domain: 'nature', type: 'concept', where: '?i wdt:P31 wd:Q39367 .', min: 8, limit: 350 },
  { key: 'mammal', noun: 'mammal', name: 'Mammals', domain: 'nature', type: 'concept', where: '?i wdt:P105 wd:Q7432 ; wdt:P171* wd:Q7377 .', min: 60, limit: 500 },
];

async function members(h: HubSpec): Promise<Row[]> {
  return run(
    `hub-${h.key}`,
    `SELECT ?i (SAMPLE(?l) AS ?label) (MAX(?s) AS ?sl) (GROUP_CONCAT(DISTINCT ?al; separator="|") AS ?aliases) WHERE {
      ${h.where}
      ?i wikibase:sitelinks ?s . FILTER(?s >= ${h.min})
      ?i rdfs:label ?l . FILTER(LANG(?l) IN ("en", "mul"))
      OPTIONAL { ?i skos:altLabel ?al . FILTER(LANG(?al) IN ("en", "mul")) }
    } GROUP BY ?i ORDER BY DESC(?sl) LIMIT ${h.limit}`,
  );
}

async function main() {
  const entities = new Map<string, { qid: string; name: string; sl: number; aliases: string[]; type: string; domain: string }>();
  const memberOf: [string, string][] = [];
  const hubs: Record<string, { noun: string; name: string; domain: string }> = {};
  for (const h of HUBS) {
    const rows = await members(h);
    if (!rows.length) continue;
    hubs[h.key] = { noun: h.noun, name: h.name, domain: h.domain };
    for (const r of rows) {
      const id = qid(r.i);
      if (!r.label || /^Q\d+$/.test(r.label)) continue;
      const have = entities.get(id);
      const aliases = (r.aliases ?? '').split('|').filter((a) => a && a !== r.label).slice(0, 8);
      if (!have) entities.set(id, { qid: id, name: r.label, sl: Number(r.sl), aliases, type: h.type, domain: h.domain });
      memberOf.push([id, h.key]);
    }
  }

  /* ---- relationships ---- */
  const edges: [string, string, string][] = [];

  // Footballers → clubs they played for.
  const clubs = await run(
    'clubs',
    `SELECT ?i (SAMPLE(?l) AS ?label) (MAX(?s) AS ?sl) (GROUP_CONCAT(DISTINCT ?al; separator="|") AS ?aliases) WHERE {
      ?i wdt:P31 wd:Q476028 . ?i wikibase:sitelinks ?s . FILTER(?s >= 14)
      ?i rdfs:label ?l . FILTER(LANG(?l) IN ("en", "mul"))
      OPTIONAL { ?i skos:altLabel ?al . FILTER(LANG(?al) IN ("en", "mul")) }
    } GROUP BY ?i ORDER BY DESC(?sl) LIMIT 2500`,
  );
  for (const r of clubs) {
    const id = qid(r.i);
    if (!entities.has(id)) {
      entities.set(id, { qid: id, name: r.label, sl: Number(r.sl), aliases: (r.aliases ?? '').split('|').filter((a) => a && a !== r.label).slice(0, 8), type: 'org', domain: 'soccer' });
    }
  }
  const played = await run(
    'played-for',
    `SELECT DISTINCT ?p ?c WHERE {
      ?p wdt:P106 wd:Q937857 ; wikibase:sitelinks ?s ; p:P54/ps:P54 ?c . FILTER(?s >= 28)
      ?c wdt:P31 wd:Q476028 ; wikibase:sitelinks ?cs . FILTER(?cs >= 14)
    } LIMIT 120000`,
  );
  for (const r of played) edges.push([qid(r.p), 'played_for', qid(r.c)]);

  // Films → cast.
  const cast = await run(
    'cast',
    `SELECT DISTINCT ?f ?a WHERE {
      ?f wdt:P31 wd:Q11424 ; wikibase:sitelinks ?s ; p:P161/ps:P161 ?a . FILTER(?s >= 45)
      ?a wikibase:sitelinks ?as . FILTER(?as >= 40)
    } LIMIT 80000`,
  );
  for (const r of cast) edges.push([qid(r.f), 'starring', qid(r.a)]);
  const directors = await run(
    'directors',
    `SELECT DISTINCT ?f ?d WHERE {
      ?f wdt:P31 wd:Q11424 ; wikibase:sitelinks ?s ; p:P57/ps:P57 ?d . FILTER(?s >= 45)
      ?d wikibase:sitelinks ?ds . FILTER(?ds >= 30)
    } LIMIT 30000`,
  );
  for (const r of directors) edges.push([qid(r.f), 'director', qid(r.d)]);

  // Fictional characters → the series, anime or franchise they appear in.
  const appears = await run(
    'appears-in',
    `SELECT DISTINCT ?c ?w WHERE {
      ?c wdt:P31/wdt:P279* wd:Q95074 ; wikibase:sitelinks ?s . FILTER(?s >= 12)
      { ?c p:P1441/ps:P1441 ?w } UNION { ?c p:P1080/ps:P1080 ?w }
      ?w wikibase:sitelinks ?ws . FILTER(?ws >= 20)
    } LIMIT 40000`,
  );
  for (const r of appears) edges.push([qid(r.c), 'appears_in', qid(r.w)]);

  // Referenced items that are not members of any hub (people in cast lists, works, clubs…).
  const need = new Set<string>();
  for (const [s, , o] of edges) for (const x of [s, o]) if (!entities.has(x)) need.add(x);
  const ids = [...need];
  const extra: Row[] = [];
  for (let i = 0; i < ids.length; i += 2500) {
    extra.push(
      ...(await run(
        `labels-${i}`,
        `SELECT ?i (SAMPLE(?l) AS ?label) (MAX(?s) AS ?sl) (GROUP_CONCAT(DISTINCT ?al; separator="|") AS ?aliases) WHERE {
          VALUES ?i { ${ids.slice(i, i + 2500).map((x) => `wd:${x}`).join(' ')} }
          ?i wikibase:sitelinks ?s . ?i rdfs:label ?l . FILTER(LANG(?l) IN ("en", "mul"))
          OPTIONAL { ?i skos:altLabel ?al . FILTER(LANG(?al) IN ("en", "mul")) }
        } GROUP BY ?i`,
      )),
    );
  }
  const relOf = new Map<string, string>();
  for (const [s, rel, o] of edges) {
    if (rel === 'starring' || rel === 'director') relOf.set(o, 'person');
    if (rel === 'played_for') relOf.set(s, 'person');
    if (rel === 'appears_in') relOf.set(o, 'concept');
  }
  for (const r of extra) {
    const id = qid(r.i);
    const type = relOf.get(id) ?? 'concept';
    entities.set(id, {
      qid: id,
      name: r.label,
      sl: Number(r.sl),
      aliases: (r.aliases ?? '').split('|').filter((a) => a && a !== r.label).slice(0, 8),
      type,
      domain: type === 'person' ? 'film' : 'pop',
    });
  }
  for (const [s, rel] of edges) if (rel === 'played_for' && entities.has(s)) entities.get(s)!.type = 'person';

  const out = {
    hubs,
    entities: [...entities.values()].map((e) => [e.qid, e.name, e.type, e.domain, e.sl, e.aliases.join('|')]),
    memberOf,
    edges: edges.filter(([s, , o]) => entities.has(s) && entities.has(o)),
  };
  const file = 'src/graph/data/classes.snapshot.json';
  writeFileSync(file, JSON.stringify(out));
  console.log(`wrote ${out.entities.length} entities, ${out.memberOf.length} memberships, ${out.edges.length} edges → ${file}`);
}

await main();
