/**
 * npx tsx scripts/difficulty-probe.ts
 * Histogram of question difficulty across the whole archive, with samples per band.
 */
import { questionsFor } from '../src/engine/questions';
import { difficultyOf } from '../src/engine/selector';
import { getGraph } from '../src/graph/index';

const g = getGraph();
const hist = new Array(7).fill(0);
const samples: Record<number, string[]> = {};
let total = 0;
for (const id of g.entities.keys()) {
  for (const q of questionsFor(g, id)) {
    const d = difficultyOf(g, q, q.answers);
    const b = Math.round(d);
    hist[b]++;
    total++;
    const s = (samples[b] ??= []);
    if (s.length < 500)
      s.push(
        `${d.toFixed(1)} ${q.text.replace(/\*/g, '')}  [${q.answers.length}: ${q.answers
          .slice(0, 2)
          .map((a) => g.entities.get(a)!.name)
          .join(', ')}]`,
      );
  }
}
console.log('questions', total, '|', hist.map((n, i) => `${i}:${n}`).join(' '));
for (const b of [1, 2, 3, 4, 5, 6]) {
  const s = samples[b] ?? [];
  console.log(`\n== ${b}`);
  for (let i = 0; i < 9 && s.length; i++) console.log('  ', s[Math.floor(Math.random() * s.length)]);
}
