import { BUILD } from '../build';
import { averageMs, type Run } from './game';
import { rarityTotal } from './rarity';
import type { ReportConfig } from './report';
import { isClassic, scoreOf } from './score';

/**
 * Leaderboard: a player adds a finished run under a name. Runs only compete on
 * a board with the same rules: one day's Daily, or free play with the same
 * topic, difficulty and answer mode. Stored in Supabase (supabase/migrations),
 * where the public key can add runs and read the boards, nothing else.
 */
export interface Entry {
  board: string;
  name: string;
  score: number;
  points: number;
  avg_ms: number;
  answers: string[];
}

export interface Row {
  id: number;
  name: string;
  score: number;
  points: number;
  avg_ms: number;
  created_at: string;
}

export const MAX_NAME = 20;

/** The board a run competes on. */
export function boardFor(run: Pick<Run, 'mode' | 'dateKey' | 'topic' | 'difficulty' | 'multi' | 'crowd'>): string {
  if (run.mode === 'daily' && run.dateKey) return `daily:${run.dateKey}`;
  return `free:${run.topic ?? 'mixed'}:${run.difficulty ?? 'classic'}:${run.crowd ? 'crazy' : run.multi ? 'several' : 'single'}`;
}

export const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();

/**
 * The entry for `run` under `name`; null when there is nothing to add (no answers, no name).
 * Classic and challenge runs never go on these boards: their rules differ (see classicEntryFor).
 */
export function entryFor(run: Run, name: string, answerName: (id: string) => string): Entry | null {
  const n = cleanName(name);
  if (!n || !run.chain.length || isClassic(run) || run.challenge) return null;
  return {
    board: boardFor(run),
    name: n,
    score: run.chain.length,
    points: rarityTotal(run.chain),
    avg_ms: Math.round(averageMs(run)),
    answers: run.chain.map((l) => answerName(l.answer).slice(0, 200)),
  };
}

function headers(config: ReportConfig, extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { apikey: config.key, ...extra };
  // A legacy anon key is a JWT and goes in Authorization too; a publishable key must not.
  if (config.key.startsWith('eyJ')) h.Authorization = `Bearer ${config.key}`;
  return h;
}

const request = { credentials: 'omit', referrerPolicy: 'no-referrer' } as const;

