/** Compare regular-play diversity on matched seeds and no device history. */
import { readFileSync } from 'node:fs';
import { startRun, submit, advanceNow } from '../src/engine/game';
import { mulberry32 } from '../src/engine/rng';
import { promptKey, relFamily, seedPromptGroups } from '../src/engine/selector';
import { varietyBank } from '../src/engine/variety-bank';
import { unpackGraph, type Archive } from '../src/graph/archive';

const archive = JSON.parse(readFileSync(process.argv[2], 'utf8')) as Archive;
const graph = unpackGraph(archive);
if (archive.prompts) seedPromptGroups(graph, archive.prompts);
const bank = [...varietyBank(graph).values()].flat();
console.log(JSON.stringify({ addedClues: bank.length, addedFamilies: new Set(bank.map((q) => q.rel)).size,
  addedByTopic: Object.fromEntries([...new Set(bank.map((q) => q.domain!))].map((domain) => [domain, bank.filter((q) => q.domain === domain).length])) }));
const runs = Number(process.argv[3] ?? 80);
const rounds = Number(process.argv[4] ?? 18);
for (const expandedVariety of [false, true]) {
  const seen = new Set<string>();
  const firsts = new Set<string>();
  const shapes = new Set<string>();
  let played = 0;
  let repeatedFamily = 0;
  let extraPlayed = 0;
  let pivots = 0;
  let stalled = 0;
  for (let i = 0; i < runs; i++) {
    const rng = mulberry32(i * 7919 + 13);
    let run = startRun(graph, { mode: 'free', seed: `VARIETY-${i}`, roguelike: true, expandedVariety,
      difficulty: i % 3 === 0 ? 'relaxed' : i % 3 === 1 ? 'classic' : 'hard' });
    let previous = '';
    let n = 0;
    for (; n < rounds && run.active; n++) {
      const { question: q, viable } = run.active.picked;
      const k = promptKey(q);
      const family = relFamily(q.rel);
      if (!n) firsts.add(k);
      if (run.active.topicPivot) pivots++;
      if (family === previous) repeatedFamily++;
      if (q.explanation) extraPlayed++;
      previous = family;
      seen.add(k);
      shapes.add(family);
      played++;
      const answer = viable[Math.floor(rng() * viable.length)];
      if (!answer) break;
      run = advanceNow(graph, submit(graph, run, graph.entities.get(answer)!.name, 2000).run);
    }
    if (n < rounds) stalled++;
  }
  console.log(JSON.stringify({ expandedVariety, runs, rounds, played, distinct: seen.size,
    distinctRate: +(seen.size / played).toFixed(3), firsts: firsts.size, families: shapes.size,
    consecutiveSameFamily: repeatedFamily, pivots, stalled, extraPlayed }));
}
