import type { Run } from './game';
import { key } from './normalize';

/**
 * "Report a missing answer": the player says the game refused an answer that
 * should count. Reports go to a Supabase table (supabase/migrations) that the
 * public key can only add to. Without VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY the feature is hidden.
 */
export interface MissingAnswer {
  question_id: string;
  question: string;
  answer: string;
  matched: string | null;
  reason: 'wrong' | 'timeout' | 'gave_up';
  mode: 'free' | 'daily';
  difficulty: string | null;
  seed: string | null;
}

export interface ReportConfig {
  url: string;
  key: string;
}

export function reportConfig(env: Record<string, string | undefined> = import.meta.env ?? {}): ReportConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  return url && key ? { url, key } : null;
}

export const MAX_ANSWER = 120;

/** The report for the question that ended `run`, with the player's answer; null if there is nothing to report. */
export function missingAnswer(run: Run, answer: string, matchedName?: string): MissingAnswer | null {
  const over = run.over;
  const text = answer.trim().slice(0, MAX_ANSWER);
  if (!over?.question || over.reason === 'exhausted' || !text) return null;
  return {
    question_id: over.question.id.slice(0, 300),
    question: (over.prompt ?? over.question.text).replace(/\*/g, '').slice(0, 500),
    answer: text,
    matched: matchedName?.slice(0, 200) ?? null,
    reason: over.reason,
    mode: run.mode,
    difficulty: run.difficulty ?? null,
    seed: run.mode === 'daily' ? run.dateKey ?? null : run.seed.slice(0, 80),
  };
}

/** File the report. Resolves true once Supabase has stored it. */
export async function sendReport(report: MissingAnswer, config: ReportConfig, f: typeof fetch = fetch): Promise<boolean> {
  const headers: Record<string, string> = { apikey: config.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' };
  // A legacy anon key is a JWT and goes in Authorization too; a publishable key (sb_publishable_…) must not.
  if (config.key.startsWith('eyJ')) headers.Authorization = `Bearer ${config.key}`;
  try {
    const res = await f(`${config.url}/rest/v1/missing_answers`, {
      method: 'POST',
      headers,
      body: JSON.stringify(report),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/* ---------- "This should count": answers the game couldn't verify ---------- */

/**
 * A player says an unverified answer should count. Reports are grouped per clue
 * and normalised guess by `report_answer` (supabase/migrations/…_answer_reports.sql),
 * which is all the public key may call; the owner reviews them with
 * scripts/review/reports.ts. Nothing is accepted automatically.
 */
export type ReportMode = 'classic' | 'daily' | 'crazy';

export interface AnswerReport {
  clueId: string;
  guess: string;
  mode: ReportMode;
  build: string;
}

export type ReportResult = 'sent' | 'duplicate' | 'rate_limited' | 'unavailable' | 'failed';

export const MAX_CLUE_ID = 300;
export const MAX_BUILD = 40;

/** The mode a report is filed under: Daily, Crazy, or Classic (every other free play). */
export function reportMode(run: Pick<Run, 'mode' | 'crowd'>): ReportMode {
  if (run.mode === 'daily') return 'daily';
  return run.crowd ? 'crazy' : 'classic';
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** A fresh random install id (32 random bytes, hex). Stored on the device; never sent as is. */
export function newInstallId(): string {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

/** What the server sees instead of the install id: its SHA-256, as 64 hex digits. */
export async function reporterId(installId: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(installId))));
}

/** File the report. Never throws. */
export async function reportAnswer(
  report: AnswerReport, config: ReportConfig, installId: string, f: typeof fetch = fetch,
): Promise<ReportResult> {
  const guess = report.guess.trim().slice(0, MAX_ANSWER);
  if (!guess || !report.clueId || !installId) return 'failed';
  const headers: Record<string, string> = { apikey: config.key, 'Content-Type': 'application/json' };
  // A legacy anon key is a JWT and goes in Authorization too; a publishable key (sb_publishable_…) must not.
  if (config.key.startsWith('eyJ')) headers.Authorization = `Bearer ${config.key}`;
  try {
    const res = await f(`${config.url}/rest/v1/rpc/report_answer`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        p_clue: report.clueId.slice(0, MAX_CLUE_ID),
        p_guess: guess,
        p_mode: report.mode,
        p_build: report.build.slice(0, MAX_BUILD),
        p_reporter: await reporterId(installId),
      }),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(8000),
    });
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      // The function isn't there yet (migration not applied): hide the feature rather than fail.
      const code = body && typeof body === 'object' ? (body as { code?: unknown }).code : undefined;
      return res.status === 404 || code === 'PGRST202' ? 'unavailable' : 'failed';
    }
    return body === 'ok' ? 'sent' : body === 'duplicate' ? 'duplicate' : body === 'rate_limited' ? 'rate_limited' : 'failed';
  } catch {
    return 'failed';
  }
}

/**
 * The device's own limit, before anything is sent: one report per clue and
 * spelling, and at most REPORTS_PER_HOUR an hour. Best effort; the server
 * enforces its own limits.
 */
export interface ReportLogEntry {
  k: string;
  at: number;
}
export type ReportLog = readonly ReportLogEntry[];

export const REPORTS_PER_HOUR = 10;
const HOUR = 3_600_000;
/** Entries kept: enough to remember recent clues without growing forever. */
const LOG_SIZE = 300;

/** One clue and normalised guess: "Kool-Aid" and "kool aid" are one report. */
export const reportKey = (clueId: string, guess: string) => `${clueId}|${key(guess)}`;

export const alreadyReported = (log: ReportLog, k: string) => log.some((e) => e.k === k);

export function canReport(log: ReportLog, now: number, k: string): boolean {
  if (alreadyReported(log, k)) return false;
  return log.filter((e) => e.at > now - HOUR && e.at <= now).length < REPORTS_PER_HOUR;
}

/** The log with this report added (a new array; the oldest entries drop off). */
export function recordReport(log: ReportLog, now: number, k: string): ReportLogEntry[] {
  return [...log.filter((e) => e.k !== k), { k, at: now }].slice(-LOG_SIZE);
}
