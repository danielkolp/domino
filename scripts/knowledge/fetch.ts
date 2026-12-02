/**
 * Build-time Wikidata knowledge fetch (CC0).
 *
 *   npx tsx scripts/knowledge/fetch.ts [categoryId …]
 *
 * For each category in spec.ts: rank candidates by sitelinks, then fetch English
 * labels + aliases and the facts listed in `facets`. Results are cached under
 * .cache/knowledge (resumable) and written to src/knowledge/wd/<id>.json plus
 * src/knowledge/wd/refs.json for referenced items (teams, developers, genres …).
 *
 * The game never calls this; it ships the snapshot. (It does make a small,
 * optional live lookup for answers the snapshot lacks: see engine/verify.ts.)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SPEC, type CatSpec } from '../../src/knowledge/spec';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'domino-trivia-data-build/1.0 (open-source trivia game; CC0 data snapshot)';
const CACHE = resolve('.cache/knowledge');
const OUT = resolve('src/knowledge/wd');
mkdirSync(CACHE, { recursive: true });
mkdirSync(OUT, { recursive: true });

type Binding = Record<string, { value: string } | undefined>;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sparql(query: string, attempt = 0): Promise<Binding[]> {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ query }).toString(),
      signal: AbortSignal.timeout(110_000),
    });
    if (res.status === 429 || res.status >= 500) {
      if (attempt > 6) throw new Error(`SPARQL ${res.status}`);
      const wait = Number(res.headers.get('retry-after')) * 1000 || 4000 * (attempt + 1);
      await sleep(wait);
      return sparql(query, attempt + 1);
    }
    if (!res.ok) throw new Error(`SPARQL ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return ((await res.json()) as { results: { bindings: Binding[] } }).results.bindings;
  } catch (err) {
    if (attempt > 6) throw err;
    await sleep(3000 * (attempt + 1));
    return sparql(query, attempt + 1);
  }
}

const num = (uri?: string) => Number((uri ?? '').replace(/^.*\/Q/, ''));
const v = (b: Binding, k: string) => b[k]?.value ?? '';
const chunk = <T>(arr: T[], n: number) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
const values = (ids: number[]) => ids.map((i) => `wd:Q${i}`).join(' ');

export type Row = [qid: number, label: string, sl: number, aliases: string[], facets: Record<string, number[]>];

/** "THE GODFATHER" → "The Godfather" (some regional English labels are all capitals). */
function fixCase(label: string): string {
  if (label.length < 4 || label !== label.toUpperCase() || !/[A-Z]{3}/.test(label)) return label;
  const small = new Set(['of', 'the', 'and', 'a', 'an', 'in', 'on', 'for', 'to', 'at', 'by', 'vs']);
  return label
    .toLowerCase()
    .split(' ')
    .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

/** en beats a regional English label beats "mul" (Wikidata's shared multilingual label). */
const rankOf = (lg: string) => (lg === 'en' ? 0 : lg === 'mul' ? 2 : 1);

async function labelsFor(ids: number[]): Promise<Map<number, { label: string; aliases: string[]; sl: number }>> {
  const out = new Map<number, { label: string; aliases: string[]; sl: number; rank: number }>();
  for (const batch of chunk(ids, 400)) {
    // Any English variant (en, en-gb, en-ca …) or the shared "mul" label: Wikidata keeps a single
    // "mul" label for names identical in every language, which is how Avatar, Pink Floyd, IKEA,
    // Netflix and Iceland are stored, with no "en" label at all.
    const rows = await sparql(`SELECT ?item ?label (LANG(?label) AS ?lg) ?sl (GROUP_CONCAT(DISTINCT ?alt; separator="|") AS ?alts) WHERE {
      VALUES ?item { ${values(batch)} }
      ?item rdfs:label ?label . FILTER(LANGMATCHES(LANG(?label), "en") || LANG(?label) = "mul")
      OPTIONAL { ?item wikibase:sitelinks ?sl }
      OPTIONAL { ?item skos:altLabel ?alt . FILTER(LANGMATCHES(LANG(?alt), "en") || LANG(?alt) = "mul") }
    } GROUP BY ?item ?label ?lg ?sl`);
    for (const r of rows) {
      const id = num(v(r, 'item'));
      const rank = rankOf(v(r, 'lg'));
      const have = out.get(id);
      if (have && have.rank <= rank) continue;
      out.set(id, {
        label: fixCase(v(r, 'label')),
        sl: Number(v(r, 'sl')) || 0,
        aliases: v(r, 'alts') ? v(r, 'alts').split('|').filter(Boolean) : [],
        rank,
      });
    }
  }
  return out;
}

export interface Coverage { minSl: number; limit: number; candidates: number; kept: number; capped: boolean; matching?: number }
const coverage = new Map<string, Coverage>();

async function fetchCategory(c: CatSpec): Promise<Row[]> {
  const cands = await sparql(`SELECT ?item ?sl WHERE { ${c.where} ?item wikibase:sitelinks ?sl . FILTER(?sl >= ${c.minSl}) } ORDER BY DESC(?sl) LIMIT ${c.limit}`);
  // How many items match at this notability cut? (If more than we kept, the snapshot is truncated.)
  let matching: number | undefined;
  if (c.etype !== 'person') {
    try {
      const n = await sparql(`SELECT (COUNT(DISTINCT ?item) AS ?n) WHERE { ${c.where} ?item wikibase:sitelinks ?sl . FILTER(?sl >= ${c.minSl}) }`);
      matching = Number(v(n[0] ?? {}, 'n')) || undefined;
    } catch { /* a count that times out is simply unknown */ }
  }
  const slOf = new Map<number, number>();
  for (const r of cands) slOf.set(num(v(r, 'item')), Number(v(r, 'sl')));
  let ids = [...slOf.keys()];
  // Polymaths are listed under every occupation they ever had: drop people with too many.
  if (c.maxOcc) {
    const keep = new Set<number>();
    for (const batch of chunk(ids, 300)) {
      const rows = await sparql(`SELECT ?item (COUNT(?o) AS ?n) WHERE { VALUES ?item { ${values(batch)} } ?item wdt:P106 ?o } GROUP BY ?item`);
      for (const r of rows) if (Number(v(r, 'n')) <= c.maxOcc) keep.add(num(v(r, 'item')));
    }
    ids = ids.filter((id) => keep.has(id));
  }
  // Evidence that the person really does this: roles, films directed, recordings …
  if (c.evidence) {
    const keep = new Set<number>();
    for (const batch of chunk(ids, 200)) {
      const rows = await sparql(`SELECT ?item (COUNT(DISTINCT ?w) AS ?n) WHERE { VALUES ?item { ${values(batch)} } ?w wdt:${c.evidence.p} ?item } GROUP BY ?item`);
      for (const r of rows) if (Number(v(r, 'n')) >= c.evidence.min) keep.add(num(v(r, 'item')));
    }
    ids = ids.filter((id) => keep.has(id));
  }
  const labels = await labelsFor(ids);
  const facets = new Map<number, Record<string, number[]>>();
  for (const f of c.facets ?? []) {
    for (const batch of chunk(ids, 400)) {
      const filter = f.minSl ? `?val wikibase:sitelinks ?vs . FILTER(?vs >= ${f.minSl})` : '';
      const rows = await sparql(`SELECT ?item ?val WHERE { VALUES ?item { ${values(batch)} } ?item wdt:${f.p} ?val . FILTER(ISIRI(?val)) ${filter} }`);
      for (const r of rows) {
        const item = num(v(r, 'item'));
        const val = num(v(r, 'val'));
        if (!val) continue;
        const rec = facets.get(item) ?? facets.set(item, {}).get(item)!;
        const list = (rec[f.p] ??= []);
        if (!list.includes(val) && list.length < (f.max ?? 4)) list.push(val);
      }
    }
  }
  const rows: Row[] = [];
  coverage.set(c.id, { minSl: c.minSl, limit: c.limit, candidates: cands.length, kept: 0, capped: cands.length >= c.limit, ...(matching && { matching }) });
  for (const id of ids) {
    const l = labels.get(id);
    if (!l?.label || /^Q\d+$/.test(l.label)) continue;
    rows.push([id, l.label, slOf.get(id) ?? l.sl, l.aliases, facets.get(id) ?? {}]);
  }
  coverage.get(c.id)!.kept = rows.length;
  return rows;
}

async function main() {
  const only = process.argv.slice(2);
  const todo = SPEC.filter((c) => !c.derive && (!only.length || only.includes(c.id)));
  let next = 0;
  const worker = async () => {
    for (;;) {
      const c = todo[next++];
      if (!c) return;
      const file = resolve(CACHE, `${c.id}.json`);
      if (existsSync(file) && !only.length) {
        console.log(`cached   ${c.id}`);
        continue;
      }
      const t0 = Date.now();
      try {
        const rows = await fetchCategory(c);
        writeFileSync(file, JSON.stringify(rows));
        writeFileSync(resolve(CACHE, `${c.id}.cov.json`), JSON.stringify(coverage.get(c.id)));
        console.log(`fetched  ${c.id.padEnd(24)} ${String(rows.length).padStart(5)} rows  ${((Date.now() - t0) / 1000).toFixed(0)}s  e.g. ${rows.slice(0, 3).map((r) => r[1]).join(', ')}`);
      } catch (e) {
        console.log(`FAILED   ${c.id}: ${(e as Error).message}`);
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  // Women: the female members of every people category already fetched.
  const womanSpec = SPEC.find((c) => c.derive === 'female');
  if (womanSpec) {
    const byQ = new Map<number, Row>();
    for (const c of SPEC) {
      if (c.etype !== 'person' || c.derive) continue;
      const f = resolve(CACHE, `${c.id}.json`);
      if (!existsSync(f)) continue;
      for (const r of JSON.parse(readFileSync(f, 'utf8')) as Row[]) if (!byQ.has(r[0])) byQ.set(r[0], r);
    }
    const female = new Set<number>();
    for (const batch of chunk([...byQ.keys()], 1000)) {
      const rows = await sparql(`SELECT ?item WHERE { VALUES ?item { ${values(batch)} } ?item wdt:P21 wd:Q6581072 }`);
      for (const r of rows) female.add(num(v(r, 'item')));
    }
    const out = [...female].map((q) => byQ.get(q)!).sort((a, b) => b[2] - a[2]);
    writeFileSync(resolve(CACHE, `${womanSpec.id}.json`), JSON.stringify(out));
    console.log(`derived  ${womanSpec.id.padEnd(24)} ${String(out.length).padStart(5)} rows  e.g. ${out.slice(0, 4).map((r) => r[1]).join(', ')}`);
  }

  // Referenced items (teams, developers, genres …) that aren't category members.
  const members = new Set<number>();
  const refIds = new Set<number>();
  const cats: Row[][] = [];
  for (const c of SPEC) {
    const file = resolve(CACHE, `${c.id}.json`);
    if (!existsSync(file)) continue;
    const rows = JSON.parse(readFileSync(file, 'utf8')) as Row[];
    cats.push(rows);
    for (const r of rows) members.add(r[0]);
  }
  for (const rows of cats) for (const r of rows) for (const vals of Object.values(r[4])) for (const q of vals) if (!members.has(q)) refIds.add(q);
  const refFile = resolve(CACHE, 'refs.json');
  let refs: Record<string, [string, number, string[]]> = existsSync(refFile) ? JSON.parse(readFileSync(refFile, 'utf8')) : {};
  const need = [...refIds].filter((q) => !refs[q]);
  console.log(`refs: ${refIds.size} referenced, ${need.length} to fetch`);
  const got = await labelsFor(need);
  for (const [q, l] of got) refs[q] = [l.label, l.sl, l.aliases];
  writeFileSync(refFile, JSON.stringify(refs));

  // Write the shipped snapshot.
  for (const c of SPEC) {
    const file = resolve(CACHE, `${c.id}.json`);
    if (!existsSync(file)) continue;
    const rows = JSON.parse(readFileSync(file, 'utf8')) as Row[];
    writeFileSync(resolve(OUT, `${c.id}.json`), JSON.stringify(rows));
  }
  // Coverage ledger: what each category took, and whether it was cut off.
  const ledger: Record<string, Coverage | { derived: true; rows: number }> = {};
  for (const c of SPEC) {
    const f = resolve(CACHE, `${c.id}.cov.json`);
    if (existsSync(f)) ledger[c.id] = JSON.parse(readFileSync(f, 'utf8'));
    else if (c.derive && existsSync(resolve(CACHE, `${c.id}.json`))) ledger[c.id] = { derived: true, rows: (JSON.parse(readFileSync(resolve(CACHE, `${c.id}.json`), 'utf8')) as Row[]).length };
  }
  writeFileSync(resolve(OUT, '_coverage.json'), JSON.stringify(ledger, null, 1));
  const cut = Object.entries(ledger).filter(([, l]) => 'capped' in l && l.capped).map(([id]) => id);
  console.log(cut.length ? `STILL TRUNCATED (raise the cap): ${cut.join(', ')}` : 'no category hit its cap');
  const used: typeof refs = {};
  for (const q of refIds) if (refs[q]) used[q] = refs[q];
  writeFileSync(resolve(OUT, 'refs.json'), JSON.stringify(used));
  console.log('done');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
