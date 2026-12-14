import { easyEnough } from './easy';
import { CROWD, DIFFICULTIES, SELECTOR, crowdNeed, nearDomain, runTier, type Difficulty, type Tier } from '../config/difficulty';
import type { Graph } from '../graph/build';
import type { Domain, Entity } from '../graph/schema';
import { judge, type AcceptHow, type Verdict } from './matcher';
import { pluralPrompt } from './plural';
import { rarity } from './rarity';
import { easyAnchors, explain, extraQuestionsFor, questionsFor, type Question } from './questions';
import { hash, rngFrom, shuffle, type Rng } from './rng';
import { HOT_ANSWERS, HOT_MULT, LETTER_ROUNDS, offerFor, OVERTIME_ROUNDS, OVERTIME_SECONDS, PERK_EVERY, type PerkId } from './perks';
import { partnerFor, riskyPool, RISKY } from './routes';
import { MAX_LEVEL, multAt } from './score';
import { candidates, pickQuestion, promptKey, relFamily, type PickContext, type Picked } from './selector';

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
  /** Topic tile collected with this answer. Cosmetic only. */
  gold?: Domain;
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
  /** Mistakes left before the run ends. Missing on runs saved before lives: one mistake ends those. */
  lives?: number;
  /** The last life spent, for the screen to explain. Cleared by the next correct answer. */
  miss?: Miss;
  /** Wrong answers already paid for, as `clueId|answerId`: repeating one costs nothing. */
  paid?: string[];
  /** Perks waiting to be picked: no clue is chosen until one is. */
  offer?: PerkId[];
  /** Perks taken this run, in order. */
  perks?: PerkId[];
  /** Rounds of extra time, rounds of letter hints, and answers of Hot hand left. */
  overtime?: number;
  letters?: number;
  boost?: number;
  /** The answer is in; the next clue or fork is still being chosen (engine prepareNext). */
  pending?: boolean;
  /** While pending: the clue that proved a live-verified answer, so prepareNext can link from it. */
  proof?: VerifiedContext;
  fork?: Fork;
}

export interface Miss {
  reason: 'wrong' | 'timeout' | 'gave_up';
  /** What would have counted. */
  examples: string[];
}

/** Lives a Classic run starts with: Deathwish keeps the old one-mistake rule. */
export const livesFor = (difficulty?: Difficulty) => (difficulty === 'deathwish' ? 1 : 3);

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
  expandedVariety?: boolean;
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
  expandedVariety?: boolean;
  /** Legacy: the opening pool is now derived from the whole archive. */
  starters?: string[];
  /** Dev-only: begin at a later question number to inspect higher tiers. */
  startAt?: number;
  /** Free play (not Crazy): Classic rules with routes, Ricochet and a multiplier. */
  roguelike?: boolean;
  /** Challenge: open on this exact clue (hash = engine/rng hash of the question id, hex). */
  opening?: { subject: string; qhash: string; need?: number };
  /** Challenge id this run answers (engine/challenge.ts). Recent-prompt history is ignored. */
  challenge?: string;
}

/** Hex hash of a question id: identifies a clue without spelling out ids that contain the answer. */
export const clueHash = (questionId: string) => hash(questionId).toString(16);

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
  return pickQuestion(g, node, pickContext(g, run, tier, transitionRng(run, salt), allowDeadEnds, need, from));
}

