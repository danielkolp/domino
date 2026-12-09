/**
 * Classic route bench: how often a fair Safe/Risky fork exists and how long prepareNext takes.
 *   npx tsx scripts/audit/route-bench.ts [runs] [depth] [risky-share]
 * The oracle answers with a viable answer and takes Risky with probability `risky-share`.
 */
import { DIFFICULTIES, type Difficulty } from '../../src/config/difficulty';
import { chooseRoute, prepareNext, ricochet, forkFor, startRun, submit, type Run } from '../../src/engine/game';
import { mulberry32 } from '../../src/engine/rng';
import { getGraph } from '../../src/graph/index';

const g = getGraph();
const runs = Number(process.argv[2] ?? 40);
const depth = Number(process.argv[3] ?? 14);
const riskyShare = Number(process.argv[4] ?? 0.5);
const levels = Object.keys(DIFFICULTIES) as Difficulty[];

const times: number[] = [];
const riskyTimes: number[] = [];
let forks = 0;
let prepared = 0;
let ricochets = 0;
let ricochetTries = 0;
const ricochetTimes: number[] = [];

for (let i = 0; i < runs; i++) {
  const rng = mulberry32(i * 97 + 13);
  const difficulty = levels[i % levels.length];
  let run: Run = startRun(g, { mode: 'free', seed: `BENCH-${i}`, difficulty, multi: i % 4 === 3, roguelike: true });
  while (run.chain.length < depth && !run.over) {
    if (!run.active) {
      if (run.classic?.offer) run = { ...run, classic: { ...run.classic, offer: undefined } };
      const before = run;
      const t = performance.now();
      run = prepareNext(g, run);
      times.push(performance.now() - t);
      // The fork search again on its own (warm caches): the cost Classic adds to the step every mode already pays.
      const next = run.active ?? run.classic?.fork?.safe;
      if (next) {
        const r = performance.now();
        forkFor(g, before, next, before.chain.at(-1)!.answer, before.classic?.proof);
        riskyTimes.push(performance.now() - r);
      }
      prepared++;
      if (run.classic?.fork) {
        forks++;
        run = chooseRoute(g, run, rng() < riskyShare ? 'risky' : 'safe');
      }
      continue;
    }
    if (i % 3 === 0 && run.chain.length === 4 && !run.classic?.ricochetUsed && !run.active.got?.length) {
      const t = performance.now();
      const r = ricochet(g, run);
      ricochetTimes.push(performance.now() - t);
      ricochetTries++;
      if (r.ok) ricochets++;
      run = r.run;
    }
    const a = run.active;
    if (!a) continue;
    const open = a.picked.viable.filter((id) => !run.used.includes(id));
    const pick = open[Math.floor(rng() * open.length)] ?? a.picked.question.answers.find((id) => !run.used.includes(id));
    if (!pick) break;
    run = submit(g, run, g.entities.get(pick)!.name, 1000).run;
  }
}

const pct = (xs: number[], p: number) => {
  const s = xs.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0;
};
console.log(`runs ${runs}, depth ${depth}: prepareNext ${prepared}x, fork rate ${(forks / Math.max(1, prepared) * 100).toFixed(1)}%`);
console.log(`prepareNext ms  p50 ${pct(times, 0.5).toFixed(1)}  p95 ${pct(times, 0.95).toFixed(1)}  max ${pct(times, 1).toFixed(1)}`);
console.log(`fork search ms  p50 ${pct(riskyTimes, 0.5).toFixed(1)}  p95 ${pct(riskyTimes, 0.95).toFixed(1)}  max ${pct(riskyTimes, 1).toFixed(1)}`);
console.log(`ricochet ${ricochets}/${ricochetTries} ok, ms p50 ${pct(ricochetTimes, 0.5).toFixed(1)}  p95 ${pct(ricochetTimes, 0.95).toFixed(1)}`);
