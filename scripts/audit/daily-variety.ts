/**
 * How varied Daily is: plays 90 days with correct answers and counts distinct
 * clues, openers, relations and topics.   npx tsx scripts/audit/daily-variety.ts
 */
import { dailySeed } from '../../src/engine/daily';
import { startRun, submit, type Run } from '../../src/engine/game';
import { getGraph } from '../../src/graph/index';

const g = getGraph();
const clues = new Set<string>();
const openers = new Set<string>();
const rels = new Map<string, number>();
const domains = new Map<string, number>();
let rounds = 0;
let short = 0;
for (let i = 0; i < 90; i++) {
  const day = new Date(Date.UTC(2027, 0, 1) + i * 86400000).toISOString().slice(0, 10);
  let run: Run = startRun(g, { mode: 'daily', seed: dailySeed(day), dateKey: day });
  if (run.active) openers.add(run.active.picked.question.id);
  let n = 0;
  for (; n < 25 && run.active; n++) {
    const q = run.active.picked.question;
    clues.add(q.id);
    rels.set(q.rel, (rels.get(q.rel) ?? 0) + 1);
    domains.set(run.active.picked.domain, (domains.get(run.active.picked.domain) ?? 0) + 1);
    rounds++;
    run = submit(g, run, g.entities.get(run.active.picked.viable[0])!.name, 2000).run;
  }
  if (n < 25) short++;
}
const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${((100 * v) / rounds).toFixed(0)}%`).join(', ');
console.log(`90 days, ${rounds} rounds: ${clues.size} distinct clues (${((100 * clues.size) / rounds).toFixed(0)}% fresh), ${openers.size} distinct openers, ${short} chains ran out before 25`);
console.log(`relations: ${rels.size} (${top(rels)})`);
console.log(`topics: ${domains.size} (${top(domains)})`);