/** The selector's view of a run: what has been used and what the recent chain looked like. */
export function pickContext(g: Graph, run: Run, tier: Tier, rng: Rng, allowDeadEnds = false, need?: number, from?: string): PickContext {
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
  return {
    used: touched,
    usedQuestions: new Set(run.usedQuestions),
    usedPrompts: new Set(run.usedPrompts ?? []),
    recentPrompts: run.recentPrompts,
    expandedVariety: run.expandedVariety,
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
    // Easy asks only what most people can answer. Daily and list rounds keep their own rules.
    easy: run.difficulty === 'relaxed' && run.mode === 'free' && !need && !(run as { lenient?: boolean }).lenient,
    topic: run.topic,
    allowDeadEnds,
    need,
    offline: run.mode === 'daily',
    rng,
  };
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

export interface VerifiedContext {
  question: Question;
  linked: readonly string[];
}

/** Unvisited subjects linked to an answer, closest first: sibling facts, fact neighbours, its own categories, their related topics. */
interface Ladder {
  visited: Set<string>;
  directional: string[];
  neighbors: string[];
  own: string[];
  related: string[];
}

function ladderOf(g: Graph, run: Run, from: string, verified?: VerifiedContext): Ladder {
  // Questions about the answer itself, plus "sibling" questions about what it belongs to:
  // Pelé → "Name a Brazilian footballer." They share the answer's own facts, so they link tightly.
  const visited = new Set([...run.used, ...run.chain.map((l) => l.subject)]);
  // A verified answer may have no local edges. The clue that proved it still
  // places it in a category or connects it to a known subject.
  const proof = verified?.question;
  const proofHub = proof?.rel === 'member_of' && proof.dir === 'inv' ? proof.subject
    : proof?.group ? g.hubs.find((id) => g.entities.get(id)?.noun === proof.group && !g.entities.get(id)?.tags.includes('merged'))
    : undefined;
  const proofNeighbors = proof && !proofHub ? factNeighbours(g, proof.subject) : [];
  const fresh = (id: string) => !visited.has(id);
  const memberships = [...hubsOf(g, from), ...(proofHub ? [proofHub] : [])];
  return {
    visited,
    directional: [...siblingSubjects(g, from), ...(verified?.linked ?? [])].filter(fresh),
    neighbors: [...factNeighbours(g, from), ...proofNeighbors].filter(fresh),
    own: memberships.filter(fresh),
    related: relatedHubs(g, memberships).filter(fresh),
  };
}

function advanceOnce(g: Graph, run: Run, from: string, n: number, verified?: VerifiedContext, need?: number, allowFresh = true): Active | null {
  const tier = runTier(n, run.difficulty);
  const base = (subject: string, extra: Partial<Active> = {}) => ({ n, subject, tier, ...extra });
  const { visited: visitedSubjects, neighbors, own, related, ...ladder } = ladderOf(g, run, from, verified);
  const rng = transitionRng(run, 'pivot');
  const fromDomain = g.entities.get(from)?.domain ?? run.chain.at(-1)?.domain ?? 'pop';
  const isNear = (id: string) => nearDomain(fromDomain, g.entities.get(id)!.domain);
  const directional = shuffle(transitionRng(run, 'sib'), ladder.directional);
  const linked = [...new Set([...directional, ...shuffle(rng, neighbors)])];

  // An explicit fact or a category the answer belongs to makes a readable link.
  // A same-domain question chosen after that ladder is a fresh topic.
  const stages = [
    [from, ...linked.slice(0, 5)],
    linked.slice(5, 24),
    shuffle(rng, own).slice(0, 12),
    shuffle(rng, related).slice(0, 12),
  ];
  const tolerance = DIFFICULTIES[run.difficulty ?? 'classic'].linkTolerance;
  // In regular play, sometimes check the new bank explicitly across the linked
  // stages. Otherwise an adequate ordinary clue in stage one hides most additions.
  // No fresh-topic jumps, weaker answer checking, or looser lookahead to force it.
  if (run.expandedVariety && transitionRng(run, `variety:${n}`)() < 0.55) {
    const known = new Set(run.recentPrompts);
    for (const [stage, nodes] of stages.slice(0, 3).entries()) {
      const ids = nodes.filter((id) => extraQuestionsFor(g, id, run.topic).length);
      if (!ids.length) continue;
      const ctx = pickContext(g, run, tier, transitionRng(run, `new-linked:${stage}`), false, need, from);
      const picked = pickQuestion(g, ids, {
        ...ctx, expansionOnly: true,
        admit: (q, _open, difficulty) => !known.has(promptKey(q)) && Math.abs(difficulty - tier.target) <= tolerance + 0.25,
      });
      if (picked) {
        const subject = picked.question.subject;
        return activeFrom(g, picked, base(subject, subject === from ? {} : { via: from }), need);
      }
    }
  }
  const previousRel = run.expandedVariety ? run.chain.at(-1)?.questionId.split('|')[1] : undefined;
  const previousFamily = previousRel === undefined ? undefined : relFamily(previousRel);
  let best: Active | null = null;
  let bestCost = Infinity;
  let bestStale = false;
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
      // Easy and single-topic runs have narrow pools, so a clue from a recent run is worth walking further to avoid.
      const stale = (run.difficulty === 'relaxed' || !!run.topic) && !!run.recentPrompts?.includes(promptKey(picked.question));
      const cost = distance + stage * 0.22 + (allowDeadEnds ? 0.35 : 0) + (stale ? 2 : 0);
      if (cost < bestCost) {
        best = active;
        bestCost = cost;
        bestStale = stale;
      }
      if (distance <= tolerance && !stale) {
        if (previousFamily && best && relFamily(best.picked.question.rel) === previousFamily) {
          for (const [altStage, nodes] of stages.slice(0, 3).entries()) {
            if (!nodes.length) continue;
            const ctx = pickContext(g, run, tier, transitionRng(run, `alternate-family:${altStage}`), false, need, from);
            const alt = pickQuestion(g, nodes, {
              ...ctx,
              admit: (q, _open, difficulty) => relFamily(q.rel) !== previousFamily
                && !(ctx.recentPrompts?.includes(promptKey(q)))
                && Math.abs(difficulty - tier.target) <= tolerance + 0.2,
            });
            if (alt) {
              const anchor = alt.question.subject;
              return activeFrom(g, alt, base(anchor, anchor === from ? {} : { via: from }), need);
            }
          }
        }
        return best;
      }
    }
  }
  // One topic on Easy runs out of linked clues quickly. Rather than ask last run's
  // again, jump to a written clue in the same topic that hasn't come up lately.
  if ((!best || bestStale) && allowFresh && run.expandedVariety && run.topic && run.difficulty === 'relaxed' && !need) {
    const known = new Set(run.recentPrompts);
    const ctx = pickContext(g, run, tier, transitionRng(run, 'quiz-jump'), true, need);
    const picked = pickQuestion(g, easyAnchors(g, run.topic).filter((id) => !visitedSubjects.has(id)), {
      ...ctx, expansionOnly: true, admit: (q) => !known.has(promptKey(q)),
    });
    if (picked) return activeFrom(g, picked, base(picked.question.subject, { via: from, topicPivot: true }), need);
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
  // A narrow topic can run out of easy clues: better a harder one than a dead end.
  if (!needs.length) return advanceOnce(g, run, from, n, proof) ?? (run.difficulty === 'relaxed' ? advanceOnce(g, { ...run, lenient: true } as Run, from, n, proof) : null);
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

const TOPIC_MEMORY = 12;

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
    // A topic's pool is small: remembering hundreds of clues would mark every one stale
    // and leave nothing to prefer, so only about the last run counts there.
    ...(opts.mode === 'free' && opts.recentPrompts?.length && !opts.challenge && !opts.opening
      && { recentPrompts: topic ? opts.recentPrompts.slice(-TOPIC_MEMORY) : opts.recentPrompts }),
    ...(opts.expandedVariety && opts.mode === 'free' && !crowd && !opts.challenge && !opts.opening && { expandedVariety: true }),
    active: null,
    ...(opts.mode === 'free' && !crowd && opts.roguelike && { classic: { level: 0, ricochetUsed: false, lives: livesFor(difficulty) } }),
    ...(opts.challenge && { challenge: opts.challenge }),
  };
  const n = opts.startAt ?? 1;
  const tier = runTier(n, difficulty);
  // A clue or subject the caller names is used as it is, easy or not.
  const lax = { ...run, lenient: true } as Run;
  const forced = opts.opening && forcedOpening(g, lax, opts.opening, n, tier);
  if (forced) return install(run, forced);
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
  // Easy looks for an easy opener first; a topic with none still has to start somewhere.
  const asking = difficulty !== 'relaxed' ? [run] : opts.starters?.length ? [lax] : [run, lax];
  for (const [asker, count] of asking.flatMap((a) => [...needs, undefined].map((c) => [a, c] as const))) {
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
      const p = ask(g, asker, subject, tier, `start:${subject}`, !!topic, count);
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

/** The exact opening clue a challenge names, built as startRun would have built it; undefined if the archive no longer has it. */
function forcedOpening(g: Graph, run: Run, opening: NonNullable<StartOptions['opening']>, n: number, tier: Tier): Active | undefined {
  const q = questionsFor(g, opening.subject).find((x) => clueHash(x.id) === opening.qhash)
    ?? extraQuestionsFor(g, opening.subject).find((x) => clueHash(x.id) === opening.qhash);
  if (!q) return undefined;
  for (const allowDeadEnds of [!!run.topic, true]) {
    const ctx = { ...pickContext(g, run, tier, rngFrom('opening'), allowDeadEnds, opening.need), expandedVariety: !!q.explanation, prefilter: (x: Question) => x.id === q.id };
    const p = candidates(g, opening.subject, ctx)[0];
    if (p) return activeFrom(g, p, { n, subject: opening.subject, tier }, opening.need);
  }
  return undefined;
}

/** Make `next` the active clue and record it as used. */
function install(run: Run, next: Active): Run {
  return {
    ...run,
    used: run.used.includes(next.subject) ? run.used : [...run.used, next.subject],
    active: next,
    usedQuestions: [...run.usedQuestions, next.picked.question.id],
    usedPrompts: [...(run.usedPrompts ?? []), promptKey(next.picked.question)],
  };
}

export interface SubmitResult {
  run: Run;
  verdict: Verdict;
  /** Multiple-answer rounds: progress after an accepted answer. */
  progress?: { got: number; need: number };
  /** A wrong answer that cost a life instead of ending the run. */
  lifeLost?: boolean;
}

export function submit(g: Graph, run: Run, input: string, ms: number): SubmitResult {
  const a = run.active;
  if (!a || run.over) return { run, verdict: { kind: 'empty' } };
  const verdict = judge(g, a.picked.question, input, new Set(run.used));
  if (verdict.kind === 'accept') return accept(g, run, verdict.id, input, ms, verdict.how);
  if (verdict.kind === 'wrong') {
    if (!canSpendLife(run)) return { run: end(g, run, 'wrong', input, verdict.id), verdict };
    const paid = `${a.picked.question.id}|${verdict.id}`;
    if (run.classic!.paid?.includes(paid)) return { run, verdict };
    const spent = spendLife(g, run, 'wrong');
    // Same clue, same clock, but the Risky bonus is gone with the life.
    const { route: _route, ...kept } = a;
    return { run: { ...spent, active: { ...kept, mult: 1 }, classic: { ...spent.classic!, paid: [...(spent.classic!.paid ?? []), paid] } }, verdict, lifeLost: true };
  }
  return { run, verdict };
}

/** Credit `id` as the player's answer to the active question (also used for live-verified answers). */
export function accept(
  g: Graph, run: Run, id: string, typed: string, ms: number, how: AcceptHow, external?: Entity, linked: readonly string[] = [],
): SubmitResult {
  const a = run.active!;
  const verdict: Verdict = { kind: 'accept', id, how };
  const points = rarity(g, a.picked.question, id, external).points;
  const boost = run.classic?.boost ?? 0;
  const mult = boost ? Math.max(a.mult ?? 1, HOT_MULT) : a.mult ?? 1;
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
    points,
    ...(how === 'fuzzy' && { spellingCorrected: true }),
    ...(how === 'external' && { verified: 'external' as const }),
    ...(run.classic && { ...(a.route && { route: a.route }), mult, scored: Math.round(points * mult) }),
  };
  const next: Run = {
    ...run, chain: [...run.chain, link], used: [...run.used, id],
    ...(boost && { classic: { ...run.classic!, boost: boost - 1 } }),
  };
  const got = [...(a.got ?? []), id];
  const need = a.need ?? 1;
  if (got.length < need) {
    return { run: { ...next, active: { ...a, got } }, verdict, progress: { got: got.length, need } };
  }
  // An answer with no edges of its own (live-verified, or an approved new answer) links through the clue that accepted it.
  const edgeless = !g.out.get(id)?.length && !g.in.get(id)?.length;
  const proof = edgeless || (how === 'external' && linked.length) ? { question: a.picked.question, linked } : undefined;
  const done = need > 1 ? { progress: { got: need, need } } : {};
  if (next.classic) {
    // Classic stops here: prepareNext picks the next clue or fork once the reward has painted.
    const { miss: _miss, paid: _paid, fork: _fork, ...kept } = next.classic;
    const level = a.route === 'risky' ? Math.min(MAX_LEVEL, next.classic.level + 1) : next.classic.level;
    const classic: ClassicState = {
      ...kept, level, pending: true, ...(proof && { proof }),
      ...(kept.overtime && { overtime: kept.overtime - 1 }),
      ...(kept.letters && { letters: kept.letters - 1 }),
    };
    if (a.n % PERK_EVERY === 0) classic.offer = offerFor(transitionRng(next, 'perk'), classic);
    return { run: { ...next, active: null, classic }, verdict, ...done };
  }
  const nextActive = advance(g, next, id, a.n + 1, proof);
  if (!nextActive) return { run: exhausted(next, a.tier.index), verdict };
  return { run: install(next, nextActive), verdict, ...done };
}

