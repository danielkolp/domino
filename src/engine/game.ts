import { CROWD, DIFFICULTIES, SELECTOR, crowdNeed, nearDomain, runTier, type Difficulty, type Tier } from '../config/difficulty';
import type { Graph } from '../graph/build';
import type { Domain, Entity } from '../graph/schema';
import { judge, type AcceptHow, type Verdict } from './matcher';
import { pluralPrompt } from './plural';
import { rarity } from './rarity';
import { explain, questionsFor, type Question } from './questions';
import { rngFrom, shuffle } from './rng';
import { pickQuestion, promptKey, type Picked } from './selector';

/**
 * Pure game state machine. No timers, no DOM — the UI owns the clock and
 * feeds elapsed time in. Every transition is a deterministic function of
 * (seed, chain so far), which is what makes the daily challenge fair.
 */

export type Mode = 'free' | 'daily';

export interface RunSettings {
  difficulty?: Difficulty;
  topic?: Domain;
  /** Multiple-answer mode: "Name 3 footballers." */
  multi?: boolean;
  /** Crazy mode: every round asks for a crowd ("Name 20 women."). */
  crowd?: boolean;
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
  /** Accepted after a live Wikidata/Wikipedia check. */
  verified?: 'external';
  /** Rarity points (10–100): how few of the question's answers are less known. Missing on runs saved before rarity. */
  points?: number;
  /** Classic: how this round's clue was reached. */
  route?: Route;
  /** Classic: the multiplier the round was played at, and the points after it (engine/score.ts). */
  mult?: number;
  scored?: number;
}

export type Route = 'safe' | 'risky' | 'ricochet';

/** Two linked follow-ups waiting for the player to pick one. No clock runs until they do. */
export interface Fork {
  n: number;
  from: string;
  safe: Active;
  risky: Active;
}

export interface ClassicState {
  /** Multiplier level (engine/score.ts MULTS). */
  level: number;
  ricochetUsed: boolean;
  /** The answer is in; the next clue or fork is still being chosen (engine prepareNext). */
  pending?: boolean;
  fork?: Fork;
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
  /** Classic: how this clue was reached, and the multiplier its answers earn. */
  route?: Route;
  mult?: number;
  /** Multiple-answer rounds: answers required, answers given so far, and the prompt shown. */
  need?: number;
  got?: string[];
  prompt?: string;
}

export interface EndInfo {
  reason: 'wrong' | 'timeout' | 'gave_up' | 'exhausted';
  question?: Question;
  typed?: string;
  wrongId?: string;
  examples: string[];
  explanation: string;
  correction?: string;
  tier: number;
  /** Multiple-answer rounds: how many were given of how many needed. */
  progress?: { got: number; need: number };
  /** The prompt as shown, when it differs from the question text ("Name 3 footballers."). */
  prompt?: string;
}

export interface Run extends RunSettings {
  mode: Mode;
  seed: string;
  dateKey?: string;
  chain: Link[];
  used: string[];
  usedQuestions: string[];
  usedPrompts?: string[];
  recentPrompts?: string[];
  active: Active | null;
  over?: EndInfo;
  /** Set on Classic runs only. All fields are optional on saved runs. */
  classic?: ClassicState;
  /** The challenge this run answers (engine/challenge.ts id). */
  challenge?: string;
}

export interface StartOptions extends RunSettings {
  mode: Mode;
  seed: string;
  dateKey?: string;
  recentPrompts?: string[];
  /** Legacy: the opening pool is now derived from the whole archive. */
  starters?: string[];
  /** Dev-only: begin at a later question number to inspect higher tiers. */
  startAt?: number;
}

function transitionRng(run: Pick<Run, 'seed' | 'chain'>, salt: string) {
  return rngFrom(`${run.seed}|${run.chain.map((l) => l.answer).join('>')}|${salt}`);
}

/** Answers required in a multiple-answer round, by tier. */
export function needFor(tier: Tier): number {
  return [3, 3, 4, 5, 6, 7][Math.min(tier.index, 5)];
}

/**
 * Answers to ask for at question `n`, largest first: the round's target, then
 * smaller lists to fall back on when no question has that many answers left.
 */
