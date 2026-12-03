import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { key } from '../../src/engine/normalize';
import { footballPage, type Footballer } from '../../src/knowledge/football-roster';

// Wikidata CC0. English and language-neutral labels, published aliases, team
// memberships, and explicit citizenship for documented association footballers.
const endpoint = 'https://qlever.dev/api/wikidata';
const cache = resolve('.cache/football-roster');
const out = resolve('public/data/football-roster');
const pageSize = 18_000;
mkdirSync(cache, { recursive: true });

const prefixes = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX wikibase: <http://wikiba.se/ontology#>`;
const qualifying = `
  ?item wdt:P31 wd:Q5 ; wdt:P106 wd:Q937857 ; wdt:P54 ?knownTeam ; rdfs:label ?candidateLabel .
  FILTER(LANG(?candidateLabel) IN ("en", "mul"))
`;

type Binding = Record<string, { value: string } | undefined>;

async function readPage(filename: string, query: string): Promise<Binding[]> {
  const file = resolve(cache, filename);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as Binding[];
  for (let attempt = 0; attempt < 5; attempt++) {
    await wait(2700 + 4500 * attempt);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Accept: 'application/sparql-results+json',
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'DominoTrivia/1.0 (Wikidata CC0 archive)',
        },
        body: new URLSearchParams({ query: prefixes + '\n' + query }),
        signal: AbortSignal.timeout(50_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.json() as { results: { bindings: Binding[] } };
      const rows = body.results.bindings;
      if (!Array.isArray(rows)) throw new Error('Invalid query result');
      writeFileSync(file, JSON.stringify(rows));
      return rows;
    } catch (error) {
      console.warn(`${filename}, attempt ${attempt + 1}: ${String(error)}`);
    }
  }
  throw new Error(`QLever could not finish downloading ${filename}; successful batches are cached`);
}

function qid(uri: string): number {
  return Number(/\/Q([1-9]\d*)$/.exec(uri)?.[1]);
}

function ids(list: string): number[] {
  return [...new Set(list.split('|').map(qid).filter(Number.isSafeInteger))].sort((a, b) => a - b);
}

const counts = await readPage('count.json', `SELECT (COUNT(DISTINCT ?item) AS ?total) WHERE { ${qualifying} }`);
const total = Number(counts[0]?.total?.value);
if (!Number.isSafeInteger(total) || total < 10_000) throw new Error('The source returned an unexpected number of players');

const pages = new Map<string, Map<string, Footballer[]>>();
const seen = new Set<number>();
let emptyNames = 0;
for (let offset = 0; offset < total; offset += pageSize) {
  const bindings = await readPage(`batch-${offset}.json`, `
  SELECT ?item (SAMPLE(?english) AS ?en) (SAMPLE(?neutral) AS ?mul)
    (GROUP_CONCAT(DISTINCT ?alt; SEPARATOR="|") AS ?aliases)
    (GROUP_CONCAT(DISTINCT STR(?team); SEPARATOR="|") AS ?clubs)
    (GROUP_CONCAT(DISTINCT STR(?country); SEPARATOR="|") AS ?countries)
    (MAX(COALESCE(?female, 0)) AS ?woman)
  WHERE {
    { SELECT DISTINCT ?item WHERE { ${qualifying} }
      ORDER BY ?item LIMIT ${pageSize} OFFSET ${offset} }
    OPTIONAL { ?item rdfs:label ?english . FILTER(LANG(?english) = "en") }
    OPTIONAL { ?item rdfs:label ?neutral . FILTER(LANG(?neutral) = "mul") }
    OPTIONAL { ?item skos:altLabel ?alt . FILTER(LANG(?alt) IN ("en", "mul")) }
    OPTIONAL { ?item p:P54 ?career . ?career ps:P54 ?team ; wikibase:rank ?rank .
      FILTER(?rank != wikibase:DeprecatedRank) }
    OPTIONAL { ?item wdt:P27 ?country }
    OPTIONAL { ?item wdt:P21 wd:Q6581072 . BIND(1 AS ?female) }
  }
  GROUP BY ?item`);
  if (bindings.length !== Math.min(pageSize, total - offset)) throw new Error(`Incomplete or changed source snapshot at offset ${offset}`);
  for (const binding of bindings) {
    const id = qid(binding.item!.value);
    if (!Number.isSafeInteger(id) || seen.has(id)) throw new Error(`Invalid or duplicate ID in batch ${offset}`);
    seen.add(id);
    const label = binding.en?.value ?? binding.mul?.value ?? '';
    const names = new Set([label, binding.mul?.value ?? '', ...(binding.aliases?.value ?? '').split('|')]
      .map(key).filter((name) => name.length >= 2 && !/^q\d+$/.test(name)));
    if (!label || !names.size) {
      emptyNames++;
      continue;
    }
    const player: Footballer = [id, label, ids(binding.clubs?.value ?? ''), ids(binding.countries?.value ?? '')];
    if (binding.woman?.value === '1') player.push(1);
    for (const name of names) {
      const page = footballPage(name);
      const index = pages.get(page) ?? pages.set(page, new Map()).get(page)!;
      const entries = index.get(name) ?? index.set(name, []).get(name)!;
      entries.push(player);
    }
  }
  console.log(`Read ${seen.size.toLocaleString()} of ${total.toLocaleString()} footballers`);
}

mkdirSync(out, { recursive: true });
for (const [page, names] of pages) {
  const sorted = [...names].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  writeFileSync(resolve(out, `${page}.json`), JSON.stringify(Object.fromEntries(sorted)) + '\n');
}
console.log(`Published ${seen.size - emptyNames} nameable players and ${pages.size} lookup pages`);
