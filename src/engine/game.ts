import { SELECTOR, runTier, type Difficulty, type Tier } from '../config/difficulty';
import type { Graph } from '../graph/build';
import type { Domain } from '../graph/schema';
import { judge, type Verdict } from './matcher';
import { explain, questionsFor, type Question } from './questions';
import { rngFrom, shuffle } from './rng';
import { pickQuestion, type Picked } from './selector';

/**
 * Pure game state machine. No timers, no DOM — the UI owns the clock and
 * feeds elapsed time in. Every transition is a deterministic function of
 * (seed, chain so far), which is what makes the daily challenge fair.
 */

export type Mode = 'free' | 'daily';

export interface RunSettings {
  difficulty?: Difficulty;
  topic?: Domain;
}

export interface Link {
  n: number;
  questionId: string;
  text: string;
  label: string;
  subject: string;
  answer: string;
  typed: string;
  ms: number;
  tier: number;
  domain: Domain;
  difficulty: number;
  spellingCorrected?: boolean;
}

export interface Active {
  n: number;
  picked: Picked;
  /** Entity the question is about (normally the previous answer). */
  subject: string;
  /** Set when the chain had to pivot through a neighbour of the previous answer. */
  via?: string;
  /** Free play can move to a fresh subject after exhausting the current branch. */
  topicPivot?: boolean;
  tier: Tier;
}

export interface EndInfo {
  reason: 'wrong' | 'timeout' | 'exhausted';
  question?: Question;
  typed?: string;
  wrongId?: string;
  examples: string[];
  explanation: string;
  correction?: string;
  tier: number;
}

export interface Run extends RunSettings {
  mode: Mode;
  seed: string;
  dateKey?: string;
  chain: Link[];
  used: string[];
  usedQuestions: string[];
  active: Active | null;
  over?: EndInfo;
}

export interface StartOptions extends RunSettings {
  mode: Mode;
  seed: string;
  dateKey?: string;
  starters: string[];
  /** Dev-only: begin at a later question number to inspect higher tiers. */
  startAt?: number;
}

function transitionRng(run: Pick<Run, 'seed' | 'chain'>, salt: string) {
  return rngFrom(`${run.seed}|${run.chain.map((l) => l.answer).join('>')}|${salt}`);
}

function ask(g: Graph, run: Run, node: string, tier: Tier, salt: string, allowDeadEnds = false): Picked | null {
  const recentDomains = run.chain
    .slice(-2)
    .reverse()
    .map((l) => l.domain);
  const relCounts = new Map<string, number>();
  for (const q of run.usedQuestions.slice(-SELECTOR.fatigueWindow)) {
    const rel = q.split('|')[1];
    relCounts.set(rel, (relCounts.get(rel) ?? 0) + 1);
  }
  return pickQuestion(g, node, {
    used: new Set(run.used),
    usedQuestions: new Set(run.usedQuestions),
    recentDomains,
    relCounts,
    lastRel: run.chain[run.chain.length - 1]?.questionId.split('|')[1],
    tier,
    topic: run.topic,
    allowDeadEnds,
    rng: transitionRng(run, salt),
  });
}

/** Find the next question, pivoting through neighbours if the answer is exhausted. */
function advance(g: Graph, run: Run, from: string, n: number): Active | null {
  const tier = runTier(n, run.difficulty);
  const direct = ask(g, run, from, tier, 'direct');
  if (direct) return { n, picked: direct, subject: from, tier };

  const rng = transitionRng(run, 'pivot');
  const neighbours = shuffle(rng, [
    ...new Set([...(g.out.get(from) ?? []).map((e) => e.o), ...(g.in.get(from) ?? []).map((e) => e.s)]),
  ].sort());
  const backtrack = [...new Set(run.chain.map((link) => link.subject).reverse())];
  for (const allowDeadEnds of [false, true]) {
    if (allowDeadEnds) {
      const ending = ask(g, run, from, tier, 'direct', true);
      if (ending) return { n, picked: ending, subject: from, tier };
    }
    for (const subject of neighbours) {
      const p = ask(g, run, subject, tier, `via:${subject}`, allowDeadEnds);
      if (p) return { n, picked: p, subject, via: from, tier };
    }
    for (const subject of backtrack) {
      const p = ask(g, run, subject, tier, `back:${subject}`, allowDeadEnds);
      if (p) return { n, picked: p, subject, via: from, tier };
    }
  }
  if (run.mode === 'free') {
    const subjects = run.topic
      ? [...g.entities.values()].filter((e) => e.domain === run.topic).map((e) => e.id).sort()
      : g.hubs.slice().sort();
    for (const subject of shuffle(rng, subjects)) {
      const p = ask(g, run, subject, tier, `topic:${subject}`, true);
      if (p) return { n, picked: p, subject, via: from, topicPivot: true, tier };
    }
  }
  return null;
}