export function needsAt(run: Pick<Run, 'multi' | 'crowd' | 'difficulty'>, n: number): number[] {
  if (run.crowd) {
    const target = crowdNeed(n, run.difficulty);
    const smaller = [...new Set(Object.values(CROWD.needs).flat())].filter((x) => x < target).sort((a, b) => b - a);
    return [target, ...smaller, 5, 4, 3].filter((x, i, xs) => xs.indexOf(x) === i);
  }
  if (run.multi) {
    const target = needFor(runTier(n, run.difficulty));
    return Array.from({ length: target - 1 }, (_, i) => target - i);
  }
  return [];
}

/** Total clock for one round: single questions get the tier clock, lists get extra per answer. */
export function roundSeconds(tier: Tier, need = 1, crowd = false): number {
  if (crowd) return CROWD.baseSeconds + CROWD.secondsPerAnswer * need;
  return Math.round(tier.seconds * (1 + 0.55 * (need - 1)));
}

function hubsOf(g: Graph, id: string): string[] {
  return (g.out.get(id) ?? []).filter((e) => e.rel === 'member_of').map((e) => e.o);
}

function ask(g: Graph, run: Run, node: string | string[], tier: Tier, salt: string, allowDeadEnds = false, need?: number, from?: string): Picked | null {
  const recentDomains = run.chain
    .slice(-2)
    .reverse()
    .map((l) => l.domain);
  const relCounts = new Map<string, number>();
  for (const q of run.usedQuestions.slice(-SELECTOR.fatigueWindow)) {
    const rel = q.split('|')[1];
    relCounts.set(rel, (relCounts.get(rel) ?? 0) + 1);
  }
  const recentHubs = new Map<string, number>();
  for (const l of run.chain.slice(-8)) {
    for (const id of [l.answer, l.subject]) for (const h of hubsOf(g, id)) recentHubs.set(h, (recentHubs.get(h) ?? 0) + 1);
  }
  // Pivot subjects have been shown to the player even when they were not answers.
  const touched = new Set([...run.used, ...run.chain.map((link) => link.subject)]);
  return pickQuestion(g, node, {
    used: touched,
    usedQuestions: new Set(run.usedQuestions),
    usedPrompts: new Set(run.usedPrompts ?? []),
    recentPrompts: run.recentPrompts,
    recentDomains,
    domainHistory: run.chain.slice(-SELECTOR.domainWindow).reverse().map((l) => l.domain),
    relCounts,
    recentHubs,
    avoidText: [...new Set(run.chain.map((l) => l.text))].slice(-2).join(' '),
    from,
    fromDomain: from ? g.entities.get(from)?.domain ?? recentDomains[0] : undefined,
    recentSubjectTypes: run.chain.slice(-6).map((l) => g.entities.get(l.subject)?.type ?? ''),
    typeOf: (id) => g.entities.get(id)?.type ?? '',
    inHub: (n, hub) => n === hub || (g.out.get(n) ?? []).some((e) => e.rel === 'member_of' && e.o === hub),
    lastRel: run.chain[run.chain.length - 1]?.questionId.split('|')[1],
    tier,
    clueFit: DIFFICULTIES[run.difficulty ?? 'classic'].clueFit,
    deepCuts: run.difficulty === 'deathwish',
    topic: run.topic,
    allowDeadEnds,
    need,
    offline: run.mode === 'daily',
    rng: transitionRng(run, salt),
  });
}

function activeFrom(g: Graph, p: Picked, base: Omit<Active, 'picked' | 'need' | 'prompt'>, need?: number): Active {
  if (!need) return { ...base, picked: p };
  const prompt = pluralPrompt(g, p.question, need);
  return { ...base, picked: p, need, got: [], prompt };
}

const GLUE = new Set(['member_of', 'related_topic']);

/** Neighbours of `from` through real facts (not topic hubs), best-connected first. */
function factNeighbours(g: Graph, from: string): string[] {
  const seen = new Set<string>();
  for (const e of g.out.get(from) ?? []) if (!GLUE.has(e.rel)) seen.add(e.o);
  for (const e of g.in.get(from) ?? []) if (!GLUE.has(e.rel)) seen.add(e.s);
  return [...seen].sort();
}