function exhausted(run: Run, tier: number): Run {
  return { ...run, active: null, over: { reason: 'exhausted', examples: [], explanation: 'The archive ran out of connections.', tier } };
}

/* ---------- Classic: routes and Ricochet ---------- */

/** No clue on screen: the answer is in and the next clue or fork is not yet installed. */
export const isPending = (run: Run) => !!run.classic?.pending && !run.active && !run.over;

/**
 * Classic, after an accepted round: compute the next clue and, when the graph has two
 * genuinely linked follow-ups that make a fair pair, offer both as a fork. Without a
 * fork the normal next clue is installed directly. A no-op in any other state.
 */
export function prepareNext(g: Graph, run: Run): Run {
  const last = run.chain.at(-1);
  if (!run.classic || !isPending(run) || !last || run.classic.offer) return run;
  const { pending: _pending, proof, fork: _fork, ...classic } = run.classic;
  const settled: Run = { ...run, classic };
  const next = advance(g, run, last.answer, last.n + 1, proof);
  if (!next) return exhausted(settled, last.tier);
  const pair = forkFor(g, run, next, last.answer, proof);
  if (!pair) return install(settled, next);
  const fork: Fork = {
    n: next.n,
    from: last.answer,
    safe: { ...pair.safe, route: 'safe', mult: 1 },
    risky: { ...pair.risky, route: 'risky', mult: multAt(classic.level + 1) },
  };
  return { ...settled, classic: { ...classic, fork } };
}

