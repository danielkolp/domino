/**
 * Well-known answers each served clue is missing (CC0 Wikidata, through QLever).
 *
 *   npx tsx scripts/audit/served.ts 300                       # which clues Classic and Crazy serve
 *   ALL_MODES=1 OUT=scripts/audit/served-all.json npx tsx scripts/audit/served.ts 100   # every other mode
 *   npx tsx scripts/knowledge/fetch-clue-answers.ts
 *
 * For every broad bank ("Name a drink") and every open clue the selector served
 * in the audit, runs the clue's own live check (engine/verify checkPattern) over
 * Wikidata for items with at least MIN_SL sitelinks, and keeps the ones the
 * archive doesn't have as an answer yet. A clue whose whole well-known set fits
 * under the limit is marked complete: with its answers added, the bundled data
 * covers it without a network call (Daily serves only such clues, or closed ones).
 *
 * Writes src/knowledge/clue-answers.json: { clues: [...], entities: { Qid: [label, sitelinks, aliases] } }.
 * Run again to top it up: what an earlier run added is kept (the archive already has it), and
 * answers whose names couldn't be fetched last time are fetched now.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { questionsFor, type Question } from '../../src/engine/questions';
import { checkPattern } from '../../src/engine/verify';
import { getGraph } from '../../src/graph/index';

const endpoint = 'https://qlever.dev/api/wikidata';
const OUT = 'src/knowledge/clue-answers.json';
const SERVED = ['scripts/audit/served.json', 'scripts/audit/served-all.json'];
const UA = 'DominoTrivia/1.0 (Wikidata CC0 archive)';
const PREFIX = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
`;
/** Broad banks: famous answers only. Narrow clues ("a museum in London"): a lower bar. */
const BROAD = { minSl: 30, limit: 200 };
const NARROW = { minSl: 12, limit: 120 };

type Binding = Record<string, { value: string } | undefined>;
async function sparql(query: string): Promise<Binding[] | null> {
  for (let attempt = 0; attempt < 4; attempt++) {
    await wait(400 + attempt * 4000);
    try {
      const res = await fetch(`${endpoint}?${new URLSearchParams({ query: PREFIX + query })}`, {
        headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA },
        signal: AbortSignal.timeout(90_000),
      });
      if (res.ok) return ((await res.json()) as { results: { bindings: Binding[] } }).results.bindings;
      if (res.status !== 429 && res.status < 500) return null; // the pattern doesn't run on QLever
    } catch {
      /* retry */
    }
  }
  return null;
}

const g = getGraph();
const qidOf = (id: string) => {
  const e = g.entities.get(id);
  return e?.qid ?? (/^wd_(Q\d+)$/.exec(id)?.[1]);
};
const num = (uri: string) => uri.slice(uri.lastIndexOf('/') + 1);

// The clues to check.
const clues = new Map<string, { q: Question; broad: boolean }>();
for (const e of g.entities.values()) {
  if (e.type !== 'hub' || e.tags.includes('merged')) continue;
  for (const q of questionsFor(g, e.id)) if (q.rel === 'member_of' && q.dir === 'inv' && !q.group && !q.closed) clues.set(q.id, { q, broad: true });
}
for (const file of SERVED.filter((f) => existsSync(f))) {
  const served = JSON.parse(readFileSync(file, 'utf8')) as { id: string; closed: boolean }[];
  const byId = new Map<string, Question>();
  for (const s of served) {
    if (s.closed || clues.has(s.id)) continue;
    const subject = s.id.split('|')[0];
    if (!byId.size || !byId.has(s.id)) for (const q of questionsFor(g, subject)) byId.set(q.id, q);
    const q = byId.get(s.id);
    if (q && (q.dir === 'inv' || q.dir === 'fwd')) clues.set(q.id, { q, broad: false });
  }
}
// Clues the regression tests name (tests/false-rejections.test.ts), served or not.
const EXTRA = ['apple|product_of|inv', 'soccer_fc_barcelona|plays_for|inv|footballer'];
for (const id of EXTRA) {
  const q = questionsFor(g, id.split('|')[0]).find((x) => x.id === id);
  if (q && !clues.has(id)) clues.set(id, { q, broad: false });
}
console.log(`${clues.size} clues to check`);

