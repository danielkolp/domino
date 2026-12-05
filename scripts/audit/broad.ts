/**
 * Pass rate of the broad clues in tests/fixtures/broad-clues.ts, offline (no network):
 * a valid answer or alias passes when accepted, a wrong one when it isn't.
 *   npx tsx scripts/audit/broad.ts [out.json]
 */
import { writeFileSync } from 'node:fs';
import { judge } from '../../src/engine/matcher';
import { questionsFor } from '../../src/engine/questions';
import { getGraph } from '../../src/graph/index';
import { BROAD_CLUES } from '../../tests/fixtures/broad-clues';

const g = getGraph();
const out: Record<string, { text: string; pass: number; total: number; fails: string[] }> = {};
let pass = 0, total = 0;
for (const c of BROAD_CLUES) {
  const q = questionsFor(g, c.hub).find((x) => x.rel === 'member_of' && x.dir === 'inv' && !x.group);
  if (!q) { out[c.hub] = { text: 'MISSING', pass: 0, total: c.valid.length + c.alias.length + c.wrong.length, fails: ['no question'] }; continue; }
  const fails: string[] = [];
  let p = 0;
  for (const t of [...c.valid, ...c.alias]) { const v = judge(g, q, t, new Set()); if (v.kind === 'accept') p++; else fails.push(`${t}:${v.kind}`); }
  for (const t of c.wrong) { const v = judge(g, q, t, new Set()); if (v.kind !== 'accept') p++; else fails.push(`!${t}=${g.entities.get(v.id)?.name}`); }
  const n = c.valid.length + c.alias.length + c.wrong.length;
  out[c.hub] = { text: q.text, pass: p, total: n, fails };
  pass += p; total += n;
}
for (const r of Object.values(out)) console.log(`${String(Math.round((100 * r.pass) / r.total)).padStart(3)}%  ${String(r.pass).padStart(2)}/${r.total}  ${r.text.padEnd(42)} ${r.fails.join(' | ')}`);
console.log(`\nOVERALL ${pass}/${total} = ${((100 * pass) / total).toFixed(1)}%`);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
