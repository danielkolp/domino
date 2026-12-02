/**
 * Give every curated / GeoNames entity its Wikidata id, so any question about it can be
 * checked live against Wikidata (see engine/verify.ts).
 *
 *   npx tsx scripts/knowledge/link-qids.ts
 *
 * Writes src/knowledge/qids.json ({ entityId: "Q42" }) and a review report under
 * .cache/knowledge/qid-review.json. It is conservative: a match needs an exact label (or alias)
 * AND a class that fits the entity's type, and when several candidates fit, the best-known one
 * must clearly win. Anything else is reported, never guessed.
 *
 *  - GeoNames cities: GeoNames id → Wikidata property P1566 (exact).
 *  - GeoNames countries: ISO 3166-1 alpha-2 → P297 (exact).
 *  - Everything else: label/alias + class check.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { key } from '../../src/engine/normalize';
import { CURATED } from '../../src/graph/index';
import { openDataModule } from '../../src/graph/data/open-data';
import { wikidataModule } from '../../src/graph/data/wikidata';
import { CLASSES } from '../../src/knowledge/classes';
import type { Entity, EType } from '../../src/graph/schema';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'domino-trivia-data-build/1.0 (open-source trivia game; CC0 data snapshot)';
type Binding = Record<string, { value: string } | undefined>;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const v = (b: Binding, k: string) => b[k]?.value ?? '';
const chunk = <T>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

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
      await sleep(Number(res.headers.get('retry-after')) * 1000 || 4000 * (attempt + 1));
      return sparql(query, attempt + 1);
    }
    if (!res.ok) throw new Error(`SPARQL ${res.status}: ${(await res.text()).slice(0, 160)}`);
    return ((await res.json()) as { results: { bindings: Binding[] } }).results.bindings;
  } catch (e) {
    if (attempt > 6) throw e;
    await sleep(3000 * (attempt + 1));
    return sparql(query, attempt + 1);
  }
}

const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

async function main() {
  const existing = [...CURATED, wikidataModule(CURATED)];
  const all = [...existing, openDataModule(existing)].flatMap((m) => m.entities);
  const todo = all.filter((e) => e.type !== 'hub' && !e.qid && !/^(wd_Q|kg\d*_Q|lx_|lex_|ext_|lst_)/.test(e.id));
  console.log(`${todo.length} entities without a Wikidata id`);

  const partialFile = resolve('.cache/knowledge/qids.partial.json');
  mkdirSync(resolve('.cache/knowledge'), { recursive: true });
  // Resume: ids linked by an earlier (possibly interrupted) run are kept.
  const out: Record<string, string> = existsSync(partialFile) ? JSON.parse(readFileSync(partialFile, 'utf8')) : {};
  const review: { id: string; name: string; type: string; why: string }[] = [];
  let sinceSave = 0;
  const save = (force = false) => {
    if (!force && ++sinceSave < 5) return;
    sinceSave = 0;
    writeFileSync(partialFile, JSON.stringify(out));
  };
  /** One failed batch (connection reset, timeout) must not lose the rest of the run. */
  const safely = async (what: string, fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      console.log(`
  ! ${what} failed (${(e as Error).message.slice(0, 80)}); continuing, rerun to retry`);
    }
    save();
  };

  /* ---- GeoNames cities ---- */
  const cities = todo.filter((e) => /^geo_city_\d+$/.test(e.id));
  for (const batch of chunk(cities.filter((e) => !out[e.id]), 400)) await safely('geonames batch', async () => {
    const ids = batch.map((e) => e.id.replace('geo_city_', ''));
    const rows = await sparql(`SELECT ?gid ?item WHERE { VALUES ?gid { ${ids.map((i) => `"${i}"`).join(' ')} } ?item wdt:P1566 ?gid }`);
    const byGid = new Map<string, string[]>();
    for (const r of rows) (byGid.get(v(r, 'gid')) ?? byGid.set(v(r, 'gid'), []).get(v(r, 'gid'))!).push(v(r, 'item').replace(/^.*\//, ''));
    for (const e of batch) {
      const hit = byGid.get(e.id.replace('geo_city_', ''));
      if (hit?.length === 1) out[e.id] = hit[0];
    }
    process.stdout.write(`\rgeonames cities ${Object.keys(out).length}/${cities.length}`);
  });
  console.log();

  /* ---- GeoNames countries (ISO alpha-2) ---- */
  const geoCountries = todo.filter((e) => /^geo_country_[a-z]{2}$/.test(e.id) && !out[e.id]);
  if (geoCountries.length) await safely('countries', async () => {
    const codes = geoCountries.map((e) => e.id.slice(-2).toUpperCase());
    const rows = await sparql(`SELECT ?code ?item WHERE { VALUES ?code { ${codes.map((c) => `"${c}"`).join(' ')} } ?item wdt:P297 ?code }`);
    const byCode = new Map<string, string[]>();
    for (const r of rows) (byCode.get(v(r, 'code')) ?? byCode.set(v(r, 'code'), []).get(v(r, 'code'))!).push(v(r, 'item').replace(/^.*\//, ''));
    for (const e of geoCountries) {
      const hit = byCode.get(e.id.slice(-2).toUpperCase());
      if (hit?.length === 1) out[e.id] = hit[0];
      else review.push({ id: e.id, name: e.name, type: e.type, why: `ISO ${e.id.slice(-2)}: ${hit?.length ?? 0} matches` });
    }
  });

  /* ---- everything else: label/alias + class ---- */
  const rest = todo.filter((e) => !out[e.id] && !/^geo_/.test(e.id));
  // Curated countries carry ISO codes in their ids too (e.g. 'brazil' has none): use names, below.
  const byType = new Map<EType, Entity[]>();
  for (const e of rest) (byType.get(e.type) ?? byType.set(e.type, []).get(e.type)!).push(e);
  for (const [type, ents] of byType) {
    const classes = CLASSES[type];
    if (!classes) {
      for (const e of ents) review.push({ id: e.id, name: e.name, type, why: 'no class mapping for this type' });
      continue;
    }
    for (const batch of chunk(ents, 120)) await safely(`${type} batch`, async () => {
      const labels = new Map<string, Entity[]>();
      for (const e of batch) for (const n of [e.name, ...e.aliases.slice(0, 2)]) {
        if (!key(n)) continue;
        (labels.get(n) ?? labels.set(n, []).get(n)!).push(e);
      }
      // Names identical in every language live under Wikidata's shared "mul" label, not "en".
      const values = [...labels.keys()].map((l) => `"${escape(l)}"@en "${escape(l)}"@mul`).join(' ');
      const rows = await sparql(`SELECT ?l ?item ?sl WHERE {
        VALUES ?l { ${values} }
        VALUES ?cls { ${classes.map((c) => `wd:${c}`).join(' ')} }
        ?item rdfs:label ?l ; wikibase:sitelinks ?sl ; wdt:P31/wdt:P279* ?cls .
      }`);
      const cands = new Map<string, Map<string, number>>(); // entity id → qid → sitelinks
      for (const r of rows) {
        const lab = v(r, 'l');
        for (const e of labels.get(lab) ?? []) {
          const m = cands.get(e.id) ?? cands.set(e.id, new Map()).get(e.id)!;
          m.set(v(r, 'item').replace(/^.*\//, ''), Number(v(r, 'sl')));
        }
      }
      for (const e of batch) {
        const m = cands.get(e.id);
        if (!m?.size) {
          review.push({ id: e.id, name: e.name, type, why: 'no label match of the right class' });
          continue;
        }
        const ranked = [...m].sort((a, b) => b[1] - a[1]);
        const [best, second] = ranked;
        // The name is unambiguous, or the best-known item clearly wins.
        if (ranked.length === 1 || best[1] >= (second?.[1] ?? 0) * (type === 'person' ? 3 : 2)) out[e.id] = best[0];
        else review.push({ id: e.id, name: e.name, type, why: `ambiguous: ${ranked.slice(0, 3).map(([q, sl]) => `${q}(${sl})`).join(' ')}` });
      }
      process.stdout.write(`\r${type.padEnd(12)} linked so far ${Object.keys(out).length}`);
    });
    console.log();
  }

  // A QID can belong to one entity only; duplicates are dropped and reported.
  const seen = new Map<string, string>();
  for (const [id, q] of Object.entries(out)) {
    const other = seen.get(q);
    if (other) {
      review.push({ id, name: all.find((e) => e.id === id)!.name, type: 'dup', why: `${q} already linked to ${other}` });
      delete out[id];
    } else seen.set(q, id);
  }

  save(true);
  writeFileSync(resolve('src/knowledge/qids.json'), JSON.stringify(Object.fromEntries(Object.entries(out).sort())));
  mkdirSync(resolve('.cache/knowledge'), { recursive: true });
  writeFileSync(resolve('.cache/knowledge/qid-review.json'), JSON.stringify(review, null, 1));
  console.log(`linked ${Object.keys(out).length} of ${todo.length}; ${review.length} need review (.cache/knowledge/qid-review.json)`);
  const why = new Map<string, number>();
  for (const r of review) why.set(r.why.split(':')[0], (why.get(r.why.split(':')[0]) ?? 0) + 1);
  console.log([...why].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${n} × ${k}`).join(' · '));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
