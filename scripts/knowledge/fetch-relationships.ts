import { writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { buildGraph } from '../../src/graph/build';
import { allModules } from '../../src/graph/index';
import { REL } from '../../src/graph/relations';

// CC0 Wikidata statements between entities already identified in the archive.
// Run with: npx tsx scripts/knowledge/fetch-relationships.ts
const endpoint = 'https://qlever.dev/api/wikidata';
const batchSize = 2500;
const prefix = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX wikibase: <http://wikiba.se/ontology#>`;
const properties = [
  { relation: 'starring', property: 'P161' },
  { relation: 'director', property: 'P57' },
  { relation: 'appears_in', property: 'P1441' },
  { relation: 'plays_for', property: 'P54' },
] as const;

const graph = buildGraph(allModules(false));
const qid = /^Q[1-9]\d*$/;
const identified = [...graph.entities.values()].filter((e) => e.qid && qid.test(e.qid));
const existing = new Set(graph.edges.map(({ s, rel, o }) => `${s}|${rel}|${o}`));
type Pair = [number, number];
type Rows = { s: { value: string }; o: { value: string } }[];

async function query(subjects: string[], property: string): Promise<Rows> {
  const sparql = `${prefix}
SELECT DISTINCT ?s ?o WHERE {
  VALUES ?s { ${subjects.map((id) => `wd:${id}`).join(' ')} }
  ?s p:${property} ?statement .
  ?statement ps:${property} ?o ; wikibase:rank ?rank .
  FILTER(?rank != wikibase:DeprecatedRank)
}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    await wait(3000 + attempt * 5000);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/sparql-results+json',
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'DominoTrivia/1.0 (Wikidata CC0 archive)',
      },
      body: new URLSearchParams({ query: sparql }),
      signal: AbortSignal.timeout(20_000),
    });
    if (response.ok) {
      const data = await response.json() as { results: { bindings: Rows } };
      return data.results.bindings;
    }
    if (response.status !== 429 && response.status < 500) {
      throw new Error(`QLever returned HTTP ${response.status} for ${property}`);
    }
  }
  throw new Error(`Could not fetch ${property} after four attempts`);
}

const out: Record<string, Pair[]> = {};
for (const { relation, property } of properties) {
  const def = REL[relation];
  const subjects = new Map(identified.filter((e) => {
    if (!def.subj.includes(e.type)) return false;
    if (relation !== 'plays_for' || e.domain === 'sports' || e.domain === 'soccer') return true;
    return graph.out.get(e.id)?.some((edge) => edge.rel === 'member_of' && (edge.topic === 'sports' || edge.topic === 'soccer'));
  }).map((e) => [e.qid!, e.id]));
  const objects = new Map(identified.filter((e) => def.obj.includes(e.type)).map((e) => [e.qid!, e.id]));
  const sourceIds = [...subjects.keys()];
  const pairs: Pair[] = [];
  for (let offset = 0; offset < sourceIds.length; offset += batchSize) {
    const rows = await query(sourceIds.slice(offset, offset + batchSize), property);
    for (const { s, o } of rows) {
      const sQid = s.value.slice(s.value.lastIndexOf('/') + 1);
      const oQid = o.value.slice(o.value.lastIndexOf('/') + 1);
      const sId = subjects.get(sQid);
      const oId = objects.get(oQid);
      if (!sId || !oId || sId === oId || existing.has(`${sId}|${relation}|${oId}`)) continue;
      // The universe a character belongs to (P1080) would not prove an appearance in a particular work.
      pairs.push([Number(sQid.slice(1)), Number(oQid.slice(1))]);
    }
  }
  out[relation] = pairs.sort(([as, ao], [bs, bo]) => as - bs || ao - bo);
  console.log(`${relation}: ${pairs.length} additional facts`);
}

const output = fileURLToPath(new URL('../../src/knowledge/relationship-supplement.json', import.meta.url));
writeFileSync(output, JSON.stringify(out) + '\n');
