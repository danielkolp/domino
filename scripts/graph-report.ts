/**
 * npm run graph:report
 *
 * Integrity checks + coverage stats + simulated runs.
 * The simulation plays 2,000 games with an "oracle" player that always
 * answers correctly (picking a random valid answer), and reports how deep
 * the archive can carry a chain before it runs out of connections.
 */
import { DIFFICULTY, isDifficulty, runTier, TIERS, tierFor } from '../src/config/difficulty';
import { buildGraph } from '../src/graph/build';
import { allModules, CURATED } from '../src/graph/index';
import { checkGraph, checkModules } from '../src/graph/validate';
import { startRun, submit, type Run } from '../src/engine/game';
import { questionsFor } from '../src/engine/questions';
import { canVerify } from '../src/engine/verify';
import { mulberry32 } from '../src/engine/rng';
import type { Domain } from '../src/graph/schema';

const modules = allModules();
const issues = checkModules(modules);
const errors = issues.filter((i) => i.level === 'error');
if (errors.length) {
  console.log(`\n${errors.length} ERRORS`);
  for (const e of errors.slice(0, 80)) console.log('  ✗', e.msg);
  process.exit(1);
}

const g = buildGraph(modules);
const curatedCount = CURATED.reduce((a, m) => a + m.entities.length, 0);
const wd = modules[modules.length - 1];
console.log(`\nARCHIVE`);
console.log(`  entities  ${g.entities.size}  (curated ${curatedCount}, wikidata ${wd.entities.length})`);
console.log(`  edges     ${g.edges.length}  (wikidata ${wd.edges.length})`);

const byDomain = new Map<Domain, number>();
for (const e of g.entities.values()) byDomain.set(e.domain, (byDomain.get(e.domain) ?? 0) + 1);
console.log(`  domains   ${[...byDomain].sort((a, b) => b[1] - a[1]).map(([d, n]) => `${d} ${n}`).join(' · ')}`);

const warns = checkGraph(g);
console.log(`  dead ends ${warns.length}`);
if (process.argv.includes('--verbose')) for (const w of warns.slice(0, 60)) console.log('   ', w.msg);

if (process.argv.includes('--coverage')) {
  const origins = ['Wikidata', 'GeoNames/Nobel/OpenFootball', 'Wikidata/WordNet/ConceptNet'];
  const edgeSources = new Map<string, string>();
  for (const [index, data] of modules.entries()) {
    const source = CURATED.includes(data) ? 'Reviewed' : origins[index - CURATED.length];
    for (const e of data.edges) {
      const key = `${e.s}|${e.rel}|${e.o}`;
      if (!edgeSources.has(key)) edgeSources.set(key, source);
    }
  }
  const families = new Map<string, { complete: number; examples: number; live: number; sources: Set<string> }>();
  for (const id of g.entities.keys()) {
    for (const q of questionsFor(g, id)) {
      const key = `${q.rel} · ${q.dir}`;
      const counts = families.get(key) ?? { complete: 0, examples: 0, live: 0, sources: new Set<string>() };
      families.set(key, counts);
      if (q.closed) counts.complete++;
      else counts.examples++;
      if (canVerify(g, q)) counts.live++;
      if (q.answerSource) counts.sources.add(q.answerSource);
      for (const answer of q.answers) {
        const [s, o] = q.dir === 'inv' || q.dir === 'edgeInv' ? [answer, id] : [id, answer];
        counts.sources.add(edgeSources.get(`${s}|${q.rel}|${o}`) ?? 'Derived from archive');
      }
    }
  }
  console.log('\nQUESTION COVERAGE');
  for (const [family, row] of [...families].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`  ${family} · ${row.complete} complete, ${row.examples} examples, ${row.live} with live verification · ${[...row.sources].sort().join(', ')}`);
  }
}

