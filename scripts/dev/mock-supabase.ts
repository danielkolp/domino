/**
 * A stand-in for the Supabase REST API, for trying the report button and the
 * boards locally without touching the real project. Keeps everything in memory
 * and logs every request.
 *
 *   npx tsx scripts/dev/mock-supabase.ts [--report=ok|duplicate|rate_limited|invalid|missing|error] [--classic=ok|missing] [--delay=ms]
 *
 * Then, in another shell (shell variables win over .env.local):
 *   VITE_SUPABASE_URL=http://127.0.0.1:54399 VITE_SUPABASE_ANON_KEY=sb_publishable_mock VITE_CLASSIC_BOARDS=1 npm run dev
 *
 * Change behaviour while it runs:
 *   curl "http://127.0.0.1:54399/__mock?report=rate_limited"   next reports say rate_limited
 *   curl "http://127.0.0.1:54399/__mock?report=missing"        report_answer is missing (404 PGRST202)
 *   curl "http://127.0.0.1:54399/__mock?classic=missing"       classic_scores/classic_best are missing (404 PGRST205)
 *   curl "http://127.0.0.1:54399/__mock?delay=3000"            every answer waits 3 s
 *   curl "http://127.0.0.1:54399/__mock"                       show the state and stored data
 *
 * The review CLI works against it too:
 *   SUPABASE_URL=http://127.0.0.1:54399 SUPABASE_SERVICE_ROLE_KEY=sb_secret_mock npx tsx scripts/review/reports.ts list
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { key } from '../../src/engine/normalize';

const PORT = 54399;
const HOST = '127.0.0.1';

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const state = {
  report: arg('report') ?? 'ok',
  classic: arg('classic') ?? 'ok',
  delay: Number(arg('delay') ?? 0),
};

interface Group { id: number; clue_id: string; norm_guess: string; sample_guess: string; modes: string[]; builds: string[]; reports: number; first_seen: string; last_seen: string; status: string; resolution: string | null; reporters: Set<string> }
interface Score { id: number; created_at: string; board: string; name: string; score: number; chain?: number; points: number; avg_ms: number; answers: string[]; build?: string }

const groups: Group[] = [];
const missing: unknown[] = [];
const legacy: Score[] = [];
const classic: Score[] = [];
let nextId = 1;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'apikey, authorization, content-type, prefer, x-client-info',
  'Access-Control-Expose-Headers': 'content-range',
};

function send(res: ServerResponse, status: number, body?: unknown, extra: Record<string, string> = {}) {
  res.writeHead(status, { ...CORS, ...(body !== undefined && { 'Content-Type': 'application/json' }), ...extra });
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const text = Buffer.concat(chunks).toString('utf8');
  try { return text ? JSON.parse(text) : null; } catch { return null; }
}

/** One row per name, best first: the *_best views. */
function best(rows: Score[], board: string, isClassic: boolean): Score[] {
  const order = (a: Score, b: Score) => isClassic
    ? b.score - a.score || (b.chain ?? 0) - (a.chain ?? 0) || a.avg_ms - b.avg_ms || a.created_at.localeCompare(b.created_at)
    : b.score - a.score || b.points - a.points || a.avg_ms - b.avg_ms || a.created_at.localeCompare(b.created_at);
  const byName = new Map<string, Score>();
  for (const r of rows.filter((r) => r.board === board).sort(order)) if (!byName.has(r.name.toLowerCase())) byName.set(r.name.toLowerCase(), r);
  return [...byName.values()].sort(order);
}

/** Rows strictly ahead of the run described by an `or=(score.gt.N,...)` filter. */
function ahead(rows: Score[], or: string, isClassic: boolean): Score[] {
  const n = (re: RegExp) => Number(re.exec(or)?.[1] ?? 0);
  const score = n(/score\.gt\.(-?[\d.]+)/);
  const second = isClassic ? n(/chain\.gt\.(\d+)/) : n(/points\.gt\.(\d+)/);
  const ms = n(/avg_ms\.lt\.(\d+)/);
  const tie = (r: Score) => (isClassic ? r.chain ?? 0 : r.points);
  return rows.filter((r) => r.score > score || (r.score === score && (tie(r) > second || (tie(r) === second && r.avg_ms < ms))));
}