export function startRun(g: Graph, opts: StartOptions): Run {
  const difficulty = opts.mode === 'free' ? opts.difficulty : undefined;
  const topic = opts.mode === 'free' ? opts.topic : undefined;
  const run: Run = {
    mode: opts.mode,
    seed: opts.seed,
    dateKey: opts.dateKey,
    ...(difficulty && { difficulty }),
    ...(topic && { topic }),
    chain: [],
    used: [],
    usedQuestions: [],
    active: null,
  };
  const n = opts.startAt ?? 1;
  const tier = runTier(n, difficulty);
  const rng = rngFrom(`${opts.seed}|start`);
  const subjects = topic ? [...g.entities.values()].filter((e) => e.domain === topic) : [];
  const preferred = topic ? subjects.filter((e) => e.fame >= 4).map((e) => e.id) : [...opts.starters];
  const order = shuffle(rng, preferred.sort());
  if (topic) order.push(...shuffle(rng, subjects.filter((e) => e.fame < 4).map((e) => e.id).sort()));
  const seekTarget = !!topic || (difficulty && difficulty !== 'classic');
  let opening: Active | undefined;
  let openings = 0;
  for (const s of order) {
    const p = ask(g, run, s, tier, `start:${s}`, !!topic);
    if (!p) continue;
    if (!opening || Math.abs(p.difficulty - tier.target) < Math.abs(opening.picked.difficulty - tier.target)) {
      opening = { n, picked: p, subject: s, tier };
    }
    if (!seekTarget || ++openings >= 10) break;
  }
  if (opening) {
    run.used = [opening.subject];
    run.active = opening;
    run.usedQuestions = [opening.picked.question.id];
    return run;
  }
  throw new Error('No starter produced a question — check the dataset.');
}

export interface SubmitResult {
  run: Run;
  verdict: Verdict;
}

export function submit(g: Graph, run: Run, input: string, ms: number): SubmitResult {
  const a = run.active;
  if (!a || run.over) return { run, verdict: { kind: 'empty' } };
  const used = new Set(run.used);
  const verdict = judge(g, a.picked.question, input, used);

  if (verdict.kind === 'accept') {
    const link: Link = {
      n: a.n,
      questionId: a.picked.question.id,
      text: a.picked.question.text,
      label: a.picked.question.label,
      subject: a.subject,
      answer: verdict.id,
      typed: input,
      ms,
      tier: a.tier.index,
      domain: g.entities.get(verdict.id)!.domain,
      difficulty: a.picked.difficulty,
      ...(verdict.how === 'fuzzy' && { spellingCorrected: true }),
    };
    const next: Run = {
      ...run,
      chain: [...run.chain, link],
      used: [...run.used, verdict.id],
    };
    const nextActive = advance(g, next, verdict.id, a.n + 1);
    if (!nextActive) {
      return {
        run: {
          ...next,
          active: null,
          over: { reason: 'exhausted', examples: [], explanation: 'The archive ran out of connections.', tier: a.tier.index },
        },
        verdict,
      };
    }
    return {
      run: { ...next, active: nextActive, usedQuestions: [...next.usedQuestions, nextActive.picked.question.id] },
      verdict,
    };
  }

  if (verdict.kind === 'wrong') {
    return { run: end(g, run, 'wrong', input, verdict.id), verdict };
  }
  return { run, verdict };
}

export function timeout(g: Graph, run: Run, typed: string): Run {
  if (!run.active || run.over) return run;
  return end(g, run, 'timeout', typed);
}

function end(g: Graph, run: Run, reason: 'wrong' | 'timeout', typed: string, wrongId?: string): Run {
  const a = run.active!;
  const q = a.picked.question;
  const birthplace = wrongId && q.rel === 'born_city' && q.dir === 'inv'
    ? questionsFor(g, wrongId).find((candidate) => candidate.rel === 'born_city' && candidate.dir === 'fwd' && candidate.answers.length === 1)
    : undefined;
  const used = new Set(run.used);
  const pool = q.answers.filter((id) => !used.has(id));
  const examples = (pool.length ? pool : q.answers)
    .slice()
    .sort((x, y) => g.entities.get(y)!.fame - g.entities.get(x)!.fame || (x < y ? -1 : 1))
    .slice(0, 4);
  return {
    ...run,
    active: null,
    over: {
      reason,
      question: q,
      typed: typed.trim() || undefined,
      wrongId,
      examples,
      explanation: examples[0] ? explain(g, q, examples[0]) : '',
      ...(birthplace && { correction: explain(g, birthplace, birthplace.answers[0]) }),
      tier: a.tier.index,
    },
  };
}

/* ---------- derived stats ---------- */

export function averageMs(run: Run): number {
  if (!run.chain.length) return 0;
  return run.chain.reduce((acc, l) => acc + l.ms, 0) / run.chain.length;
}

export function highestTier(run: Run): number {
  const t = run.chain.map((l) => l.tier);
  if (run.over) t.push(run.over.tier);
  return t.length ? Math.max(...t) : 0;
}
