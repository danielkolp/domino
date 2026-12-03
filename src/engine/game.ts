import { SELECTOR, crowdNeed, runTier, type Difficulty, type Tier } from '../config/difficulty';
import type { Graph } from '../graph/build';
import type { Domain, Entity } from '../graph/schema';
import { judge, type Verdict } from './matcher';
import { explain, questionsFor, type Question } from './questions';
import { rngFrom, shuffle } from './rng';
import { multiText } from './plural';
import { inBand, pickQuestion, type Picked } from './selector';

/**
 * Pure game state machine. No timers, no DOM — the UI owns the clock and
 * feeds elapsed time in. Every transition is a deterministic function of
 * (seed, chain so far), which is what makes the daily challenge fair.
 */

export type Mode = 'free' | 'daily';

export interface RunSettings {
  difficulty?: Difficulty;
  topic?: Domain;
  /**
   * 'several': some questions ask for 2–5 different answers before the chain moves on.
   * 'crowd': every question asks for many ("Name 20 women."), more as the chain grows.
   */
  answers?: 'one' | 'several' | 'crowd';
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
  /** Multi-answer questions: every accepted answer, in order (`answer` is the last one). */
  answers?: string[];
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
  /** Multi-answer question: how many different answers are needed, and those found so far. */
  need?: number;
  got?: string[];
  /** Question wording for a multi-answer ask ("Name 3 …"); otherwise the question's own text. */
  text?: string;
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
  /** Question ids from earlier runs to steer away from (free play only). */
  avoid?: string[];
  active: Active | null;
  over?: EndInfo;
}

export interface StartOptions extends RunSettings {
  mode: Mode;
  seed: string;
  dateKey?: string;
  starters: string[];
  /** Question ids the player saw recently; the selector prefers fresh ones. */
  avoid?: string[];
  /** Dev-only: begin at a later question number to inspect higher tiers. */
  startAt?: number;
}

/** Everything already touched this run: answers, the opening subject and any pivot subjects. */
function touched(run: Pick<Run, 'used' | 'chain'>): Set<string> {
  const seen = new Set(run.used);
  for (const l of run.chain) seen.add(l.subject);
  return seen;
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
  // Everything adjacent to topics visited before the current one.
  const ring = new Set<string>();
  for (const id of run.used.slice(0, -1)) {
    const out = g.out.get(id) ?? [];
    const inn = g.in.get(id) ?? [];
    // Big hubs (a country with thousands of cities) say nothing about topical closeness.
    if (out.length + inn.length > 150) continue;
    for (const e of out) ring.add(e.o);
    for (const e of inn) ring.add(e.s);
  }
  return pickQuestion(g, node, {
    ring,
    avoid: run.avoid ? new Set(run.avoid) : undefined,
    used: touched(run),
    usedQuestions: new Set(run.usedQuestions),
    recentDomains,
    relCounts,
    lastRel: run.chain[run.chain.length - 1]?.questionId.split('|')[1],
    tier,
    topic: run.topic,
    ...(run.answers === 'crowd' && { crowd: crowdNeed(run.chain.length + 1, run.difficulty) }),
    allowDeadEnds,
    rng: transitionRng(run, salt),
  });
}

/** Neighbours tried when every question about the answer is harder than the mode allows. */
const PIVOT_FOR_FIT = 6;

/** Worth leaving the answer for a neighbour: harder than the mode allows, or (on Hard) far too easy. */
function offLevel(p: Picked, tier: Tier): boolean {
  return !inBand(p, tier) && (p.difficulty > tier.target || !!tier.climb);
}

/** Find the next question, pivoting through neighbours if the answer is exhausted or off-level. */
function advanceBase(g: Graph, run: Run, from: string, n: number): Active | null {
  const tier = runTier(n, run.difficulty);
  const direct = ask(g, run, from, tier, 'direct');
  const rng = transitionRng(run, 'pivot');
  const neighbours = shuffle(rng, [
    ...new Set([...(g.out.get(from) ?? []).map((e) => e.o), ...(g.in.get(from) ?? []).map((e) => e.s)]),
  ].sort());
  if (direct && !offLevel(direct, tier)) return { n, picked: direct, subject: from, tier };
  if (direct) {
    // Nothing here fits the mode: a close neighbour may, which keeps Easy runs
    // easy after an obscure answer. Only Hard hops away from too-easy questions;
    // elsewhere they are not worth breaking the chain for.
    for (const subject of neighbours.slice(0, PIVOT_FOR_FIT)) {
      const p = ask(g, run, subject, tier, `fit:${subject}`);
      if (p && inBand(p, tier)) return { n, picked: p, subject, via: from, tier };
    }
    return { n, picked: direct, subject: from, tier };
  }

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
    // Prefer hubs close to where the player just was, not a random leap.
    const home = g.entities.get(from)?.domain;
    const ordered = shuffle(rng, subjects).sort(
      (x, y) => Number(g.entities.get(y)?.domain === home) - Number(g.entities.get(x)?.domain === home),
    );
    for (const subject of ordered) {
      const p = ask(g, run, subject, tier, `topic:${subject}`, true);
      if (p) return { n, picked: p, subject, via: from, topicPivot: true, tier };
    }
  }
  return null;
}

