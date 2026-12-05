import type { Run } from './game';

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