/** Classic: install the chosen side of the fork. Safe scores ×1 and keeps the level; Risky plays at the next multiplier. */
export function chooseRoute(_g: Graph, run: Run, choice: 'safe' | 'risky'): Run {
  const fork = run.classic?.fork;
  if (!fork || run.active || run.over) return run;
  const { fork: _fork, ...classic } = run.classic!;
  return install({ ...run, classic }, fork[choice]);
}

/** Classic: take one of the perks on offer. The next clue is still to be prepared. */
export function choosePerk(run: Run, id: PerkId): Run {
  const state = run.classic;
  if (!state?.offer?.includes(id) || run.over) return run;
  const { offer: _offer, ...classic } = state;
  const taken: ClassicState = { ...classic, perks: [...(classic.perks ?? []), id] };
  if (id === 'life') taken.lives = (classic.lives ?? 1) + 1;
  if (id === 'reload') taken.ricochetUsed = false;
  if (id === 'overtime') taken.overtime = OVERTIME_ROUNDS;
  if (id === 'letter') taken.letters = LETTER_ROUNDS;
  if (id === 'hot') taken.boost = HOT_ANSWERS;
  return { ...run, classic: taken };
}

/** The clock for the clue on screen, Overtime included. */
export function clueSeconds(run: Run, active: Pick<Active, 'tier' | 'need'>): number {
  return roundSeconds(active.tier, active.need, run.crowd) + (run.classic?.overtime ? OVERTIME_SECONDS : 0);
}