/** Turn a single-answer ask into "Name N …" when the run allows it and the question suits it. */
function withMulti(run: Pick<Run, 'answers' | 'seed' | 'chain' | 'difficulty'>, a: Active): Active {
  if (run.answers === 'crowd') {
    const need = crowdNeed(a.n, run.difficulty);
    const text = multiText(a.picked.question.text, need);
    return text ? { ...a, need, got: [], text } : a;
  }
  if (run.answers !== 'several') return a;
  const q = a.picked.question;
  if (q.dir === 'edge' || q.dir === 'edgeInv' || a.picked.viable.length < 8) return a;
  const r = transitionRng(run, 'multi');
  if (r() > 0.45) return a;
  const need = Math.max(2, Math.min(Math.floor(a.picked.viable.length / 3), 2 + Math.floor(r() * 2) + (a.tier.index >= 2 ? 1 : 0), 5));
  const text = multiText(q.text, need);
  return text ? { ...a, need, got: [], text } : a;
}

function advance(g: Graph, run: Run, from: string, n: number): Active | null {
  const a = advanceBase(g, run, from, n);
  return a && withMulti(run, a);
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
    ...(opts.mode === 'free' && (opts.answers === 'several' || opts.answers === 'crowd') && { answers: opts.answers }),
    chain: [],
    used: [],
    usedQuestions: [],
    ...(opts.mode === 'free' && opts.avoid?.length && { avoid: opts.avoid }),
    active: null,
  };
  const n = opts.startAt ?? 1;
  const tier = runTier(n, difficulty);
  const rng = rngFrom(`${opts.seed}|start`);
  const subjects = topic ? [...g.entities.values()].filter((e) => e.domain === topic) : [];
  // Mixed free play opens from the curated hubs plus a random sample of well-known
  // entries, so consecutive runs don't all begin in the same fifteen places.
  const wild = !topic && opts.mode === 'free'
    ? shuffle(rng, [...g.entities.values()].filter((e) => e.fame >= 5 && e.type !== 'hub').map((e) => e.id).sort()).slice(0, 40)
    : [];
  const preferred = topic ? subjects.filter((e) => e.fame >= 4).map((e) => e.id) : [...opts.starters, ...wild];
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
    run.active = withMulti(run, opening);
    run.usedQuestions = [opening.picked.question.id];
    return run;
  }
  throw new Error('No starter produced a question — check the dataset.');
}

export interface SubmitResult {
  run: Run;
  verdict: Verdict;
}

/**
 * A verified entity is accepted on the current question without adding it
 * to the shared archive used by later runs.
 */
export function submit(g: Graph, run: Run, input: string, ms: number, verified?: Entity): SubmitResult {
  const a = run.active;
  if (!a || run.over) return { run, verdict: { kind: 'empty' } };
  const used = touched(run);
  const verdict: Verdict = verified && run.mode === 'free'
    ? used.has(verified.id) ? { kind: 'duplicate', id: verified.id } : { kind: 'accept', id: verified.id, how: 'exact' }
    : judge(g, a.picked.question, input, used);

  if (verdict.kind === 'accept') {
    const need = a.need ?? 1;
    const got = a.got ?? [];
    if (got.length + 1 < need) {
      // One of several: remember it (so it can't repeat) and keep the same question open.
      return {
        run: { ...run, used: [...run.used, verdict.id], active: { ...a, got: [...got, verdict.id] } },
        verdict,
      };
    }
    const link: Link = {
      n: a.n,
      questionId: a.picked.question.id,
      text: a.text ?? a.picked.question.text,
      label: a.picked.question.label,
      subject: a.subject,
      answer: verdict.id,
      typed: input,
      ms,
      tier: a.tier.index,
      domain: (g.entities.get(verdict.id) ?? verified)!.domain,
      difficulty: a.picked.difficulty,
      ...(verdict.how === 'fuzzy' && { spellingCorrected: true }),
      ...(need > 1 && { answers: [...got, verdict.id] }),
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
