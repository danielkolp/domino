/**
 * The testable parts of the report review CLI (scripts/review/reports.ts):
 * reading reports from Supabase or a dashboard CSV export, and adding an
 * approval to src/knowledge/approved-answers.json. Nothing here approves on its own.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Graph } from '../../src/graph/graph';
import { judge, type Verdict } from '../../src/engine/matcher';
import { key, words } from '../../src/engine/normalize';
import { questionsFor, type Question } from '../../src/engine/questions';
import { NEW_ANSWER_FAME, NEW_ANSWER_PREFIX, approvedId, approvedMatch, checkApproved, compileApproved, type ApprovedAnswer } from '../../src/knowledge/approved';

export const APPROVED_FILE = 'src/knowledge/approved-answers.json';

export interface ReportRow {
  id: number;
  clue_id: string;
  norm_guess: string;
  sample_guess: string;
  modes: string[];
  builds: string[];
  reports: number;
  first_seen: string;
  last_seen: string;
  status: string;
  resolution: string | null;
}

/* ---------- credentials ---------- */

export interface Service {
  url: string;
  key: string;
}

/**
 * The service key, from the shell only. Refuses a key that is also in a VITE_
 * variable (it would ship to every browser) or that is a public key.
 */
export function serviceFromEnv(env: Record<string, string | undefined>): Service | { error: string } {
  const url = env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return { error: 'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in this shell (not in a .env file), or use `import <csv>`.' };
  const leaked = Object.entries(env).filter(([name, value]) => name.startsWith('VITE_') && value?.trim() === key).map(([name]) => name);
  if (leaked.length) return { error: `Refusing: ${leaked.join(', ')} holds the service key. VITE_ variables are built into the public site; remove it and rotate the key.` };
  if (key.startsWith('sb_publishable_')) return { error: 'That is the public (publishable) key; reviewing needs the service role or secret key.' };
  if (!/^https:\/\/|^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) return { error: `SUPABASE_URL doesn't look like a project URL: ${url}` };
  return { url, key };
}

function headers(s: Service, extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { apikey: s.key, ...extra };
  if (s.key.startsWith('eyJ')) h.Authorization = `Bearer ${s.key}`;
  return h;
}

/* ---------- reading reports ---------- */

