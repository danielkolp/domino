/** Print oracle-player chains for eyeballing: npx tsx scripts/sim-chains.ts [runs] [depth] [topic] */
import { getGraph } from '../src/graph/index';
import { startRun, submit, type Run } from '../src/engine/game';
import { mulberry32 } from '../src/engine/rng';

const g = getGraph();
const N = Number(process.argv[2] ?? 5);
const depth = Number(process.argv[3] ?? 14);
const topic = process.argv[4] as never;
for (let i = 0; i < N; i++) {
  const rng = mulberry32(i * 31 + 7);
  let run: Run = startRun(g, { mode: 'free', seed: `EYE-${i}`, topic });
  console.log(`\n=== run ${i}`);
  while (run.active && run.chain.length < depth) {
    const a = run.active;
    const answers = a.picked.viable;
    const pick = answers[Math.floor(rng() * answers.length)];
    console.log(`${String(a.n).padStart(2)} [${a.picked.question.rel}${a.via ? ' VIA ' + a.via : ''}] ${a.picked.question.text}  (${a.picked.question.answers.length} ans, d=${a.picked.difficulty.toFixed(1)}) -> ${g.entities.get(pick)!.name}`);
    run = submit(g, run, g.entities.get(pick)!.name, 1000).run;
  }
}
