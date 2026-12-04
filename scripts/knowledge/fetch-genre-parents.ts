import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SPEC } from '../../src/knowledge/spec';

// Which music genres sit inside which (grunge → alternative rock → rock), so a
// grunge song also answers "Name a rock song". Only genres the snapshot already
// uses are kept, as parents and as children. CC0 Wikidata, through QLever.
// Run with: npx tsx scripts/knowledge/fetch-genre-parents.ts
const endpoint = 'https://qlever.dev/api/wikidata';
const OUT = resolve('src/knowledge/wd/genre-parents.json');
const prefix = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>`;

type Row = [number, string, number, string[], Record<string, number[]>];
const genres = new Set<number>();
for (const spec of SPEC) {
  if (spec.domain !== 'music' || !spec.facets?.some((f) => f.p === 'P136')) continue;
  const rows = JSON.parse(readFileSync(resolve(`src/knowledge/wd/${spec.id}.json`), 'utf8')) as Row[];
  for (const r of rows) for (const g of r[4].P136 ?? []) genres.add(g);
}
const values = [...genres].map((q) => `wd:Q${q}`).join(' ');
const sparql = `${prefix}
SELECT DISTINCT ?g ?p WHERE {
  VALUES ?g { ${values} }
  VALUES ?p { ${values} }
  ?g wdt:P279+ ?p .
}`;

const response = await fetch(endpoint, {
  method: 'POST',
  headers: {
    Accept: 'application/sparql-results+json',
    'Content-Type': 'application/x-www-form-urlencoded',
    'User-Agent': 'DominoTrivia/1.0 (Wikidata CC0 archive)',
  },
  body: new URLSearchParams({ query: sparql }),
  signal: AbortSignal.timeout(120_000),
});
if (!response.ok) throw new Error(`QLever returned HTTP ${response.status}`);
const data = await response.json() as { results: { bindings: { g: { value: string }; p: { value: string } }[] } };
const num = (uri: string) => Number(uri.replace(/^.*\/Q/, ''));
const parents: Record<string, number[]> = {};
for (const b of data.results.bindings) {
  const g = num(b.g.value);
  const p = num(b.p.value);
  // "Song" is sometimes given as a genre; it isn't one.
  if (g !== p && p !== 7366) (parents[g] ??= []).push(p);
}
for (const list of Object.values(parents)) list.sort((a, b) => a - b);
const sorted = Object.fromEntries(Object.entries(parents).sort(([a], [b]) => Number(a) - Number(b)));
writeFileSync(OUT, `${JSON.stringify(sorted)}\n`);
console.log(`${genres.size} genres, ${Object.keys(sorted).length} with parents`);
