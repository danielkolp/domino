/**
 * Drop word-list aliases that belong to another sense of the word.
 *
 *   npx tsx scripts/knowledge/clean-lexicon-aliases.ts
 *
 * build-lexicon.ts takes synonyms from WordNet and ConceptNet, which mix senses:
 * "bus" picked up "jalopy" and "busbar", "nut" picked up "crackpot". For each
 * member, find the Wikidata items with that name that fit the list's live check
 * (the vehicle called "bus", not the computer one) and keep an alias only if
 * one of them lists it too. A member Wikidata files elsewhere ("bicycle" is not
 * a road vehicle there) is matched by name alone; one it doesn't know at all
 * keeps plural and spelling variants only. Run it after build-lexicon.ts; rewrites
 * src/knowledge/lexicon.json.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { key } from '../../src/engine/normalize';
import { questionsFor } from '../../src/engine/questions';
import { checkPattern } from '../../src/engine/verify';
import { getGraph } from '../../src/graph/index';

type Member = [name: string, fame: number, aliases: string[]];
interface LexCat { id: string; noun: string; members: Member[] }

const FILE = 'src/knowledge/lexicon.json';
const ENDPOINT = 'https://query.wikidata.org/sparql';
const HEADERS = { 'User-Agent': 'domino-trivia-data-build/1.0 (lexicon alias check)', Accept: 'application/sparql-results+json' };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sparql(query: string): Promise<Record<string, { value: string }>[] | null> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { ...HEADERS, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ query }).toString(),
      signal: AbortSignal.timeout(90_000),
    }).catch(() => null);
    if (res?.ok) return (await res.json()).results.bindings;
    if (res && res.status !== 429 && res.status < 500) return null;
    await wait(Math.min(30_000, Number(res?.headers.get('retry-after') ?? 0) * 1000 || 4000 * (attempt + 1)));
  }
  return null;
}

/** English names (label and aliases) of the items called `names` that fit `pattern`, keyed by member name. */
async function namesOfItems(names: string[], pattern: string | null, labelOnly = false): Promise<Map<string, Set<string>> | null> {
  const lit = (s: string) => JSON.stringify(s) + '@en';
  const scope = pattern ?? '';
  const rows = await sparql(`PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?name ?other WHERE {
  VALUES ?name { ${names.map(lit).join(' ')} }
  ?x ${labelOnly ? 'rdfs:label' : 'rdfs:label|skos:altLabel'} ?name .
  ${scope}
  ?x rdfs:label|skos:altLabel ?other . FILTER(lang(?other) = "en")
}`);
  if (!rows) return null;
  const out = new Map<string, Set<string>>();
  for (const r of rows) {
    const name = r.name.value;
    if (!out.has(name)) out.set(name, new Set());
    out.get(name)!.add(key(r.other.value));
  }
  return out;
}

/** "bike"/"bikes", "axe"/"ax", "plough"/"plow": the same word, not another sense. */
function variant(name: string, alias: string): boolean {
  const a = key(name);
  const b = key(alias);
  if (a === b || a + 's' === b || b + 's' === a || a + 'es' === b || b + 'es' === a) return true;
  // One letter apart (ax/axe, colour/color after folding), on words long enough to mean it.
  if (Math.min(a.length, b.length) < 2 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + (a.length >= b.length ? 1 : 0)) === b.slice(i + (b.length >= a.length ? 1 : 0));
}

/**
 * Plant and animal lists: a name of two or more words is a common or scientific
 * name ("Indian banyan", "Ficus bengalensis"), not another sense of the word.
 * The stray senses are single words ("duck": "hedge", "dip").
 */
const TAXA = new Set(['bird', 'mammal', 'fish', 'insect', 'reptile', 'flower', 'tree']);
const longName = (alias: string) => alias.trim().split(/\s+/).length >= 2;

/** "rink" for "skating rink", "toddy" for "hot toddy": the alias is part of the name itself. */
function shortening(name: string, alias: string): boolean {
  const own = new Set(key(name).split(' '));
  const parts = key(alias).split(' ');
  return parts.join('').length >= 4 && parts.length < own.size && parts.every((p) => own.has(p));
}

const g = getGraph();
const hubByNoun = new Map<string, string>();
for (const e of g.entities.values()) if (e.type === 'hub' && e.noun && !hubByNoun.has(e.noun)) hubByNoun.set(e.noun, e.id);

const cats = JSON.parse(readFileSync(FILE, 'utf8')) as LexCat[];
let kept = 0;
let dropped = 0;
let unplaced = 0;
const examples: string[] = [];
for (const cat of cats) {
  const hub = hubByNoun.get(cat.noun);
  const bank = hub ? questionsFor(g, hub).find((q) => q.rel === 'member_of' && q.dir === 'inv') : undefined;
  const pattern = bank ? checkPattern(g, bank) : null;
  const withAliases = cat.members.filter((m) => m[2].length);
  const found = new Map<string, Set<string>>();
  for (let i = 0; i < withAliases.length; i += 60) {
    const batch = withAliases.slice(i, i + 60).map((m) => m[0]);
    // The class scope keeps the right sense; if Wikidata can't run it in time, match names alone.
    const got = (await namesOfItems(batch, pattern)) ?? (await namesOfItems(batch, null, true)) ?? new Map();
    for (const [name, others] of got) found.set(name, others);
    await wait(800);
  }
  // Wikidata files some members elsewhere ("bicycle" is not a road vehicle there): match those by name alone,
  // on items with that exact name (an item that only lists the word as an alias is another sense).
  const missing = withAliases.filter((m) => !found.has(m[0])).map((m) => m[0]);
  for (let i = 0; pattern && i < missing.length; i += 60) {
    const got = (await namesOfItems(missing.slice(i, i + 60), null, true)) ?? new Map();
    for (const [name, others] of got) found.set(name, others);
    await wait(800);
  }
  for (const m of withAliases) {
    const allowed = found.get(m[0]);
    if (!allowed) unplaced++;
    const before = m[2];
    m[2] = before.filter((alias) =>
      variant(m[0], alias) || (allowed?.has(key(alias)) ?? false) || (TAXA.has(cat.id) && longName(alias)) || shortening(m[0], alias));
    kept += m[2].length;
    dropped += before.length - m[2].length;
    const gone = before.filter((alias) => !m[2].includes(alias));
    if (gone.length && Math.random() < 0.04) examples.push(`${cat.id}/${m[0]}: kept ${m[2].join(', ') || '(none)'}; dropped ${gone.join(', ')}`);
  }
  console.log(`${cat.id.padEnd(20)} ${String(withAliases.length).padStart(4)} members with aliases, ${pattern ? 'class-scoped' : 'names only'}`);
}
writeFileSync(FILE, JSON.stringify(cats));
console.log(`aliases kept ${kept}, dropped ${dropped}; members Wikidata couldn't place: ${unplaced}`);
console.log(examples.join('\n'));