/** Add the run. Resolves true once Supabase has stored it. */
export async function submitEntry(entry: Entry, config: ReportConfig, f: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await f(`${config.url}/rest/v1/leaderboard`, {
      ...request,
      method: 'POST',
      headers: headers(config, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify(entry),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Ranking order: longest chain, then most rarity points, then fastest. */
const ORDER = 'score.desc,points.desc,avg_ms.asc,created_at.asc';

/** The board's top runs, one per name; null if it couldn't be read. */
export async function topOf(board: string, config: ReportConfig, limit = 10, f: typeof fetch = fetch): Promise<Row[] | null> {
  const q = new URLSearchParams({ select: 'id,name,score,points,avg_ms,created_at', board: `eq.${board}`, order: ORDER, limit: String(limit) });
  try {
    const res = await f(`${config.url}/rest/v1/leaderboard_best?${q}`, { ...request, headers: headers(config), signal: AbortSignal.timeout(8000) });
    return res.ok ? ((await res.json()) as Row[]) : null;
  } catch {
    return null;
  }
}

async function count(config: ReportConfig, params: Record<string, string>, f: typeof fetch): Promise<number | null> {
  const q = new URLSearchParams({ select: 'id', ...params });
  const res = await f(`${config.url}/rest/v1/leaderboard_best?${q}`, {
    ...request,
    method: 'HEAD',
    headers: headers(config, { Prefer: 'count=exact' }),
    signal: AbortSignal.timeout(8000),
  });
  const total = /\/(\d+)$/.exec(res.headers.get('content-range') ?? '')?.[1];
  return res.ok && total !== undefined ? Number(total) : null;
}

/** Where a run of this score would place on the board, and how many players are on it. */
export async function placeOf(
  entry: Pick<Entry, 'board' | 'score' | 'points' | 'avg_ms'>, config: ReportConfig, f: typeof fetch = fetch,
): Promise<{ rank: number; of: number } | null> {
  const { board, score, points, avg_ms } = entry;
  try {
    const [better, of] = await Promise.all([
      count(config, {
        board: `eq.${board}`,
        or: `(score.gt.${score},and(score.eq.${score},points.gt.${points}),and(score.eq.${score},points.eq.${points},avg_ms.lt.${avg_ms}))`,
      }, f),
      count(config, { board: `eq.${board}` }, f),
    ]);
    return better === null || of === null ? null : { rank: better + 1, of };
  } catch {
    return null;
  }
}

/** "Daily № 012" / "Medium · All topics" style label for a board. */
export function boardParts(board: string): { daily?: string; topic?: string; difficulty?: string; answers?: string; classic?: true } {
  const [kind, a, b, c] = board.split(':');
  if (kind === 'daily') return { daily: a };
  return kind === 'classic' ? { topic: a, difficulty: b.replace(/lives$/, ''), answers: c, classic: true } : { topic: a, difficulty: b, answers: c };
}

/* ---------- Classic boards (supabase/migrations/…_classic_scores.sql) ---------- */

/**
 * Classic runs (routes, Ricochet, multipliers) rank by Score on their own
 * boards, apart from the chain-length boards above. Off until the migration is
 * applied and VITE_CLASSIC_BOARDS is set; until then a Classic run can't be
 * added anywhere, and the old boards stay readable.
 */
export interface ClassicEntry {
  board: string;
  name: string;
  /** Rarity points times each answer's multiplier (engine/score.ts). */
  score: number;
  /** Answers in the chain. */
  chain: number;
  /** Rarity points before multipliers. */
  points: number;
  avg_ms: number;
  answers: string[];
  build: string;
}

export interface ClassicRow {
  id: number;
  name: string;
  score: number;
  chain: number;
  points: number;
  avg_ms: number;
  created_at: string;
}

/** Is the Classic board feature switched on for this build? */
export function classicBoardsEnabled(env: Record<string, string | undefined> = import.meta.env ?? {}): boolean {
  return /^(1|true|on|yes)$/i.test(env.VITE_CLASSIC_BOARDS?.trim() ?? '');
}

/** The Classic board a run competes on: same topic, difficulty and answer style. */
export function classicBoardFor(run: Pick<Run, 'topic' | 'difficulty' | 'multi'>): string {
  // "lives" keeps runs played with lives and perks apart from the one-mistake rows already in the table.
  return `classic:${run.topic ?? 'mixed'}:${run.difficulty ?? 'classic'}lives:${run.multi ? 'several' : 'single'}`;
}

/**
 * Where `run` may be added: the old boards (Daily, Crazy and pre-Classic free play),
 * a Classic board, or nowhere (challenge runs; Classic runs while the boards are off).
 */
export type BoardTarget = { kind: 'legacy'; board: string } | { kind: 'classic'; board: string } | null;

export function boardTarget(run: Run, enabled = classicBoardsEnabled()): BoardTarget {
  if (run.challenge) return null;
  if (isClassic(run)) return enabled ? { kind: 'classic', board: classicBoardFor(run) } : null;
  return { kind: 'legacy', board: boardFor(run) };
}

/** The Classic entry for `run` under `name`; null for anything else, or with no answers or name. */
export function classicEntryFor(run: Run, name: string, answerName: (id: string) => string): ClassicEntry | null {
  const n = cleanName(name);
  if (!n || !run.chain.length || !isClassic(run) || run.challenge) return null;
  return {
    board: classicBoardFor(run),
    name: n,
    score: Math.round(scoreOf(run.chain)),
    chain: run.chain.length,
    points: rarityTotal(run.chain),
    avg_ms: Math.round(averageMs(run)),
    answers: run.chain.map((l) => answerName(l.answer).slice(0, 200)),
    build: BUILD.slice(0, 40),
  };
}

/** Add the Classic run. Resolves true once Supabase has stored it. */
export async function submitClassic(entry: ClassicEntry, config: ReportConfig, f: typeof fetch = fetch): Promise<boolean> {
  if (!/^classic:/.test(entry.board)) return false;
  try {
    const res = await f(`${config.url}/rest/v1/classic_scores`, {
      ...request,
      method: 'POST',
      headers: headers(config, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify(entry),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Classic ranking: highest Score, then longest chain, then fastest. */
const CLASSIC_ORDER = 'score.desc,chain.desc,avg_ms.asc,created_at.asc';

/** A Classic board's top runs, one per name; null if it couldn't be read. */
export async function topClassic(board: string, config: ReportConfig, limit = 10, f: typeof fetch = fetch): Promise<ClassicRow[] | null> {
  const q = new URLSearchParams({ select: 'id,name,score,chain,points,avg_ms,created_at', board: `eq.${board}`, order: CLASSIC_ORDER, limit: String(limit) });
  try {
    const res = await f(`${config.url}/rest/v1/classic_best?${q}`, { ...request, headers: headers(config), signal: AbortSignal.timeout(8000) });
    return res.ok ? ((await res.json()) as ClassicRow[]) : null;
  } catch {
    return null;
  }
}

async function countClassic(config: ReportConfig, params: Record<string, string>, f: typeof fetch): Promise<number | null> {
  const q = new URLSearchParams({ select: 'id', ...params });
  const res = await f(`${config.url}/rest/v1/classic_best?${q}`, {
    ...request,
    method: 'HEAD',
    headers: headers(config, { Prefer: 'count=exact' }),
    signal: AbortSignal.timeout(8000),
  });
  const total = /\/(\d+)$/.exec(res.headers.get('content-range') ?? '')?.[1];
  return res.ok && total !== undefined ? Number(total) : null;
}

/** Where a Classic run would place on its board, and how many players are on it. */
export async function placeClassic(
  entry: Pick<ClassicEntry, 'board' | 'score' | 'chain' | 'avg_ms'>, config: ReportConfig, f: typeof fetch = fetch,
): Promise<{ rank: number; of: number } | null> {
  const { board, score, chain, avg_ms } = entry;
  try {
    const [better, of] = await Promise.all([
      countClassic(config, {
        board: `eq.${board}`,
        or: `(score.gt.${score},and(score.eq.${score},chain.gt.${chain}),and(score.eq.${score},chain.eq.${chain},avg_ms.lt.${avg_ms}))`,
      }, f),
      countClassic(config, { board: `eq.${board}` }, f),
    ]);
    return better === null || of === null ? null : { rank: better + 1, of };
  } catch {
    return null;
  }
}

/**
 * Are the Classic boards there? False when the flag is off, or the migration
 * hasn't been applied (PostgREST answers 404 for a missing table) or the
 * backend can't be reached; the UI then offers no way to add a Classic run.
 */
export async function classicAvailable(config: ReportConfig, f: typeof fetch = fetch, enabled = classicBoardsEnabled()): Promise<boolean> {
  if (!enabled) return false;
  try {
    const res = await f(`${config.url}/rest/v1/classic_best?select=id&limit=1`, { ...request, headers: headers(config), signal: AbortSignal.timeout(8000) });
    return res.ok;
  } catch {
    return false;
  }
}

const NAME_KEY = 'domino.name';
const SENT_KEY = 'domino.leaderboard';

export function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* private mode: it just won't be remembered */
  }
}

/** A run is added once: the same run reopened (a finished Daily) shows that it's on the board. */
const runKey = (run: Run) => `${isClassic(run) ? classicBoardFor(run) : boardFor(run)}|${run.seed}|${run.chain.length}`;

export function sentAs(run: Run): string | null {
  try {
    const sent = JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}') as Record<string, string>;
    return sent[runKey(run)] ?? null;
  } catch {
    return null;
  }
}

export function markSent(run: Run, name: string) {
  try {
    const sent = JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}') as Record<string, string>;
    const keys = Object.keys(sent);
    // Keep the last 200 runs.
    for (const k of keys.slice(0, Math.max(0, keys.length - 199))) delete sent[k];
    sent[runKey(run)] = name;
    localStorage.setItem(SENT_KEY, JSON.stringify(sent));
  } catch {
    /* private mode */
  }
}
