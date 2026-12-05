/**
 * Which clues the selector actually serves, and how often: plays many runs with
 * correct answers and counts every question asked. Writes scripts/audit/served.json.
 *   npx tsx scripts/audit/served.ts [runs]
 */
import { writeFileSync } from 'node:fs';
import { startRun, submit, type Run, type StartOptions } from '../../src/engine/game';
import { dailySeed } from '../../src/engine/daily';
import { canVerify } from '../../src/engine/verify';
import { getGraph } from '../../src/graph/index';

const g = getGraph();
const RUNS = Number(process.argv[2] ?? 60);
type Stat = { id: string; text: string; served: number; answers: number; closed: boolean; live: boolean; modes: Record<string, number> };
const stats = new Map<string, Stat>();

function play(label: string, opts: StartOptions, rounds: number) {
  let run: Run = startRun(g, opts);
  for (let r = 0; r < rounds && run.active; r++) {
    const a = run.active;
    const q = a.picked.question;
    const s = stats.get(q.id) ?? { id: q.id, text: q.text, served: 0, answers: q.answers.length, closed: q.closed, live: canVerify(g, q), modes: {} };
    s.served++;
    s.modes[label] = (s.modes[label] ?? 0) + 1;
    stats.set(q.id, s);
    // Answer the round correctly, one viable answer at a time.
    const n = a.n;
    for (const id of a.picked.viable) {
      if (!run.active || run.active.n !== n) break;
      if (run.used.includes(id)) continue;
      run = submit(g, run, g.entities.get(id)!.name, 2000).run;
    }
    if (run.active && run.active.n === n) break; // couldn't finish the round
  }
}

import { DIFFICULTIES, type Difficulty } from '../../src/config/difficulty';
import { TOPICS } from '../../src/config/topics';
import type { Domain } from '../../src/graph/schema';

// Every other way to play: each difficulty, Several mode, and each topic.
if (process.env.ALL_MODES) {
  for (let i = 0; i < RUNS / 5; i++) {
    for (const difficulty of Object.keys(DIFFICULTIES) as Difficulty[]) {
      play('free', { mode: 'free', seed: `AUDIT-D-${difficulty}-${i}`, difficulty }, 20);
      play('several', { mode: 'free', seed: `AUDIT-S-${difficulty}-${i}`, difficulty, multi: true }, 12);
    }
    for (const topic of Object.keys(TOPICS) as Domain[]) play('topic', { mode: 'free', seed: `AUDIT-T-${topic}-${i}`, topic }, 15);
  }
}
const day = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * 86400000).toISOString().slice(0, 10);
for (let i = 0; i < RUNS; i++) {
  play('classic', { mode: 'free', seed: `AUDIT-C-${i}`, difficulty: 'classic' }, 20);
  play('crazy', { mode: 'free', seed: `AUDIT-Z-${i}`, difficulty: 'classic', crowd: true }, 8);
  if (!process.env.NO_DAILY) play('daily', { mode: 'daily', seed: dailySeed(day(i)), dateKey: day(i) }, 20);
}
const out = [...stats.values()].sort((a, b) => b.served - a.served);
writeFileSync(process.env.OUT ?? 'scripts/audit/served.json', JSON.stringify(out, null, 1));
const open = out.filter((s) => !s.closed);
console.log(`${out.length} distinct clues served; ${open.length} open-ended`);
for (const s of open.slice(0, 60)) console.log(String(s.served).padStart(4), String(s.answers).padStart(6), s.live ? 'live' : '    ', JSON.stringify(s.modes), s.text);