/** First letter: how the best-known open answer starts. */
export function letterHint(g: Graph, run: Run): string | null {
  const a = run.active;
  if (!a || !run.classic?.letters) return null;
  const [best] = examplesFor(g, run, a.picked.question);
  return best ? g.entities.get(best)!.name.charAt(0).toUpperCase() : null;
}

/** Server and scripts: settle a pending Classic round, taking the first perk and the safe clue. */
export function advanceNow(g: Graph, run: Run): Run {
  const ready = run.classic?.offer ? choosePerk(run, run.classic.offer[0]) : run;
  return chooseRoute(g, prepareNext(g, ready), 'safe');
}

/** How many linked subjects the fork search inspects, and how many other Safe clues it verifies. */
const FORK_NODES = 12;
const SAFE_TRIES = 6;

/**
 * Safe and Risky sides for the round after `from`, or null. The normal pick `next` is
 * Safe when it is linked and has a partner; otherwise another linked clue near the
 * tier's target may be Safe. Candidates are enumerated once, with a one-step
 * lookahead, and serve both sides (exported for scripts/audit/route-bench.ts).
 */
export function forkFor(g: Graph, run: Run, next: Active, from: string, proof?: VerifiedContext): { safe: Active; risky: Active } | null {
  const ladder = ladderOf(g, run, from, proof);
  const rng = transitionRng(run, 'risky');
  const near = [...new Set([...shuffle(rng, ladder.directional), ...shuffle(rng, ladder.neighbors)])];
  const own = shuffle(rng, ladder.own);
  // The answer itself, then linked facts and own categories in turn. Never related topics or fresh ones.
  const nodes = [from];
  for (let i = 0; nodes.length < FORK_NODES && (i < near.length || i < own.length); i++) {
    if (i < near.length) nodes.push(near[i]);
    if (i < own.length && nodes.length < FORK_NODES) nodes.push(own[i]);
  }
  const { tier, need, n } = next;
  const ctx = pickContext(g, run, tier, rng, false, need, from);
  // On Easy only Safe has to be easy: Risky is the harder clue the player asks for.
  const pool = nodes.flatMap((id) => candidates(g, id, { ...ctx, shallow: true, easy: false }));
  const risky = riskyPool(g, pool);
  const side = (p: Picked) => {
    const subject = p.question.subject;
    return activeFrom(g, p, { n, subject, tier, ...(subject !== from && { via: from }) }, need);
  };
  const linked = !next.topicPivot && (next.subject === from || nodes.includes(next.subject)
    || [...ladder.directional, ...ladder.neighbors, ...ladder.own].includes(next.subject));
  if (linked) {
    const partner = partnerFor(next.picked, risky, ctx.used, tier.target, rng);
    if (partner) return { safe: next, risky: side(partner) };
  }
  // Another ordinary linked clue near the target, closest first, with a full lookahead before it is used.
  const recent = new Set(run.recentPrompts);
  const band = (p: Picked) => Math.round(Math.abs(p.difficulty - tier.target) * 5);
  const oldFamily = run.expandedVariety && ctx.lastRel ? relFamily(ctx.lastRel) : undefined;
  const options = shuffle(rng, pool.filter((p) => Math.abs(p.difficulty - tier.target) <= RISKY.safeWindow
    && (!oldFamily || relFamily(next.picked.question.rel) === oldFamily || relFamily(p.question.rel) !== oldFamily)
    && (!ctx.easy || easyEnough(g, p.question, !!run.topic))
    && !recent.has(promptKey(p.question)) && p.question.id !== next.picked.question.id))
    .sort((a, b) => band(a) - band(b));
  let tries = 0;
  for (const option of options) {
    const partner = partnerFor(option, risky, ctx.used, tier.target, rng);
    if (!partner) continue;
    if (++tries > SAFE_TRIES) break;
    const id = option.question.id;
    const full = candidates(g, option.question.subject, { ...ctx, prefilter: (q) => q.id === id })[0];
    if (full) return { safe: side(full), risky: side(partner) };
  }
  return null;
}

