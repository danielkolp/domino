/**
 * Which answer lists need expanding? For each open list question the game can
 * ask ("Name a film starring Tom Hanks."), count the items Wikidata says fit
 * (all of them, and the well-known ones: in 10+ Wikipedias) and compare with
 * the answers bundled in the archive. Class rules also match every individual
 * thing on record (each church tower is an architectural feature), so the
 * well-known count is the fairer measure of what's missing. A live check already
 * accepts any of them, but the chain can only continue from answers the
 * archive holds, so a thin list is a dead end waiting to happen.
 *
 *   npx tsx scripts/bank-report.ts [limit=400] [out=bank-report.tsv] [--cached]
 *
 * Answer banks ("Name a monotreme.") go first, then questions about the best-known
 * subjects. Counts are cached in scripts/.cache/bank-counts.json, so a rerun
 * resumes and a larger limit extends the report.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { askableFor, type Question } from '../src/engine/questions';
import { checkPattern } from '../src/engine/verify';
import { getGraph } from '../src/graph/index';

const limit = Number(process.argv[2] ?? 400);
const out = process.argv[3] ?? 'bank-report.tsv';
const CACHE = 'scripts/.cache/bank-counts.json';
const ENDPOINT = 'https://query.wikidata.org/sparql';
const HEADERS = { 'User-Agent': 'domino-trivia-bank-report/0.1', Accept: 'application/sparql-results+json' };
/** Too many to count within the query service's time limit. */
const TOO_MANY = -1;

const g = getGraph();
const cache: Record<string, [all: number, famous: number]> = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};

const todo: { q: Question; pattern: string; rank: number }[] = [];
for (const id of g.entities.keys()) {
  for (const q of askableFor(g, id)) {
    if (q.closed || q.dir !== 'inv') continue;
    const pattern = checkPattern(g, q);
    if (!pattern) continue;
    const bank = q.rel === 'member_of' ? 10 : 0;
    todo.push({ q, pattern, rank: bank + g.entities.get(q.subject)!.fame });
  }
}
todo.sort((a, b) => b.rank - a.rank || (a.q.id < b.q.id ? -1 : 1));
const chosen = todo.slice(0, limit);

const fmt = (n: number) => (n === TOO_MANY ? 'too many' : String(n));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function count(pattern: string): Promise<[number, number]> {
  const query = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX wikibase: <http://wikiba.se/ontology#>
SELECT (COUNT(DISTINCT ?x) AS ?n) (COUNT(DISTINCT ?famous) AS ?f) WHERE {
  ${pattern}
  OPTIONAL { ?x wikibase:sitelinks ?links FILTER(?links >= 10) BIND(?x AS ?famous) }
}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(`${ENDPOINT}?query=${encodeURIComponent(query)}`, { headers: HEADERS, signal: AbortSignal.timeout(30_000) }).catch(() => null);
    if (res?.ok) {
      const row = (await res.json()).results.bindings[0];
      return [Number(row.n.value), Number(row.f.value)];
    }
    // 500 with a timeout message, or our own 30 s cut-off: a list that large isn't worth waiting for.
    if (!res || res.status === 500) return [TOO_MANY, TOO_MANY];
    await wait(Math.min(30_000, Number(res.headers.get('retry-after') ?? 0) * 1000 || 5000 * (attempt + 1)));
  }
  throw new Error('Wikidata kept refusing; try again later');
}

// Four at a time: the query service's limit per client is five.
// --cached: write the report from the counts already saved, without asking Wikidata.
const queue = process.argv.includes('--cached') ? [] : chosen.filter(({ pattern }) => !(pattern in cache));
const save = () => {
  mkdirSync('scripts/.cache', { recursive: true });
  writeFileSync(CACHE, JSON.stringify(cache));
};
let done = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const { q, pattern } = next;
    const started = Date.now();
    cache[pattern] = await count(pattern);
    console.log(`${String(++done).padStart(4)}/${queue.length + done}  ${fmt(cache[pattern][1]).padStart(8)} ${fmt(cache[pattern][0]).padStart(8)}  ${q.answers.length.toString().padStart(5)}  ${((Date.now() - started) / 1000).toFixed(1)}s  ${q.text}`);
    if (done % 10 === 0) save();
    await wait(500);
  }
}));
save();

const rows = chosen
  .filter(({ pattern }) => cache[pattern])
  .map(({ q, pattern }) => ({ q, bundled: q.answers.length, all: cache[pattern][0], famous: cache[pattern][1] }))
  .sort((a, b) => missing(b) - missing(a));
/** Well-known answers Wikidata has beyond the bundled ones (roughly: some bundled answers aren't well known). */
function missing(r: { bundled: number; famous: number }) {
  return r.famous === TOO_MANY ? Infinity : r.famous - r.bundled;
}
writeFileSync(
  out,
  ['question\trelation\tbundled\twell-known on Wikidata\tall on Wikidata', ...rows.map((r) =>
    [r.q.text.replace(/\*/g, ''), r.q.rel, r.bundled, r.famous === TOO_MANY ? 'too many to count' : r.famous, r.all === TOO_MANY ? 'too many to count' : r.all].join('\t'))].join('\n') + '\n',
);
console.log(`${rows.length} questions written to ${out}`);
