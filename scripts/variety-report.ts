/**
 * How varied are the questions? One simulated player plays runs back to back (a
 * random viable answer each time, and the app's memory of the last 240 questions
 * shown) and reports repeats and spread.
 *
 *   npx tsx scripts/variety-report.ts [runs=60] [length=15] [difficulty=classic]
 */
import { startRun, submit, type Run } from '../src/engine/game';
import { mulberry32 } from '../src/engine/rng';
import { promptKey } from '../src/engine/selector';
import { getGraph } from '../src/graph/index';

const runs = Number(process.argv[2] ?? 60);
const length = Number(process.argv[3] ?? 15);
const difficulty = (process.argv[4] ?? 'classic') as never;
const g = getGraph();

const promptRuns = new Map<string, number>();
const openers = new Map<string, number>();
const rels = new Map<string, number>();
const domains = new Map<string, number>();
const shapes = new Map<string, number>();
let asked = 0;
const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
/** "Name a film starring X." → "Name a … starring …": the template, without its subject. */
const shape = (text: string) => text.replace(/\*[^*]+\*/g, '…').split(' ').slice(0, 3).join(' ');

const started = Date.now();
let recent: string[] = [];
for (let i = 0; i < runs; i++) {
  const rng = mulberry32(i * 7919 + 13);
  let run: Run = startRun(g, { mode: 'free', seed: `VARIETY-${i}-${Math.floor(rng() * 1e9)}`, difficulty, recentPrompts: recent });
  const seen = new Set<string>();
  for (let n = 0; n < length && run.active; n++) {
    const p = run.active.picked;
    const text = p.question.text.replace(/\*/g, '');
    if (n === 0) bump(openers, text);
    seen.add(text);
    // Like rememberPrompt in src/state/storage.ts.
    recent = [...recent.filter((x) => x !== promptKey(p.question)), promptKey(p.question)].slice(-240);
    bump(rels, p.question.rel);
    bump(domains, p.domain);
    bump(shapes, shape(p.question.text));
    asked++;
    const pick = p.viable[Math.floor(rng() * p.viable.length)];
    run = submit(g, run, g.entities.get(pick)!.name, 3000).run;
  }
  for (const t of seen) bump(promptRuns, t);
}

const top = (m: Map<string, number>, n: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
const pct = (x: number) => `${((100 * x) / asked).toFixed(1)}%`;
const repeated = [...promptRuns.values()].filter((c) => c >= 3).length;
console.log(`${runs} runs, ${asked} questions, ${((Date.now() - started) / 1000).toFixed(0)}s`);
console.log(`distinct wordings: ${promptRuns.size} (${pct(promptRuns.size)} of questions); asked in 3+ runs: ${repeated}`);
console.log(`distinct openers: ${openers.size} of ${runs}; most common: ${top(openers, 4).map(([t, c]) => `${c}× ${t}`).join(' | ')}`);
console.log(`relations used: ${rels.size}; top 8: ${top(rels, 8).map(([r, c]) => `${r} ${pct(c)}`).join(', ')}`);
console.log(`domains: ${top(domains, 20).map(([d, c]) => `${d} ${pct(c)}`).join(', ')}`);
console.log(`openings of the wording: ${top(shapes, 8).map(([s, c]) => `"${s}" ${pct(c)}`).join(', ')}`);
console.log(`most repeated wordings: ${top(promptRuns, 6).map(([t, c]) => `${c} runs: ${t}`).join(' | ')}`);