/** Classic: can the player spend Ricochet now? Cheap enough for every render. */
export function canRicochet(run: Run): boolean {
  const a = run.active;
  return !!run.classic && !run.classic.ricochetUsed && !run.over && run.chain.length > 0 && !!a && !a.got?.length;
}

export interface RicochetResult {
  run: Run;
  ok: boolean;
  reason?: 'unavailable' | 'no-branch';
}

/**
 * Classic, once per run: swap the clue on screen for a different branch from the last
 * answer. Keeps the chain and score, resets the multiplier. Never a fresh topic: only
 * subjects genuinely linked to the answer. Not consumed when there is no such branch.
 */
export function ricochet(g: Graph, run: Run): RicochetResult {
  if (!canRicochet(run)) return { run, ok: false, reason: 'unavailable' };
  const next = branch(g, run, 'ricochet');
  if (!next) return { run, ok: false, reason: 'no-branch' };
  return { run: install({ ...run, classic: { ...run.classic!, level: 0, ricochetUsed: true } }, next), ok: true };
}

/** A different clue for the round on screen, linked to the last answer (to the clue's own subject on the opener). */
function branch(g: Graph, run: Run, salt: string): Active | null {
  const a = run.active!;
  const last = run.chain.at(-1);
  const from = last?.answer ?? a.subject;
  const proofQuestion = !last || g.entities.has(from) ? undefined : questionsFor(g, last.subject).find((q) => q.id === last.questionId);
  const ladder = ladderOf(g, run, from, proofQuestion && { question: proofQuestion, linked: [] });
  // Each clue branches its own way, so a second miss in a round isn't handed the first one's reroll.
  const rng = transitionRng(run, salt === 'ricochet' ? salt : `${salt}:${a.picked.question.id}`);
  const linked = [...new Set([...shuffle(rng, ladder.directional), ...shuffle(rng, ladder.neighbors)])].slice(0, 12);
  // Another subject first; the answer itself only when nothing else links.
  const stages = [[...linked, ...shuffle(rng, ladder.own).slice(0, 6)], [from]];
  for (const allowDeadEnds of [false, true]) {
    for (const ids of stages) {
      if (!ids.length) continue;
      const picked = ask(g, run, ids, a.tier, `${salt}:${ids[0]}`, allowDeadEnds, a.need, from);
      if (!picked) continue;
      const subject = picked.question.subject;
      return activeFrom(g, picked, { n: a.n, subject, tier: a.tier, ...(subject !== from && { via: from }), route: 'ricochet', mult: 1 }, a.need);
    }
  }
  return null;
}

