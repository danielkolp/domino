import { BUILD } from '../build';
import { isDifficulty, type Difficulty } from '../config/difficulty';
import { isTopic } from '../config/topics';
import type { Domain } from '../graph/schema';
import { clueHash, type Route, type Run, type StartOptions } from './game';
import { key } from './normalize';
import { hash } from './rng';
import { linkScore, scoreOf } from './score';

/**
 * Challenge a friend. The first link carries only the rules and the opening clue,
 * named by its subject and a hash of its id (some ids spell out the answer). The
 * friend plays the same opening and sends back a result link with their chain.
 * Both travel in URL fragments ("#c=…", "#r=…") as base64url JSON. Results can be
 * forged: they are for display only.
 */

export interface ChallengePayload {
  v: 1;
  /** Seed. */
  s: string;
  d: Difficulty;
  t?: Domain;
  m: 'single' | 'several';
  /** Opening subject. */
  o: string;
  /** clueHash of the opening question id. */
  h: string;
  /** Answers the opening round asks for (several mode). */
  n?: number;
  /** Build that made the link (src/build.ts). */
  b: string;
}

/** One answer of a reply: label, points scored, route ('' when there was no choice). */
export type ReplyLink = [answer: string, scored: number, route: Route | ''];

export interface ReplyPayload extends ChallengePayload {
  /** Score. */
  sc: number;
  /** Chain length. */
  len: number;
  /** The chain, at most MAX_REPLY_LINKS answers. */
  a: ReplyLink[];
  name?: string;
}

export const MAX_REPLY_LINKS = 60;
const MAX_LABEL = 40;
const MAX_NAME = 20;
const MAX_TOKEN = 12_000;
const ROUTES = new Set(['', 'safe', 'risky', 'ricochet']);