/** Things the answer is linked to by a real fact: its country, club, developer, genre … */
function siblingSubjects(g: Graph, from: string): string[] {
  const seen = new Set<string>();
  for (const e of g.out.get(from) ?? []) if (!GLUE.has(e.rel) && g.entities.get(e.o)!.type !== 'hub') seen.add(e.o);
  return [...seen].sort();
}

/** Hubs the pivot may land on: the answer's own topics, then their related topics. */
function relatedHubs(g: Graph, own: string[]): string[] {
  const related = new Set<string>();
  for (const h of own) for (const e of g.out.get(h) ?? []) if (e.rel === 'related_topic') related.add(e.o);
  for (const h of own) for (const e of g.in.get(h) ?? []) if (e.rel === 'related_topic') related.add(e.s);
  return [...related].filter((h) => !own.includes(h)).sort();
}

interface VerifiedContext {
  question: Question;
  linked: readonly string[];
}

function advanceOnce(g: Graph, run: Run, from: string, n: number, verified?: VerifiedContext, need?: number, allowFresh = true): Active | null {
  const tier = runTier(n, run.difficulty);
  const base = (subject: string, extra: Partial<Active> = {}) => ({ n, subject, tier, ...extra });
  // Questions about the answer itself, plus "sibling" questions about what it belongs to:
  // Pelé → "Name a Brazilian footballer." They share the answer's own facts, so they link tightly.
  const visitedSubjects = new Set([...run.used, ...run.chain.map((l) => l.subject)]);
  // A verified answer may have no local edges. The clue that proved it still
  // places it in a category or connects it to a known subject.
  const proof = verified?.question;
  const proofHub = proof?.rel === 'member_of' && proof.dir === 'inv' ? proof.subject
    : proof?.group ? g.hubs.find((id) => g.entities.get(id)?.noun === proof.group && !g.entities.get(id)?.tags.includes('merged'))
    : undefined;
  const proofNeighbors = proof && !proofHub ? factNeighbours(g, proof.subject) : [];
  const neighbors = [...factNeighbours(g, from), ...proofNeighbors].filter((id) => !visitedSubjects.has(id));
  const rng = transitionRng(run, 'pivot');
  const fromDomain = g.entities.get(from)?.domain ?? run.chain.at(-1)?.domain ?? 'pop';
  const isNear = (id: string) => nearDomain(fromDomain, g.entities.get(id)!.domain);
  const directional = shuffle(transitionRng(run, 'sib'), [...siblingSubjects(g, from), ...(verified?.linked ?? [])]
    .filter((id) => !visitedSubjects.has(id)));
  const linked = [...new Set([...directional, ...shuffle(rng, neighbors)])];
  const memberships = [...hubsOf(g, from), ...(proofHub ? [proofHub] : [])];
  const own = memberships.filter((id) => !visitedSubjects.has(id));
  const related = relatedHubs(g, memberships).filter((id) => !visitedSubjects.has(id));

  // An explicit fact or a category the answer belongs to makes a readable link.
  // A same-domain question chosen after that ladder is a fresh topic.
  const stages = [
    [from, ...linked.slice(0, 5)],
    linked.slice(5, 24),
    shuffle(rng, own).slice(0, 12),
    shuffle(rng, related).slice(0, 12),
  ];
  const tolerance = DIFFICULTIES[run.difficulty ?? 'classic'].linkTolerance;
  let best: Active | null = null;
  let bestCost = Infinity;
  for (const allowDeadEnds of [false, true]) {
    for (const [stage, ids] of stages.entries()) {
      if (!ids.length) continue;
      const picked = ask(g, run, ids, tier, `link:${ids[0]}`, allowDeadEnds, need, from);
      if (!picked) continue;
      const subject = picked.question.subject;
      const active = activeFrom(g, picked, base(subject, subject === from ? {} : { via: from }), need);
      // Widen to other linked subjects if the direct clue misses the difficulty target.
      // Favor short pivots and answers that have another question behind them.
      const distance = Math.abs(picked.difficulty - tier.target);
      const cost = distance + stage * 0.22 + (allowDeadEnds ? 0.35 : 0);
      if (cost < bestCost) {
        best = active;
        bestCost = cost;
      }
      if (distance <= tolerance) return best;
    }
  }
  if (best) return best;

  if (!allowFresh) return null;
  const candidates = run.topic
    ? [...g.entities.values()].filter((e) => e.domain === run.topic && (e.type === 'hub' || e.fame >= 4)).map((e) => e.id)
    : g.hubs;
  const open = candidates.filter((id) => !visitedSubjects.has(id));
  const nearby = shuffle(rng, open.filter(isNear)).sort(
    (a, b) => Number(g.entities.get(b)!.domain === fromDomain) - Number(g.entities.get(a)!.domain === fromDomain),
  );
  for (const order of [nearby, shuffle(rng, open.filter((id) => !isNear(id)))]) {
    for (let i = 0; i < order.length; i += 10) {
      const picked = ask(g, run, order.slice(i, i + 10), tier, `fresh:${order[i]}`, true, need);
      if (picked) return activeFrom(g, picked, base(picked.question.subject, { via: from, topicPivot: true }), need);
    }
  }
  return null;
}