/* ---------- lives ---------- */

const canSpendLife = (run: Run) => (run.classic?.lives ?? 1) > 1;

function spendLife(g: Graph, run: Run, reason: Miss['reason']): Run {
  const miss = { reason, examples: examplesFor(g, run, run.active!.picked.question) };
  return { ...run, classic: { ...run.classic!, lives: run.classic!.lives! - 1, level: 0, miss } };
}

/**
 * Time up or skipped with lives to spare: pay one and move to another clue. A clue with
 * no linked branch moves on to any other clue the chain can reach; none at all ends the run.
 */
function missClue(g: Graph, run: Run, reason: 'timeout' | 'gave_up', typed: string): Run {
  if (!canSpendLife(run)) return end(g, run, reason, typed);
  const a = run.active!;
  const found = branch(g, run, 'miss') ?? advance(g, run, run.chain.at(-1)?.answer ?? a.subject, a.n);
  if (!found) return end(g, run, reason, typed);
  // A replacement is not a Ricochet, and carries no Risky bonus.
  const { route: _route, ...next } = found;
  return install(spendLife(g, run, reason), { ...next, mult: 1 });
}

export function timeout(g: Graph, run: Run, typed: string): Run {
  if (!run.active || run.over) return run;
  return missClue(g, run, 'timeout', typed);
}

/** The player doesn't know: end the run here and show what would have counted. */
export function giveUp(g: Graph, run: Run, typed: string): Run {
  if (!run.active || run.over) return run;
  return missClue(g, run, 'gave_up', typed);
}

/** The best-known answers still open: what would have counted. */
function examplesFor(g: Graph, run: Run, q: Question): string[] {
  const used = new Set(run.used);
  const pool = q.answers.filter((id) => !used.has(id));
  return (pool.length ? pool : q.answers)
    .slice()
    .sort((x, y) => g.entities.get(y)!.fame - g.entities.get(x)!.fame || (x < y ? -1 : 1))
    .slice(0, 4);
}

function end(g: Graph, run: Run, reason: 'wrong' | 'timeout' | 'gave_up', typed: string, wrongId?: string): Run {
  const a = run.active!;
  const q = a.picked.question;
  const birthplace = wrongId && q.rel === 'born_city' && q.dir === 'inv'
    ? questionsFor(g, wrongId).find((candidate) => candidate.rel === 'born_city' && candidate.dir === 'fwd' && candidate.answers.length === 1)
    : undefined;
  const examples = examplesFor(g, run, q);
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
