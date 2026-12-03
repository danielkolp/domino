import { questionsFor } from '../src/engine/questions';
import { verifyLive } from '../src/engine/live';
import { getGraph } from '../src/graph/index';
import { key } from '../src/engine/normalize';

/** Usage: tsx scripts/live-check.ts "<question text fragment>" "<typed answer>" */
const [frag, typed] = process.argv.slice(2);
const g = getGraph();
let found: ReturnType<typeof questionsFor>[number] | undefined;
for (const id of g.entities.keys()) {
  found = questionsFor(g, id).find((q) => q.text.toLowerCase().includes(frag.toLowerCase()));
  if (found) break;
}
if (!found) throw new Error(`No question containing "${frag}"`);
console.log('Q:', found.text, `(${found.answers.length} local answers; typed key ${key(typed)})`);
const t0 = Date.now();
const verified = await verifyLive(g, found, typed);
console.log('→', verified ? `${verified.id} = ${verified.name} [${verified.type}]` : 'unverified', `${Date.now() - t0}ms`);