// ---- simulation ----
const N = Number(process.argv.find((a) => a.startsWith('--runs='))?.slice(7) ?? 2000);
const modeArg = process.argv.find((a) => a.startsWith('--difficulty='))?.slice(13) ?? 'classic';
if (!isDifficulty(modeArg)) throw new Error(`Unknown difficulty: ${modeArg}`);
const difficulty = modeArg;
const samples = Number(process.argv.find((a) => a.startsWith('--samples='))?.slice(10) ?? 0);
const sampleByTier: string[][] = TIERS.map(() => []);
if (N === 0) process.exit(0);
const depths: number[] = [];
const tierHits = new Array(TIERS.length).fill(0);
const diffByTier: number[][] = TIERS.map(() => []);
const domainSwitches: number[] = [];
const rels = new Map<string, number>();
let pivots = 0;
let questions = 0;
const openings = new Set<string>();
let listy = 0;
let answerSum = 0;
const viByDepth = { near: [] as number[], far: [] as number[] };
const t0 = performance.now();
for (let i = 0; i < N; i++) {
  const rng = mulberry32(i * 7919 + 13);
  let run: Run = startRun(g, { mode: 'free', seed: `SIM-${i}`, difficulty });
  openings.add(run.active!.picked.question.text);
  let switches = 0;
  let last: Domain | undefined;
  while (run.active && run.chain.length < 60) {
    const a = run.active;
    diffByTier[a.tier.index].push(a.picked.difficulty);
    if (sampleByTier[a.tier.index].length < samples && (i * 31 + a.n) % 17 === 0) sampleByTier[a.tier.index].push(`${a.picked.difficulty.toFixed(1)}  ${(a.prompt ?? a.picked.question.text).replace(/\*/g, '')}`);
    rels.set(a.picked.question.rel, (rels.get(a.picked.question.rel) ?? 0) + 1);
    if (a.via) pivots++;
    questions++;
    if (a.picked.question.answers.length >= 3) listy++;
    answerSum += Math.min(a.picked.open, 500);
    if (a.tier.index === TIERS.length - 1) (a.n <= 30 ? viByDepth.near : viByDepth.far).push(a.picked.difficulty);
    // Players type answers they know: pick in proportion to fame, not uniformly.
    const pool = a.picked.viable;
    const weights = pool.map((id) => DIFFICULTY.fameWeight[g.entities.get(id)!.fame] || DIFFICULTY.fameWeight[1]);
    let r = rng() * weights.reduce((x, y) => x + y, 0);
    const ans = pool.find((_, j) => (r -= weights[j]) <= 0) ?? pool[pool.length - 1];
    const name = g.entities.get(ans)!.name;
    const res = submit(g, run, name, 3000);
    if (res.verdict.kind !== 'accept') {
      console.log(`  ! oracle rejected "${name}" for "${a.picked.question.text}" → ${res.verdict.kind}`);
      break;
    }
    const d = g.entities.get(ans)!.domain;
    if (last && d !== last) switches++;
    last = d;
    run = res.run;
  }
  depths.push(run.chain.length);
  domainSwitches.push(run.chain.length > 1 ? switches / (run.chain.length - 1) : 0);
  tierHits[tierFor(run.chain.length + 1).index]++;
}
const ms = performance.now() - t0;
depths.sort((a, b) => a - b);
const pct = (p: number) => depths[Math.floor((depths.length - 1) * p)];
const reach30 = depths.filter((d) => d >= 30).length / depths.length;
console.log(`\nSIMULATION  ${N} oracle runs  (${(ms / N).toFixed(1)} ms/run)`);
console.log(`  depth p5 ${pct(0.05)} · p50 ${pct(0.5)} · p95 ${pct(0.95)} · min ${depths[0]}`);
console.log(`  reach ≥30: ${(reach30 * 100).toFixed(1)}%   (target ≥95%; cap 60)`);
console.log(`  domain switch rate: ${((domainSwitches.reduce((a, b) => a + b, 0) / N) * 100).toFixed(0)}%`);
console.log(`  pivots through neighbours: ${pivots} (${((pivots / questions) * 100).toFixed(1)}% of questions)`);
console.log(`  mean difficulty by tier:`);
TIERS.forEach((t, i) => {
  const xs = diffByTier[i];
  const m = xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
  console.log(`    ${t.roman.padEnd(3)} ${t.label.padEnd(13)} target ${runTier(t.from, difficulty).target.toFixed(1)}  actual ${m.toFixed(2)}  (n=${xs.length})`);
  for (const line of sampleByTier[i]) console.log(`        ${line}`);
});
const mean = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / (xs.length || 1)).toFixed(2);
console.log(`    (VI by depth: q${TIERS[TIERS.length - 1].from}–30 ${mean(viByDepth.near)} · q31+ ${mean(viByDepth.far)} — the archive thins out as a run uses it up)`);
const totalRel = [...rels.values()].reduce((a, b) => a + b, 0);
const born = (rels.get('born_city') ?? 0) + (rels.get('born_country') ?? 0) + (rels.get('born_state') ?? 0);
console.log(`  distinct opening questions in ${N} runs: ${openings.size}`);
console.log(`  questions with ≥3 valid answers: ${((listy / questions) * 100).toFixed(0)}% · mean open answers (capped 500): ${(answerSum / questions).toFixed(0)}`);
console.log(`  birthplace share (born_*): ${((born / totalRel) * 100).toFixed(1)}%`);
console.log(`  relation mix: ${[...rels].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([r, n]) => `${r} ${n}`).join(' · ')}`);
