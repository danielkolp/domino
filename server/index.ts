/**
 * DOMINO question server — dependency-free Node HTTP.
 *
 *   npm run server          → http://localhost:8787
 *
 * The browser game does NOT need this: it runs the same engine locally with
 * zero latency. The server exists to show the production shape:
 *
 *  - The engine is pure and stateless, so the client sends the Run it holds
 *    and gets the next Run back. Nothing is stored server-side.
 *  - Facts and answer sets ALWAYS come from the knowledge graph.
 *  - An LLM may optionally *rephrase* a question's wording (`phrase()`),
 *    behind this proxy so the API key never reaches a browser. It is off by
 *    default and is never consulted about correctness.
 *
 * Endpoints
 *   GET  /api/health
 *   POST /api/start   { mode?, seed?, dateKey?, difficulty?, topic? }
 *   POST /api/submit  { run: Run, input: string, ms: number }
 *   POST /api/timeout { run: Run, typed?: string }
 *   POST /api/next    { run: Run }                      Classic: next clue or Safe/Risky fork
 *   POST /api/route   { run: Run, choice: 'safe'|'risky' }
 *   POST /api/ricochet { run: Run }
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { isDifficulty } from '../src/config/difficulty';
import { isTopic } from '../src/config/topics';
import { dailySeed, todayKey } from '../src/engine/daily';
import { chooseRoute, prepareNext, ricochet, startRun, submit, timeout, type Run } from '../src/engine/game';
import { questionsFor } from '../src/engine/questions';
import { randomSeed } from '../src/engine/rng';
import { getGraph } from '../src/graph/index';

const PORT = Number(process.env.PORT ?? 8787);
const g = getGraph();

/* ------------------------------------------------------------------ */
/* Optional LLM phrasing hook — disabled unless DOMINO_LLM_PHRASING=1   */
/* ------------------------------------------------------------------ */

const PHRASING_ENABLED = process.env.DOMINO_LLM_PHRASING === '1' && !!process.env.ANTHROPIC_API_KEY;
const phraseCache = new Map<string, string>();

/**
 * Rewrites the *wording* of a generated question. The subject, relation and
 * answer set are fixed by the graph; the model only sees the sentence and is
 * asked to keep its meaning exactly. Any failure falls back to the original.
 */
async function phrase(questionId: string, text: string): Promise<string> {
  if (!PHRASING_ENABLED) return text;
  const hit = phraseCache.get(questionId);
  if (hit) return hit;
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.DOMINO_LLM_MODEL ?? 'claude-haiku-5-5',
        max_tokens: 120,
        system:
          'Rewrite trivia questions to read naturally and tersely. Keep the exact meaning, subject and scope; ' +
          'never add facts, hints or answers. Keep *asterisk* title markers. Reply with the question only.',
        messages: [{ role: 'user', content: text }],
      }),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return text;
    const json = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
    const out = json.content?.find((c) => c.type === 'text')?.text?.trim();
    if (!out || out.length > text.length * 2.5) return text;
    phraseCache.set(questionId, out);
    return out;
  } catch {
    return text;
  }
}

async function withPhrasing(run: Run): Promise<Run> {
  if (!PHRASING_ENABLED || !run.active) return run;
  const q = run.active.picked.question;
  const text = await phrase(q.id, q.text);
  if (text === q.text) return run;
  return { ...run, active: { ...run.active, picked: { ...run.active.picked, question: { ...q, text } } } };
}

/* ------------------------------------------------------------------ */

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
  });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 512 * 1024) throw new Error('payload too large');
    chunks.push(c as Buffer);
  }
  return chunks.length ? (JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>) : {};
}

/**
 * Never trust the answer set a client sends back. Rebuild the active question
 * from the graph by id (and the original, unphrased text) before judging.
 */
function canonical(run: Run): Run | null {
  if (!run.active) return run;
  const q = run.active.picked.question;
  const real = questionsFor(g, run.active.subject, run.topic).find((x) => x.id === q.id);
  if (!real || !run.usedQuestions.includes(real.id)) return null;
  return { ...run, active: { ...run.active, picked: { ...run.active.picked, question: real } } };
}