function handleBoard(req: IncomingMessage, res: ServerResponse, url: URL, table: Score[], isClassic: boolean, body: unknown) {
  if (isClassic && state.classic === 'missing') {
    return send(res, 404, { code: 'PGRST205', message: `Could not find the table 'public.${url.pathname.split('/').pop()}' in the schema cache` });
  }
  if (req.method === 'POST') {
    const row = body as Score | null;
    const valid = row && typeof row.name === 'string' && row.name.trim() && Array.isArray(row.answers) && row.answers.length && Number.isFinite(row.score)
      && (isClassic ? /^classic:[a-z_]{2,20}:[a-z]{2,20}:(single|several)$/.test(row.board) && row.score <= (row.chain ?? 0) * 300 && Number.isInteger(row.score)
        : /^(daily:\d{4}-\d{2}-\d{2}|free:[a-z_]{2,20}:[a-z]{2,20}:(single|several|crazy))$/.test(row.board));
    if (!valid) return send(res, 400, { code: '23514', message: 'new row violates check constraint' });
    table.push({ ...row, id: nextId++, created_at: new Date().toISOString() });
    return send(res, 201);
  }
  const board = url.searchParams.get('board')?.replace(/^eq\./, '') ?? '';
  let rows = best(table, board, isClassic);
  const or = url.searchParams.get('or');
  if (or) rows = ahead(rows, or, isClassic);
  if (req.method === 'HEAD') return send(res, 200, undefined, { 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` });
  const limit = Number(url.searchParams.get('limit') ?? 10);
  return send(res, 200, rows.slice(0, limit).map(({ answers: _a, board: _b, build: _c, ...r }) => r));
}

function reportAnswer(res: ServerResponse, body: unknown) {
  if (state.report === 'missing') return send(res, 404, { code: 'PGRST202', message: 'Could not find the function public.report_answer in the schema cache' });
  if (state.report === 'error') return send(res, 500, { message: 'mock error' });
  if (state.report !== 'ok') return send(res, 200, state.report);
  const b = (body ?? {}) as Record<string, string>;
  const guess = String(b.p_guess ?? '').trim();
  const norm = key(guess);
  if (!b.p_clue || !norm || guess.length > 120 || !['classic', 'daily', 'crazy'].includes(b.p_mode) || !/^[0-9a-f]{64}$/.test(b.p_reporter ?? '')) return send(res, 200, 'invalid');
  const now = new Date().toISOString();
  let g = groups.find((x) => x.clue_id === b.p_clue && x.norm_guess === norm);
  if (!g) groups.push((g = { id: nextId++, clue_id: b.p_clue, norm_guess: norm, sample_guess: guess, modes: [], builds: [], reports: 0, first_seen: now, last_seen: now, status: 'new', resolution: null, reporters: new Set() }));
  if (g.reporters.has(b.p_reporter)) return send(res, 200, 'duplicate');
  g.reporters.add(b.p_reporter);
  g.reports++;
  g.last_seen = now;
  if (!g.modes.includes(b.p_mode)) g.modes.push(b.p_mode);
  if (b.p_build && !g.builds.includes(b.p_build)) g.builds.push(b.p_build);
  return send(res, 200, 'ok');
}

const publicGroup = ({ reporters: _r, ...g }: Group) => g;

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);
  const body = req.method === 'POST' || req.method === 'PATCH' ? await readBody(req) : undefined;
  console.log(`${new Date().toISOString().slice(11, 19)} ${req.method} ${decodeURIComponent(url.pathname + url.search)}${body ? ` ${JSON.stringify(body)}` : ''}`);
  if (req.method === 'OPTIONS') return send(res, 204);
  if (state.delay) await new Promise((r) => setTimeout(r, state.delay));
  const path = url.pathname;

  if (path === '/__mock') {
    for (const k of ['report', 'classic'] as const) {
      const v = url.searchParams.get(k);
      if (v) state[k] = v;
    }
    if (url.searchParams.has('delay')) state.delay = Number(url.searchParams.get('delay')) || 0;
    return send(res, 200, { state, reports: groups.map(publicGroup), missing_answers: missing, leaderboard: legacy, classic_scores: classic });
  }
  if (path === '/rest/v1/rpc/report_answer' && req.method === 'POST') return reportAnswer(res, body);
  if (path === '/rest/v1/missing_answers' && req.method === 'POST') {
    missing.push(body);
    return send(res, 201);
  }
  if (path === '/rest/v1/leaderboard' || path === '/rest/v1/leaderboard_best') return handleBoard(req, res, url, legacy, false, body);
  if (path === '/rest/v1/classic_scores' || path === '/rest/v1/classic_best') return handleBoard(req, res, url, classic, true, body);
  if (path === '/rest/v1/answer_reports') {
    const id = Number(url.searchParams.get('id')?.replace(/^eq\./, '') ?? NaN);
    if (req.method === 'PATCH') {
      const g = groups.find((x) => x.id === id);
      if (g) Object.assign(g, body as object);
      return send(res, 204);
    }
    const status = url.searchParams.get('status')?.replace(/^eq\./, '');
    const rows = groups.filter((g) => (Number.isNaN(id) || g.id === id) && (!status || g.status === status)).sort((a, b) => b.reports - a.reports);
    return send(res, 200, rows.slice(0, Number(url.searchParams.get('limit') ?? 50)).map(publicGroup));
  }
  return send(res, 404, { code: 'PGRST125', message: `mock: nothing at ${path}` });
});

server.listen(PORT, HOST, () => {
  console.log(`Mock Supabase on http://${HOST}:${PORT}  (report=${state.report}, classic=${state.classic}, delay=${state.delay}ms)`);
  console.log(`Use: VITE_SUPABASE_URL=http://${HOST}:${PORT} VITE_SUPABASE_ANON_KEY=sb_publishable_mock VITE_CLASSIC_BOARDS=1 npm run dev`);
});