/** Find the next question, pivoting through related topics if the answer is exhausted. */
function advance(g: Graph, run: Run, from: string, n: number, proof?: VerifiedContext): Active | null {
  const needs = needsAt(run, n);
  if (!needs.length) return advanceOnce(g, run, from, n, proof);
  for (const allowFresh of [false, true]) {
    for (const need of needs) {
      const next = advanceOnce(g, run, from, n, proof, need, allowFresh);
      if (next) return next;
    }
  }
  // Some topics have only specific clues left. Keep the chain moving with
  // a fresh single-answer clue, then look for a list again on the next round.
  return advanceOnce(g, run, from, n, proof);
}

// Everyday categories give Easy a varied set of accessible first clues.
const EASY_SUBJECTS = [
  'kg_woman', 'kg_actor', 'kg_band', 'kg_video_game', 'kg_board_game', 'kg_sport', 'kg_footballer',
  'food_coffee_drinks', 'lex_fruit', 'lex_vegetable', 'lex_bird', 'lex_mammal',
  'periodic_table', 'solar_system', 'kg_company', 'kg_website', 'kg_programming_language', 'tech_chatgpt',
  'lex_aircraft', 'lex_road_vehicle', 'weather_cloud_families',
  'soccer_la_liga_2026', 'lol_playable_champions', 'math_primes_under_100', 'eu', 'olympians',
];

/** How much worse than the best opener (in `fit` units) an opener may be and still be picked. */
const OPENING_SLACK = 0.6;
/** ...and how much further from the tier's difficulty target, so harder levels still open harder. */
const OPENING_DIFFICULTY_SLACK = 0.5;

/** Famous, well-connected entities per domain: what a run may open with. */
const pools = new WeakMap<Graph, Map<Domain, string[]>>();
function starterPool(g: Graph): Map<Domain, string[]> {
  let m = pools.get(g);
  if (m) return m;
  m = new Map();
  for (const e of g.entities.values()) {
    if (e.fame < 4 && e.type !== 'hub') continue;
    if (e.type === 'thing' || e.type === 'character') continue;
    (m.get(e.domain) ?? m.set(e.domain, []).get(e.domain)!).push(e.id);
  }
  for (const list of m.values()) list.sort();
  pools.set(g, m);
  return m;
}

