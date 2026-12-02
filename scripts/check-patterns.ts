/**
 * Sanity-check every live-verification pattern against the real Wikidata endpoint.
 *
 *   npx tsx scripts/check-patterns.ts
 *
 * For each relation (and direction) that has a `REL_PATH`, picks sample questions from the
 * archive and asks Wikidata the same query the game would, for a *known-correct* answer taken
 * from the archive. A pattern that errors (bad SPARQL) or never finds a known-correct answer
 * would silently disable the live check for that relation, so this lists them.
 */
import { questionsFor, type Question } from '../src/engine/questions';
import { checkPattern, qidOf } from '../src/engine/verify';
import { getGraph } from '../src/graph/index';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'domino-trivia-data-build/1.0 (open-source trivia game; pattern check)';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const g = getGraph();

async function ask(pattern: string, qid: string): Promise<{ ok: boolean; err?: string }> {
  const query = `ASK { VALUES ?x { wd:${qid} } ${pattern} . }`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ query }).toString(),
        signal: AbortSignal.timeout(40_000),
      });
      if (res.status === 429 || res.status >= 500) { await sleep(3000 * (attempt + 1)); continue; }
      if (!res.ok) return { ok: false, err: `${res.status} ${(await res.text()).slice(0, 100).replace(/\s+/g, ' ')}` };
      return { ok: ((await res.json()) as { boolean: boolean }).boolean };
    } catch (e) {
      await sleep(2000 * (attempt + 1));
      if (attempt === 3) return { ok: false, err: (e as Error).message.slice(0, 80) };
    }
  }
  return { ok: false, err: 'rate limited' };
}

async function main() {
  // Group sample questions by relation|direction; take a few that have a verifiable pattern.
  const samples = new Map<string, Question[]>();
  let total = 0;
  let verifiable = 0;
  const unverifiable = new Map<string, number>();
  for (const id of g.entities.keys()) {
    for (const q of questionsFor(g, id)) {
      total++;
      const k = `${q.rel}|${q.dir}`;
      if (checkPattern(g, q)) {
        verifiable++;
        const list = samples.get(k) ?? samples.set(k, []).get(k)!;
        if (list.length < 12 && q.answers.length) list.push(q);
      } else unverifiable.set(k, (unverifiable.get(k) ?? 0) + 1);
    }
  }
  console.log(`${verifiable} of ${total} questions have a live-check pattern (${((100 * verifiable) / total).toFixed(1)}%)`);
  console.log('no pattern:', [...unverifiable].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${k}×${n}`).join('  '));

  const bad: string[] = [];
  for (const [k, qs] of [...samples].sort()) {
    let tried = 0;
    let hit = 0;
    let lastErr = '';
    for (const q of qs) {
      // A known-correct answer that has a Wikidata id.
      const answer = q.answers.map((a) => g.entities.get(a)!).find((e) => qidOf(e));
      if (!answer) continue;
      tried++;
      const r = await ask(checkPattern(g, q)!, qidOf(answer)!);
      if (r.ok) hit++;
      else if (r.err) lastErr = r.err;
      if (hit >= 3 || tried >= 6) break;
    }
    const status = tried === 0 ? 'no sample with ids' : hit > 0 ? 'ok' : lastErr ? `ERROR ${lastErr}` : 'never matched a known-correct answer';
    console.log(`${k.padEnd(26)} ${String(hit).padStart(2)}/${tried}  ${status}`);
    if (tried && !hit) bad.push(`${k}: ${status}`);
  }
  console.log(bad.length ? `\n${bad.length} patterns need attention:\n  ${bad.join('\n  ')}` : '\nall patterns found known-correct answers');
}

main();
