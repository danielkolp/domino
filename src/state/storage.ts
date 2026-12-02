/** Local persistence: preferences, statistics, personal best, daily results. */
import type { Run, RunSettings } from '../engine/game';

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
  daily: Record<string, DailyRecord>;
  settings: RunSettings;
  bests: Record<string, number>;
}

const DEFAULTS: Saved = {
  muted: false,
  best: 0,
  runs: 0,
  answers: 0,
  totalMs: 0,
  seenHowTo: false,
  recentPrompts: [],
  daily: {},
  settings: {},
  bests: {},
};

export function bestFor(saved: Saved, settings: RunSettings): number {
  const key = bestKey(settings);
  return key ? saved.bests[key] ?? 0 : saved.best;
}

export function bestKey({ topic, difficulty = 'classic', multi }: RunSettings): string | undefined {
  // Several-answer runs count answers, so they keep their own records.
  if (multi) return `${topic ?? 'mixed'}:${difficulty}:several`;
  if (topic || difficulty !== 'classic') return `${topic ?? 'mixed'}:${difficulty}`;
}

export function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Saved>) };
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
export function rememberPrompt(prompt: string): void {
  update((s) => ({
    ...s, recentPrompts: [...(s.recentPrompts ?? []).filter((p) => p !== prompt), prompt].slice(-240),
  }));
}