function toBase64Url(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string | null {
  if (!token || token.length > MAX_TOKEN || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const binary = atob(token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (token.length % 4)) % 4));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

/** Accept "#c=TOKEN", "c=TOKEN" or the bare token. */
function tokenOf(input: string, prefix: 'c' | 'r'): string {
  const s = input.trim().replace(/^#/, '');
  return s.startsWith(`${prefix}=`) ? s.slice(2) : s;
}

function parse(input: string, prefix: 'c' | 'r'): Record<string, unknown> | null {
  const json = fromBase64Url(tokenOf(input, prefix));
  if (json === null) return null;
  try {
    const value: unknown = JSON.parse(json);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const CHALLENGE_KEYS = ['v', 's', 'd', 't', 'm', 'o', 'h', 'n', 'b'];
const REPLY_KEYS = [...CHALLENGE_KEYS, 'sc', 'len', 'a', 'name'];
const printable = (x: unknown, max: number): x is string => typeof x === 'string' && x.length >= 1 && x.length <= max && /^[\x21-\x7e]+$/.test(x);
const int = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;
const plainText = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max && !/[\u0000-\u001f\u007f]/.test(x);

function challengeFields(x: Record<string, unknown>, keys: string[]): ChallengePayload | null {
  if (Object.keys(x).some((k) => !keys.includes(k))) return null;
  if (x.v !== 1 || !printable(x.s, 64) || !isDifficulty(x.d) || (x.t !== undefined && !isTopic(x.t))) return null;
  if (x.m !== 'single' && x.m !== 'several') return null;
  // A pipe would mean a question id (which may name the answer) rather than a subject.
  if (!printable(x.o, 160) || x.o.includes('|')) return null;
  if (typeof x.h !== 'string' || !/^[0-9a-f]{1,14}$/.test(x.h)) return null;
  if (x.n !== undefined && (!int(x.n, 2, 40) || x.m !== 'several')) return null;
  if (!printable(x.b, 64)) return null;
  return {
    v: 1, s: x.s, d: x.d, ...(x.t !== undefined && { t: x.t as Domain }), m: x.m, o: x.o, h: x.h,
    ...(x.n !== undefined && { n: x.n as number }), b: x.b,
  };
}

/** Rules and opening clue of a finished (or running) free-play run; null for Daily and Crazy. */
export function challengeFor(run: Run): ChallengePayload | null {
  if (run.mode !== 'free' || run.crowd) return null;
  const first = run.chain[0];
  const opener = first ? { id: first.questionId, subject: first.subject, n: first.n }
    : run.over?.question ? { id: run.over.question.id, subject: run.over.question.subject, n: undefined }
    : run.active ? { id: run.active.picked.question.id, subject: run.active.subject, n: run.active.n }
    : undefined;
  if (!opener) return null;
  const need = openingNeed(run, opener.id, opener.n);
  return {
    v: 1,
    s: run.seed,
    d: run.difficulty ?? 'classic',
    ...(run.topic && { t: run.topic }),
    m: run.multi ? 'several' : 'single',
    o: opener.subject,
    h: clueHash(opener.id),
    ...(need && need > 1 && { n: need }),
    b: BUILD,
  };
}

function openingNeed(run: Run, id: string, n?: number): number | undefined {
  if (!run.multi) return undefined;
  if (run.active && run.active.picked.question.id === id) return run.active.need;
  if (run.over?.question?.id === id) return run.over.progress?.need;
  const round = run.chain.filter((l) => l.n === n && l.questionId === id).length;
  return round > 1 ? round : undefined;
}

export function encodeChallenge(p: ChallengePayload): string {
  return toBase64Url(JSON.stringify(challengeFields(p as unknown as Record<string, unknown>, CHALLENGE_KEYS) ?? p));
}

/** A challenge link's payload, or null for anything malformed. Accepts "#c=…" or the token. */
export function decodeChallenge(input: string): ChallengePayload | null {
  const x = parse(input, 'c');
  return x && challengeFields(x, CHALLENGE_KEYS);
}

/** Stable id of a challenge (the build that made it doesn't change which challenge it is). */
export function challengeId(p: ChallengePayload): string {
  return hash(JSON.stringify([p.v, p.s, p.d, p.t ?? '', p.m, p.o, p.h, p.n ?? 0])).toString(36);
}

/** Start options that replay the challenge: Classic rules, the same opening clue, no recent-prompt history. */
export function startOptionsFor(p: ChallengePayload): StartOptions {
  return {
    mode: 'free',
    seed: p.s,
    difficulty: p.d,
    ...(p.t && { topic: p.t }),
    ...(p.m === 'several' && { multi: true }),
    roguelike: true,
    opening: { subject: p.o, qhash: p.h, ...(p.n && { need: p.n }) },
    challenge: challengeId(p),
  };
}

/** The run did not open on the challenge's clue (the archive changed): it fell back to the seeded opening. */
export function openingMissed(run: Run, p: ChallengePayload): boolean {
  const first = run.usedQuestions[0];
  return !first || clueHash(first) !== p.h || !first.startsWith(`${p.o}|`);
}

/** Was the link made by this build? Another build may serve different clues after the opening. */
export const sameBuild = (p: ChallengePayload) => p.b === BUILD;

/** A run's chain as reply rows. `nameOf` gives an answer's display name. */
export function rowsOf(run: Run, nameOf: (id: string) => string | undefined): ReplyLink[] {
  return run.chain.slice(0, MAX_REPLY_LINKS).map((l) => [
    (nameOf(l.answer) ?? l.typed).trim().slice(0, MAX_LABEL),
    linkScore(l),
    l.route ?? '',
  ]);
}

export function replyFor(run: Run, p: ChallengePayload, nameOf: (id: string) => string | undefined, name?: string): ReplyPayload {
  const trimmed = name?.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX_NAME);
  return { ...p, sc: scoreOf(run.chain), len: run.chain.length, a: rowsOf(run, nameOf), ...(trimmed && { name: trimmed }) };
}

export function encodeReply(r: ReplyPayload): string {
  return toBase64Url(JSON.stringify(r));
}

/** A result link's payload, or null for anything malformed. Accepts "#r=…" or the token. */
export function decodeReply(input: string): ReplyPayload | null {
  const x = parse(input, 'r');
  if (!x) return null;
  const base = challengeFields(Object.fromEntries(Object.entries(x).filter(([k]) => CHALLENGE_KEYS.includes(k))), CHALLENGE_KEYS);
  if (!base || Object.keys(x).some((k) => !REPLY_KEYS.includes(k))) return null;
  if (!int(x.len, 0, 100_000) || !int(x.sc, 0, x.len * 300)) return null;
  if (!Array.isArray(x.a) || x.a.length > Math.min(MAX_REPLY_LINKS, x.len)) return null;
  const a: ReplyLink[] = [];
  for (const row of x.a as unknown[]) {
    if (!Array.isArray(row) || row.length !== 3) return null;
    const [label, scored, route] = row as unknown[];
    if (!plainText(label, MAX_LABEL) || !int(scored, 0, 300) || typeof route !== 'string' || !ROUTES.has(route)) return null;
    a.push([label, scored, route as ReplyLink[2]]);
  }
  if (x.name !== undefined && !plainText(x.name, MAX_NAME)) return null;
  return { ...base, sc: x.sc, len: x.len, a, ...(typeof x.name === 'string' && x.name.trim() && { name: x.name.trim() }) };
}

export interface CompareRow {
  i: number;
  mine?: ReplyLink;
  theirs?: ReplyLink;
  /** Same answer at this step. */
  same: boolean;
}

/** Two chains side by side; `divergeAt` is the first step where they differ (null if identical). */
export function compareChains(mine: readonly ReplyLink[], theirs: readonly ReplyLink[]): { divergeAt: number | null; rows: CompareRow[] } {
  const rows: CompareRow[] = [];
  let divergeAt: number | null = null;
  for (let i = 0; i < Math.max(mine.length, theirs.length); i++) {
    const same = !!mine[i] && !!theirs[i] && key(mine[i][0]) === key(theirs[i][0]);
    if (!same && divergeAt === null) divergeAt = i;
    rows.push({ i, ...(mine[i] && { mine: mine[i] }), ...(theirs[i] && { theirs: theirs[i] }), same });
  }
  return { divergeAt, rows };
}