export function startRun(g: Graph, opts: StartOptions): Run {
  const difficulty = opts.mode === 'free' ? opts.difficulty : undefined;
  const topic = opts.mode === 'free' ? opts.topic : undefined;
  const crowd = opts.mode === 'free' ? opts.crowd : undefined;
  const multi = opts.mode === 'free' && !crowd ? opts.multi : undefined;
  const run: Run = {
    mode: opts.mode,
    seed: opts.seed,
    dateKey: opts.dateKey,
    ...(difficulty && { difficulty }),
    ...(topic && { topic }),
    ...(multi && { multi }),
    ...(crowd && { crowd }),
    chain: [],
    used: [],
    usedQuestions: [],
    usedPrompts: [],
    ...(opts.mode === 'free' && opts.recentPrompts?.length && { recentPrompts: opts.recentPrompts }),
    active: null,
  };
  const n = opts.startAt ?? 1;
  const tier = runTier(n, difficulty);
  const rng = rngFrom(`${opts.seed}|start`);
  const pool = starterPool(g);
  let order: string[];
  if (opts.starters?.length) {
    order = shuffle(rng, [...opts.starters].sort());
  } else if (topic) {
    const subjects = [...g.entities.values()].filter((e) => e.domain === topic);
    const famous = subjects.filter((e) => e.fame >= 4 && e.type !== 'thing').map((e) => e.id).sort();
    order = [...shuffle(rng, famous), ...shuffle(rng, subjects.filter((e) => e.fame < 4).map((e) => e.id).sort())];
  } else {
    // One domain after another in random order, a random famous subject from each: openings differ run to run.
    // On Easy and Medium, categories alternate with famous subjects within a domain: a
    // category ("Name a philosopher.") gives every domain an easy list to brainstorm.
    // Harder levels open on famous subjects, whose lists sit closer to their targets.
    const mixCategories = (difficulty ?? 'classic') === 'relaxed' || (difficulty ?? 'classic') === 'classic';
    const isHub = (id: string) => mixCategories && g.entities.get(id)?.type === 'hub';
    const lists = shuffle(rng, [...pool.keys()].sort()).map((d) => {
      const ids = pool.get(d)!;
      const hubs = shuffle(rng, ids.filter(isHub));
      const rest = shuffle(rng, ids.filter((id) => !isHub(id)));
      const mixed: string[] = [];
      for (let i = 0; i < Math.max(hubs.length, rest.length); i++) {
        if (i < hubs.length) mixed.push(hubs[i]);
        if (i < rest.length) mixed.push(rest[i]);
      }
      return mixed;
    });
    order = [];
    for (let i = 0; order.length < 200 && lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) order.push(l[i]);
  }
  if (difficulty === 'relaxed' && !opts.starters?.length) {
    const familiar = EASY_SUBJECTS.filter((id) => {
      const entity = g.entities.get(id);
      return !!entity && (!topic || entity.domain === topic);
    });
    order = [...new Set([...shuffle(rng, familiar), ...order])];
  }
  const needs = needsAt(run, n);
  const recent = new Set(run.recentPrompts);
  const profile = DIFFICULTIES[difficulty ?? 'classic'];
  let opening: Active | undefined;
  const fit = (x: Active) => profile.openingFit * Math.abs(x.picked.difficulty - tier.target)
    + (x.picked.open < 3 ? profile.openingBreadth : 0) + (recent.has(promptKey(x.picked.question)) ? 8 : 0)
    - Math.min(needs.length ? 1.6 : 0.6, 0.13 * Math.log2(x.picked.open));
  for (const count of [...needs, undefined]) {
    const options: Active[] = [];
    // At most two candidates per domain, so geography (whose famous places always
    // yield a capital or border clue) doesn't crowd out the rest of the archive.
    const perDomain = new Map<string, number>();
    let best: Active | undefined;
    let tried = 0;
    for (const subject of order) {
      const domain = g.entities.get(subject)?.domain ?? '';
      if (!topic && (perDomain.get(domain) ?? 0) >= 2) continue;
      if (++tried > 72) break;
      const p = ask(g, run, subject, tier, `start:${subject}`, !!topic, count);
      if (!p) continue;
      const next = activeFrom(g, p, { n, subject, tier }, count);
      perDomain.set(domain, (perDomain.get(domain) ?? 0) + 1);
      options.push(next);
      if (!best || fit(next) < fit(best)) best = next;
      const fresh = !recent.has(promptKey(best.picked.question));
      if (options.length >= profile.openingSample * 2 && fresh && (best.picked.open >= 3 || profile.openingBreadth < 1)) break;
      if (options.length >= 48) break;
    }
    if (!best) continue;
    // Any opener nearly as good as the best will do: always taking the best fit
    // opened most runs on film or football, whose huge answer lists score highest.
    const miss = (x: Active) => Math.abs(x.picked.difficulty - tier.target);
    const good = options.filter((x) => fit(x) <= fit(best!) + OPENING_SLACK && miss(x) <= miss(best!) + OPENING_DIFFICULTY_SLACK);
    // A random domain among the good openers, then a random opener in it.
    const domains = [...new Set(good.map((x) => x.picked.domain))].sort();
    const domain = domains[Math.floor(rng() * domains.length)];
    const inDomain = good.filter((x) => x.picked.domain === domain);
    opening = inDomain[Math.floor(rng() * inDomain.length)];
    break;
  }
  if (opening) {
    run.used = [opening.subject];
    run.active = opening;
    run.usedQuestions = [opening.picked.question.id];
    run.usedPrompts = [promptKey(opening.picked.question)];
    return run;
  }
  throw new Error('No starter produced a question — check the dataset.');
}