type ClueOut = { id: string; rel: string; dir: string; subject: string; group?: string; answers: string[]; complete: boolean };
type Named = Record<string, [string, number, string[]]>;
const prev = existsSync(OUT) ? (JSON.parse(readFileSync(OUT, 'utf8')) as { clues: ClueOut[]; entities: Named }) : { clues: [], entities: {} };
const prevAnswers = new Map(prev.clues.map((c) => [c.id, c.answers]));
// Results are cached per clue and pattern, so an interrupted run picks up where it stopped.
const CACHE = '.cache/clue-answers';
mkdirSync(CACHE, { recursive: true });
const cacheFile = (text: string) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `${CACHE}/${(h >>> 0).toString(36)}.json`;
};
const out: ClueOut[] = [];
const failed: string[] = [];
const wanted = new Set<string>();
let checked = 0;
const todo = [...clues.values()];
async function worker() {
  for (;;) {
    const next = todo.shift();
    if (!next) return;
    const { q, broad } = next;
    const pattern = checkPattern(g, q)?.replace(/hint:Prior hint:gearing "forward" \./g, '');
    if (!pattern) continue;
    const { minSl, limit } = broad ? BROAD : NARROW;
    const query = `SELECT DISTINCT ?x ?sl WHERE { { ${pattern} } ?x wikibase:sitelinks ?sl . FILTER(?sl >= ${minSl}) } ORDER BY DESC(?sl) LIMIT ${limit}`;
    const file = cacheFile(query);
    let found: string[] | null = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as string[] : null;
    if (!found) {
      const rows = await sparql(query);
      if (rows) {
        found = [...new Set(rows.map((r) => num(r.x!.value)))].filter((x) => /^Q\d+$/.test(x));
        writeFileSync(file, JSON.stringify(found));
      }
    }
    checked++;
    if (checked % 50 === 0) console.log(`${checked}/${clues.size} checked, ${wanted.size} answers to add`);
    if (!found) {
      // The endpoint refused it this time: keep what an earlier run found.
      const kept = prev.clues.find((c) => c.id === q.id);
      if (kept) out.push(kept);
      else failed.push(q.id);
      continue;
    }
    const have = new Set(q.answers.map(qidOf).filter(Boolean));
    // The archive already holds what an earlier run added: keep those, and add what's new.
    const missing = [...new Set([...(prevAnswers.get(q.id) ?? []), ...found.filter((x) => !have.has(x))])];
    for (const x of missing) if (!prev.entities[x]) wanted.add(x);
    const [subject, rel, dir, group] = q.id.split('|');
    out.push({ id: q.id, rel, dir, subject, ...(group && { group }), answers: missing, complete: found.length < limit });
  }
}
await Promise.all(Array.from({ length: 6 }, worker));

// Names for the answers to add.
const entities: Named = { ...prev.entities };
// A batch that fails is tried again, smaller: a dropped batch silently loses its answers.
for (let pass = 0, size = 150; pass < 4; pass++, size = Math.max(25, size / 2)) {
  const ids = [...wanted].filter((x) => !entities[x]);
  if (!ids.length) break;
  console.log(`names: ${ids.length} to fetch (pass ${pass + 1})`);
  for (let i = 0; i < ids.length; i += size) {
    const batch = ids.slice(i, i + size).map((x) => `wd:${x}`).join(' ');
    // Many well-known items now carry only a language-neutral ("mul") name, not an English one: Kobe Bryant.
    const rows = await sparql(`SELECT ?x ?sl (SAMPLE(?en) AS ?le) (SAMPLE(?mul) AS ?lm) (GROUP_CONCAT(DISTINCT ?a; separator="|") AS ?alts) WHERE {
      VALUES ?x { ${batch} } ?x wikibase:sitelinks ?sl .
      OPTIONAL { ?x rdfs:label ?en . FILTER(LANG(?en) = "en") } OPTIONAL { ?x rdfs:label ?mul . FILTER(LANG(?mul) = "mul") }
      OPTIONAL { ?x skos:altLabel ?a . FILTER(LANG(?a) = "en" || LANG(?a) = "mul") } } GROUP BY ?x ?sl`) ?? [];
    for (const r of rows) {
      const label = r.le?.value ?? r.lm?.value;
      if (!label) continue;
      const alts = (r.alts?.value ?? '').split('|').filter((a) => a && a.length <= 60).slice(0, 8);
      entities[num(r.x!.value)] = [label, Number(r.sl!.value), alts];
    }
  }
}
if (failed.length) console.log(`${failed.length} clues the endpoint refused: ${failed.slice(0, 20).join(', ')}`);
const unnamed = [...wanted].filter((x) => !entities[x]).length;
if (unnamed) console.log(`${unnamed} answers still without a name (no English or language-neutral name, or the endpoint refused)`);
const clean = out.map((c) => ({ ...c, answers: c.answers.filter((x) => entities[x]) })).sort((a, b) => a.id.localeCompare(b.id));
writeFileSync(OUT, `${JSON.stringify({ clues: clean, entities })}\n`);
console.log(`${clean.length} clues, ${clean.filter((c) => c.complete).length} complete, ${Object.keys(entities).length} answers to add`);
