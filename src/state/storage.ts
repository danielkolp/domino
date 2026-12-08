/** Local persistence: preferences, statistics, personal best, daily results. */
import { OPENING_ROUNDS, OPENING_RUN_HISTORY, openingKey } from '../engine/opening-variety';
import type { Run, RunSettings } from '../engine/game';
import { newInstallId, type ReportLog } from '../engine/report';

const KEY = 'domino:v1';

export interface DailyRecord {
  chain: number;
  share: string;
  finishedAt: number;
  /** Full run, so the daily results page can be reopened. */
  run?: Run;
}

export interface Saved {
  muted: boolean;
  best: number;
  runs: number;
  answers: number;
  totalMs: number;
  seenHowTo: boolean;
  recentPrompts: string[];
  recentOpeningRuns: { seed: string; prompts: string[] }[];
  daily: Record<string, DailyRecord>;
  settings: RunSettings;
  bests: Record<string, number>;
  /** Recently asked question ids, newest last (keeps free runs fresh). */
  seen: string[];
  /** Best score per kind of run (scoreKey). Chain bests above are unchanged. */
  scoreBests: Record<string, number>;
  /** This device's run of each challenge it sent or played: the encoded reply, newest last. */
  challenges: Record<string, string>;
  /** Made up on this device, only to limit how often reports can be sent. */
  installId?: string;
  reportLog: ReportLog;
}

const DEFAULTS: Saved = {
  muted: false,
  best: 0,
  runs: 0,
  answers: 0,
  totalMs: 0,
  seenHowTo: false,
  recentPrompts: [],
  recentOpeningRuns: [],
  daily: {},
  settings: {},
  bests: {},
  seen: [],
  scoreBests: {},
  challenges: {},
  reportLog: [],
};

export function bestFor(saved: Saved, settings: RunSettings): number {
  const key = bestKey(settings);
  return key ? saved.bests[key] ?? 0 : saved.best;
}

export function bestKey({ topic, difficulty = 'classic', multi, crowd }: RunSettings): string | undefined {
  // List runs count answers, so they keep their own records.
  if (crowd) return `${topic ?? 'mixed'}:${difficulty}:crowd`;
  if (multi) return `${topic ?? 'mixed'}:${difficulty}:several`;
  if (topic || difficulty !== 'classic') return `${topic ?? 'mixed'}:${difficulty}`;
}

/** Score bests are kept apart per rules: Classic multiplies, Daily and Crazy don't. */
export function scoreKey(run: Pick<Run, 'mode' | 'classic' | 'topic' | 'difficulty' | 'multi' | 'crowd'>): string {
  if (run.mode === 'daily') return 'daily';
  return `${run.classic ? 'classic:' : ''}${bestKey(run) ?? 'mixed:classic'}`;
}

export const scoreBestFor = (saved: Saved, run: Parameters<typeof scoreKey>[0]) => saved.scoreBests?.[scoreKey(run)] ?? 0;

const MAX_CHALLENGES = 50;

export function rememberChallenge(id: string, reply: string): Saved {
  return update((s) => {
    const kept = Object.entries(s.challenges).filter(([k]) => k !== id).slice(-(MAX_CHALLENGES - 1));
    return { ...s, challenges: Object.fromEntries([...kept, [id, reply]]) };
  });
}

export function installId(): string {
  const saved = load().installId;
  if (saved) return saved;
  const id = newInstallId();
  update((s) => ({ ...s, installId: id }));
  return id;
}

export function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const saved = { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Saved>) };
    // An earlier build stored the answer mode as `answers: 'one' | 'several' | 'crowd'`.
    const { answers, ...settings } = saved.settings as RunSettings & { answers?: string };
    if (answers === 'crowd') settings.crowd = true;
    else if (answers === 'several') settings.multi = true;
    saved.settings = settings;
    return saved;
  } catch {
    return { ...DEFAULTS };
  }
}

export function save(s: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked — the game still works without it */
  }
}

export function update(fn: (s: Saved) => Saved): Saved {
  const next = fn(load());
  save(next);
  return next;
}

/** Remember displayed Free Play questions, including rounds the player quits. */
export function rememberPrompt(prompt: string, seed?: string, round?: number): void {
  update((s) => {
    const next = {
      ...s, recentPrompts: [...(s.recentPrompts ?? []).filter((p) => p !== prompt), prompt].slice(-240),
    };
    if (!seed || !round || round > OPENING_ROUNDS) return next;
    const runs = Array.isArray(s.recentOpeningRuns) ? s.recentOpeningRuns : [];
    const keys = runs.find((r) => r.seed === seed)?.prompts ?? [];
    const normalized = openingKey(prompt);
    const prompts = [...new Set([...keys, normalized])].slice(-(OPENING_ROUNDS + 1)); // includes one possible Ricochet
    return { ...next, recentOpeningRuns: [...runs.filter((r) => r.seed !== seed), { seed, prompts }].slice(-OPENING_RUN_HISTORY) };
  });
}

export function openingHistory(saved: Saved): string[] {
  return Array.isArray(saved.recentOpeningRuns) ? saved.recentOpeningRuns.flatMap((r) => r.prompts) : [];
}