export interface SubmitResult {
  run: Run;
  verdict: Verdict;
  /** Multiple-answer rounds: progress after an accepted answer. */
  progress?: { got: number; need: number };
}

export function submit(g: Graph, run: Run, input: string, ms: number): SubmitResult {
  const a = run.active;
  if (!a || run.over) return { run, verdict: { kind: 'empty' } };
  const verdict = judge(g, a.picked.question, input, new Set(run.used));
  if (verdict.kind === 'accept') return accept(g, run, verdict.id, input, ms, verdict.how);
  if (verdict.kind === 'wrong') return { run: end(g, run, 'wrong', input, verdict.id), verdict };
  return { run, verdict };
}

/** Credit `id` as the player's answer to the active question (also used for live-verified answers). */
export function accept(
  g: Graph, run: Run, id: string, typed: string, ms: number, how: AcceptHow, external?: Entity, linked: readonly string[] = [],
): SubmitResult {
  const a = run.active!;
  const verdict: Verdict = { kind: 'accept', id, how };
  const link: Link = {
    n: a.n,
    questionId: a.picked.question.id,
    text: a.prompt ?? a.picked.question.text,
    label: a.picked.question.label,
    subject: a.subject,
    answer: id,
    typed,
    ms,
    tier: a.tier.index,
    domain: (g.entities.get(id) ?? external)!.domain,
    difficulty: a.picked.difficulty,
    points: rarity(g, a.picked.question, id, external).points,
    ...(how === 'fuzzy' && { spellingCorrected: true }),
    ...(how === 'external' && { verified: 'external' as const }),
  };
  const next: Run = { ...run, chain: [...run.chain, link], used: [...run.used, id] };
  const got = [...(a.got ?? []), id];
  const need = a.need ?? 1;
  if (got.length < need) {
    return { run: { ...next, active: { ...a, got } }, verdict, progress: { got: got.length, need } };
  }
  const proof = how === 'external' && (!g.entities.has(id) || linked.length)
    ? { question: a.picked.question, linked } : undefined;
  const nextActive = advance(g, next, id, a.n + 1, proof);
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
  const used = next.used.includes(nextActive.subject) ? next.used : [...next.used, nextActive.subject];
  return {
    run: {
      ...next,
      used,
      active: nextActive,
      usedQuestions: [...next.usedQuestions, nextActive.picked.question.id],
      usedPrompts: [...(next.usedPrompts ?? []), promptKey(nextActive.picked.question)],
    },
    verdict,
    ...(need > 1 && { progress: { got: need, need } }),
  };
}

export function timeout(g: Graph, run: Run, typed: string): Run {
  if (!run.active || run.over) return run;
  return end(g, run, 'timeout', typed);
}

/** The player doesn't know: end the run here and show what would have counted. */
export function giveUp(g: Graph, run: Run, typed: string): Run {
  if (!run.active || run.over) return run;
  return end(g, run, 'gave_up', typed);
}

function end(g: Graph, run: Run, reason: 'wrong' | 'timeout' | 'gave_up', typed: string, wrongId?: string): Run {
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
      ...(a.need && { progress: { got: a.got?.length ?? 0, need: a.need } }),
      ...(a.prompt && { prompt: a.prompt }),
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
