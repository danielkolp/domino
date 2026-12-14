/** Reproducible local documentation of each playable clue and its answer IDs.
 * Stream the export so the browser never has to download a duplicate archive.
 */
import { createWriteStream, mkdirSync } from 'node:fs';
import { createGzip } from 'node:zlib';
import { pipeline } from 'node:stream/promises';
import { getGraph } from '../src/graph';
import { askableFor, extraQuestionsFor } from '../src/engine/questions';
import { resolvedQid } from '../src/graph/data/qids';
import { APPROVED, approvedId } from '../src/knowledge/approved';
import { hasFootballRoster } from '../src/knowledge/football-roster';
import { checkable } from '../src/engine/verify';
import { autoAliases } from '../src/engine/normalize';

const g = getGraph();
const out = '.cache/catalog';
mkdirSync(out, {recursive:true});
const count = {entities:0, questions:0, answers:0, extras:0};
const families: Record<string,number> = {};
function* names() {
  for (const e of g.entities.values()) {
    count.entities++;
    const aliases = new Set([...e.aliases, ...e.preferredAliases ?? [], ...autoAliases(e.name,e.type)]);
    yield JSON.stringify({id:e.id, name:e.name, aliases:[...aliases], fame:e.fame,
      qid:e.qid ?? resolvedQid(e.id), type:e.type, domain:e.domain}) + '\n';
  }
}
function* questions() {
  for (const subject of g.entities.keys()) {
    for (const q of [...askableFor(g,subject), ...extraQuestionsFor(g,subject)]) {
      const approvals = APPROVED.filter(a => a.clueId === q.id);
      const ids = [...new Set([...q.answers, ...approvals.map(approvedId)])];
      if (!ids.length || ids.some(id => !g.entities.has(id))) throw new Error('Missing answer for ' + q.id);
      count.questions++;
      count.answers += ids.length;
      if (q.rel.startsWith('extra_')) {
        count.extras++;
        families[q.rel] = (families[q.rel] ?? 0) + 1;
      }
      yield JSON.stringify({id:q.id, prompt:q.text, subject, relation:q.rel, direction:q.dir, answers:ids,
        aliases:q.answerAliases, approvals:approvals.length ? approvals : undefined, explanation:q.explanation,
        closed:q.closed, roster:hasFootballRoster(g,q), live:!q.closed && checkable(g,q),
        source:q.answerSource ?? 'public/data-sources.txt'}) + '\n';
    }
  }
}
for (const [file, rows] of [['names', names()], ['questions',questions()]] as const) {
  await pipeline(rows,createGzip({level:1}),createWriteStream(out+'/'+file+'.jsonl.gz'));
}
console.log(count, families);