function isRun(x: unknown): x is Run {
  const r = x as Run;
  return !!r && typeof r.seed === 'string' && Array.isArray(r.chain) && Array.isArray(r.used) && Array.isArray(r.usedQuestions) &&
    (r.topic === undefined || isTopic(r.topic)) && (r.difficulty === undefined || isDifficulty(r.difficulty));
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') return send(res, 204, {});
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);

    if (req.method === 'GET' && url.pathname === '/api/health') {
      return send(res, 200, {
        ok: true,
        entities: g.entities.size,
        edges: g.edges.length,
        phrasing: PHRASING_ENABLED,
      });
    }

    if (req.method === 'POST' && url.pathname === '/api/start') {
      const body = await readJson(req);
      const mode = body.mode === 'daily' ? 'daily' : 'free';
      const dateKey = typeof body.dateKey === 'string' ? body.dateKey : todayKey();
      const seed = mode === 'daily' ? dailySeed(dateKey) : typeof body.seed === 'string' ? body.seed : randomSeed();
      if (body.difficulty !== undefined && !isDifficulty(body.difficulty)) return send(res, 400, { error: 'unknown difficulty' });
      if (body.topic !== undefined && !isTopic(body.topic)) return send(res, 400, { error: 'unknown topic' });
      const run = startRun(g, {
        mode, seed, dateKey: mode === 'daily' ? dateKey : undefined,
        difficulty: body.difficulty, topic: body.topic, multi: body.multi === true, crowd: body.crowd === true,
        roguelike: body.roguelike === true,
      });
      return send(res, 200, { run: await withPhrasing(run) });
    }

    if (req.method === 'POST' && url.pathname === '/api/submit') {
      const body = await readJson(req);
      if (!isRun(body.run) || typeof body.input !== 'string') return send(res, 400, { error: 'expected { run, input, ms }' });
      // Re-derive the active question from the graph rather than trusting client data:
      // phrasing never affects judgement.
      const run = canonical(body.run);
      if (!run) return send(res, 400, { error: 'unknown question' });
      const result = submit(g, run, body.input, Number(body.ms) || 0);
      return send(res, 200, { verdict: result.verdict, run: await withPhrasing(result.run) });
    }

    if (req.method === 'POST' && url.pathname === '/api/timeout') {
      const body = await readJson(req);
      if (!isRun(body.run)) return send(res, 400, { error: 'expected { run }' });
      const run = canonical(body.run);
      if (!run) return send(res, 400, { error: 'unknown question' });
      return send(res, 200, { run: timeout(g, run, typeof body.typed === 'string' ? body.typed : '') });
    }

    if (req.method === 'POST' && (url.pathname === '/api/next' || url.pathname === '/api/route')) {
      const body = await readJson(req);
      if (!isRun(body.run) || !body.run.classic) return send(res, 400, { error: 'expected { run } of a Classic run' });
      const choice = body.choice === 'risky' ? 'risky' : 'safe';
      if (url.pathname === '/api/route' && body.choice !== 'safe' && body.choice !== 'risky') return send(res, 400, { error: 'choice must be safe or risky' });
      // Never trust a fork or proof from the client: the fork is recomputed from the chain.
      const { fork, proof: _proof, offer: _offer, ...classic } = body.run.classic;
      if (body.run.active || body.run.over || (!classic.pending && !fork)) return send(res, 400, { error: 'nothing to prepare' });
      const prepared = prepareNext(g, { ...body.run, classic: { ...classic, pending: true } });
      const run = url.pathname === '/api/route' ? chooseRoute(g, prepared, choice) : prepared;
      return send(res, 200, { run: await withPhrasing(run) });
    }

    if (req.method === 'POST' && url.pathname === '/api/ricochet') {
      const body = await readJson(req);
      if (!isRun(body.run)) return send(res, 400, { error: 'expected { run }' });
      const run = canonical(body.run);
      if (!run) return send(res, 400, { error: 'unknown question' });
      const result = ricochet(g, run);
      return send(res, 200, { ok: result.ok, reason: result.reason, run: await withPhrasing(result.run) });
    }

    send(res, 404, { error: 'not found' });
  } catch (e) {
    send(res, 400, { error: (e as Error).message });
  }
});

server.listen(PORT, () => {
  console.log(`DOMINO server on http://localhost:${PORT}  (${g.entities.size} entities, phrasing ${PHRASING_ENABLED ? 'ON' : 'off'})`);
});