export async function fetchReports(s: Service, opts: { status?: string; limit?: number; id?: number } = {}, f: typeof fetch = fetch): Promise<ReportRow[]> {
  const q = new URLSearchParams({ select: '*', order: 'reports.desc,last_seen.desc', limit: String(opts.limit ?? 50) });
  if (opts.id !== undefined) q.set('id', `eq.${opts.id}`);
  else if (opts.status && opts.status !== 'all') q.set('status', `eq.${opts.status}`);
  const res = await f(`${s.url}/rest/v1/answer_reports?${q}`, { headers: headers(s), signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Supabase answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as ReportRow[];
}

export async function markReport(s: Service, id: number, status: 'approved' | 'rejected' | 'duplicate', resolution: string, f: typeof fetch = fetch): Promise<void> {
  const res = await f(`${s.url}/rest/v1/answer_reports?id=eq.${id}`, {
    method: 'PATCH',
    headers: headers(s, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify({ status, resolution: resolution.slice(0, 500) }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Supabase answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

/** RFC 4180 CSV, as the Supabase dashboard exports it. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim()));
  if (!head) return [];
  const names = head.map((h) => h.replace(/^﻿/, '').trim());
  return body.map((r) => Object.fromEntries(names.map((n, i) => [n, r[i] ?? ''])));
}

/** Postgres array text ("{classic,daily}") or JSON ("[\"classic\"]") to a list. */
function pgArray(v: string): string[] {
  const t = v.trim();
  if (!t) return [];
  if (t.startsWith('[')) {
    try { return (JSON.parse(t) as unknown[]).map(String); } catch { /* fall through */ }
  }
  return t.replace(/^\{|\}$/g, '').split(',').map((x) => x.replace(/^"|"$/g, '').trim()).filter(Boolean);
}

export function reportsFromCsv(text: string): ReportRow[] {
  return parseCsv(text)
    .filter((r) => r.clue_id && r.sample_guess)
    .map((r) => ({
      id: Number(r.id) || 0,
      clue_id: r.clue_id,
      norm_guess: r.norm_guess || key(r.sample_guess),
      sample_guess: r.sample_guess,
      modes: pgArray(r.modes ?? ''),
      builds: pgArray(r.builds ?? ''),
      reports: Number(r.reports) || 0,
      first_seen: r.first_seen ?? '',
      last_seen: r.last_seen ?? '',
      status: r.status || 'new',
      resolution: r.resolution || null,
    }))
    .sort((a, b) => b.reports - a.reports || b.last_seen.localeCompare(a.last_seen));
}

/* ---------- showing reports ---------- */

/** The clue with this id, rebuilt from the archive (ids are stable across builds unless the data changed). */
export function clueById(g: Graph, clueId: string): Question | undefined {
  return questionsFor(g, clueId.split('|')[0]).find((q) => q.id === clueId);
}

export function describeVerdict(g: Graph, v: Verdict): string {
  if (v.kind === 'accept') return `accepted now (${v.how}) as ${g.entities.get(v.id)?.name ?? v.id} [${v.id}]`;
  if (v.kind === 'wrong') return `WRONG: taken for ${g.entities.get(v.id)?.name ?? v.id} [${v.id}]`;
  if (v.kind === 'duplicate') return `duplicate of ${v.id}`;
  return v.kind;
}

export function reportLines(g: Graph, rows: readonly ReportRow[]): string[] {
  return rows.map((r) => {
    const clue = clueById(g, r.clue_id);
    const text = clue ? clue.text.replace(/\*/g, '') : '(clue not in this build)';
    const now = clue ? describeVerdict(g, judge(g, clue, r.sample_guess, new Set())) : '-';
    return [
      `#${r.id}  ${String(r.reports).padStart(3)}x  ${r.status.padEnd(8)}  ${r.clue_id}`,
      `      ${text}`,
      `      "${r.sample_guess}"  ->  ${now}`,
      `      modes ${r.modes.join(',') || '-'}  builds ${r.builds.join(',') || '-'}  last ${r.last_seen || '-'}${r.resolution ? `  (${r.resolution})` : ''}`,
    ].join('\n');
  });
}

/* ---------- approving ---------- */

export interface Approval {
  clueId: string;
  guess: string;
  /** An archive entity, or a new answer defined by an earlier approval. */
  answer?: string;
  /** A new answer's name. */
  newName?: string;
  alias?: string;
  fame?: number;
  note?: string;
  date: string;
}

export const slug = (name: string) => words(name).join('_').replace(/[^a-z0-9_]+/g, '').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'answer';

/**
 * The list with one approval added. Checks the clue exists, the entity exists,
 * and the result is well formed. A new answer whose name matches an earlier
 * new answer is reused, so its spellings count as one answer.
 */
export function addApproval(g: Graph, list: readonly ApprovedAnswer[], a: Approval): { list: ApprovedAnswer[]; entry: ApprovedAnswer } {
  const clue = clueById(g, a.clueId);
  if (!clue) throw new Error(`No clue ${a.clueId} in this build.`);
  if (!key(a.guess)) throw new Error('Empty guess.');
  if (!!a.answer === !!a.newName) throw new Error('Give exactly one of --answer <entityId> or --new "Name".');
  const base = { clueId: a.clueId, guess: a.guess.trim(), approvedAt: a.date, ...(a.alias && { alias: a.alias.trim() }), ...(a.note && { note: a.note }) };
  let entry: ApprovedAnswer;
  if (a.answer) {
    const defined = list.some((e) => e.newAnswer?.id === a.answer);
    if (!defined && !g.entities.has(a.answer)) throw new Error(`No entity ${a.answer}.`);
    entry = { ...base, answer: a.answer };
  } else {
    const name = a.newName!.trim();
    const same = list.find((e) => e.newAnswer && key(e.newAnswer.name) === key(name));
    if (same) entry = { ...base, answer: same.newAnswer!.id };
    else {
      let id = `${NEW_ANSWER_PREFIX}${slug(name)}`;
      for (let n = 2; g.entities.has(id) || list.some((e) => e.newAnswer?.id === id); n++) id = `${NEW_ANSWER_PREFIX}${slug(name)}_${n}`;
      entry = { ...base, newAnswer: { id, name, ...(a.fame !== undefined && a.fame !== NEW_ANSWER_FAME && { fame: a.fame }) } };
    }
  }
  if (list.some((e) => e.clueId === entry.clueId && key(e.guess) === key(entry.guess) && approvedId(e) === approvedId(entry))) {
    throw new Error(`"${entry.guess}" is already approved for ${entry.clueId}.`);
  }
  const next = [...list, entry];
  const fresh = new Set(next.filter((e) => e.newAnswer).map((e) => e.newAnswer!.id));
  // New answers already in the file are in this graph too: they aren't archive entities.
  const problems = checkApproved(next, (id) => g.entities.has(id) && !fresh.has(id));
  if (problems.length) throw new Error(problems.join('\n'));
  // The new entry must make the guess count for that clue.
  const compiled = compileApproved(next, (id) => g.entities.get(id)?.name);
  if (approvedMatch(compiled, entry.clueId, entry.guess) !== approvedId(entry)) {
    throw new Error(`"${entry.guess}" is already approved for this clue as another answer.`);
  }
  return { list: next, entry };
}

/** One entry per line: short diffs, easy to review. */
export function formatApproved(list: readonly ApprovedAnswer[]): string {
  return list.length ? `[\n${list.map((e) => `  ${JSON.stringify(e)}`).join(',\n')}\n]\n` : '[]\n';
}

export function readApproved(file: string): ApprovedAnswer[] {
  return JSON.parse(readFileSync(file, 'utf8')) as ApprovedAnswer[];
}

export function writeApproved(file: string, list: readonly ApprovedAnswer[]) {
  writeFileSync(file, formatApproved(list));
}

/* ---------- arguments ---------- */

export function parseArgs(argv: readonly string[]): { positional: string[]; flags: Record<string, string> } {
  const positional: string[] = [];
  const flags: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [name, inline] = a.slice(2).split(/=(.*)/s);
      if (inline !== undefined) flags[name] = inline;
      else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) flags[name] = argv[++i];
      else flags[name] = 'true';
    } else positional.push(a);
  }
  return { positional, flags };
}
