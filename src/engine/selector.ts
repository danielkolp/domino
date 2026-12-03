import { DIFFICULTY, SELECTOR, type Tier } from '../config/difficulty';
import type { Graph } from '../graph/build';
import type { Domain } from '../graph/schema';
import { classRule } from '../graph/class-rules';
import { HUB_CLASSES } from '../graph/data/qids';
import { key, words } from './normalize';
import { multiText } from './plural';
import { questionsFor, type Question } from './questions';
import type { Rng } from './rng';

export interface PickContext {
  used: ReadonlySet<string>;
  usedQuestions: ReadonlySet<string>;
  recentDomains: Domain[];
  lastRel?: string;
  /** How many times each relation has been asked this run. */
  relCounts?: ReadonlyMap<string, number>;
  tier: Tier;
  topic?: Domain;
  allowDeadEnds?: boolean;
  /** Entities adjacent to earlier chain nodes: answering into them circles back. */
  ring?: ReadonlySet<string>;
  /** Question ids from recent runs (cross-run variety). */
  avoid?: ReadonlySet<string>;
  /** Crowd answers: only questions that can ask for this many different answers at once. */
  crowd?: number;
  rng: Rng;
}

export interface Picked {
  question: Question;
  difficulty: number;
  /** Open answers preferred by lookahead, or all open answers when a pivot is available. */
  viable: string[];
  domain: Domain;
  /**
   * How close the next step can get to the target: distance from the target to the
   * best-fitting question at each viable answer, weighted towards well-known answers
   * (the ones players actually type).
   */
  nextFit?: number;
  /** How many viable answers an ordinary player might know (fame ≥ 3). */
  famous: number;
  /** Share of viable answers that sit next to already-visited topics. */
  backFrac: number;
}

/**
 * Relations that walk the same edge shape count as one family for fatigue
 * (born_city and born_country alternate person ↔ place endlessly otherwise).
 */
export function relFamily(rel: string): string {
  return rel.replace(/_(city|country)$/, '');
}

// A null group marks wording that points to incompatible answer sets.
const repeatedPrompts = new WeakMap<Graph, Map<string, Question[] | null>>();

function promptKey(q: Question): string {
  // Ignore display-only italics. Preserve symbols that distinguish C from C++.
  return q.text.replace(/\*/g, '').toLowerCase().trim();
}

function promptGroups(g: Graph): Map<string, Question[] | null> {
  const cached = repeatedPrompts.get(g);
  if (cached) return cached;
  const first = new Map<string, Question>();
  const repeated = new Map<string, Question[] | null>();
  for (const id of g.entities.keys()) {
    for (const q of questionsFor(g, id)) {
      const prompt = promptKey(q);
      const original = first.get(prompt);
      if (!original) {
        first.set(prompt, q);
        continue;
      }
      const group = repeated.get(prompt);
      if (group === null) continue;
      if (q.answers.length !== original.answers.length || q.answers.some((a) => !original.answers.includes(a))) {
        repeated.set(prompt, null);
      } else if (group) {
        group.push(q);
      } else {
        repeated.set(prompt, [original, q]);
      }
    }
  }
  repeatedPrompts.set(g, repeated);
  return repeated;
}

/** Is the answer's whole name sitting in the question ("Who directed *Dune*?" → Dune)? */
const nameWords = new Map<string, string>();
function namedInText(g: Graph, id: string, text: string): boolean {
  let name = nameWords.get(id);
  if (name === undefined) {
    const e = g.entities.get(id);
    name = e ? words(e.name).join(' ') : '';
    nameWords.set(id, name);
  }
  return name.length >= 4 && text.includes(name) && ` ${text} `.includes(` ${name} `);
}

const sharedNames = new WeakMap<Question, Set<string>>();

function ambiguousNames(g: Graph, q: Question): Set<string> {
  const cached = sharedNames.get(q);
  if (cached) return cached;
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const id of q.answers) {
    const name = key(g.entities.get(id)!.name);
    if (seen.has(name)) shared.add(name);
    seen.add(name);
  }
  sharedNames.set(q, shared);
  return shared;
}

function availableAnswers(
  g: Graph,
  q: Question,
  used: ReadonlySet<string>,
  usedQuestions?: ReadonlySet<string>,
): string[] {
  if (usedQuestions?.has(q.id)) return [];
  const group = promptGroups(g).get(promptKey(q));
  if (group === null || group?.some((other) => other.subject === q.subject && usedQuestions?.has(other.id))) return [];
  const text = words(q.text.replace(/\*/g, '')).join(' ');
  const open = q.answers.filter((a) => a !== q.subject && !used.has(a) && !namedInText(g, a, text));
  // The generated "Name …" templates explicitly ask for an example. With a
  // direct clue such as "Who founded X?", don't demand a less obvious answer
  // after taking away one of the answers that the wording points to.
  if (open.length < q.answers.length && !q.text.startsWith('Name ')) return [];
  const shared = ambiguousNames(g, q);
  return shared.size ? open.filter((id) => !shared.has(key(g.entities.get(id)!.name))) : open;
}

/** Does `node` have at least one question with an answer outside `used`? */
export function hasContinuation(
  g: Graph,
  node: string,
  used: ReadonlySet<string>,
  usedQuestions?: ReadonlySet<string>,
  topic?: Domain,
): boolean {
  for (const q of questionsFor(g, node, topic)) {
    // The answer must itself be askable, or the chain would have to pivot.
    if (availableAnswers(g, q, used, usedQuestions).some((a) => questionsFor(g, a, topic).length > 0)) return true;
  }
  return false;
}

/** Fame-weighted size of an answer set: roughly how many answers a player could think of. */
export function recallPool(g: Graph, answers: readonly string[]): number {
  let w = 0;
  for (const id of answers) w += DIFFICULTY.fameWeight[g.entities.get(id)!.fame] ?? 0;
  return w;
}

/**
 * Difficulty of a concrete question on a 1–6 scale: how hard it is to produce
 * any correct answer. Famous answers and subjects are easy, obscure ones are
 * hard, a big pool of well-known answers is forgiving, and a question that
 * stacks two conditions is harder than either alone.
 */
export function difficultyOf(g: Graph, q: Question, viable: string[]): number {
  const subj = g.entities.get(q.subject)!;
  const answers = q.answers.length ? q.answers : viable;
  const maxFame = Math.max(...answers.map((id) => g.entities.get(id)!.fame));
  // For "Name a …" bank questions the subject is the category itself, so an obscure category weighs more.
  const category = q.rel === 'member_of' && q.dir === 'inv' ? g.entities.get(q.via ?? q.subject)! : undefined;
  let d = q.base + DIFFICULTY.answerObscurity * (5 - maxFame);
  d += category ? DIFFICULTY.categoryObscurity * (5 - category.fame) : DIFFICULTY.subjectObscurity * (5 - subj.fame);
  const best = DIFFICULTY.fameWeight[maxFame] || DIFFICULTY.fameWeight[1];
  d -= Math.min(DIFFICULTY.maxBreadth, DIFFICULTY.breadth * Math.log2(Math.max(1, recallPool(g, answers) / best)));
  if (q.group) d += DIFFICULTY.conjunction;
  // Name leakage ("Who founded Porsche?") makes a question easier.
  const sk = key(subj.name);
  const leaks = answers.some((id) => {
    const ak = key(g.entities.get(id)!.name);
    return ak.length > 3 && sk.length > 3 && (sk.includes(ak) || ak.includes(sk));
  });
  if (leaks) d -= DIFFICULTY.leakDiscount;
  return Math.max(1, Math.min(6, d));
}

function dominantDomain(g: Graph, q: Question, viable: string[]): Domain {
  const counts = new Map<Domain, number>();
  for (const id of viable) {
    const d = g.entities.get(id)!.domain;
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  let best: Domain = q.domain ?? g.entities.get(viable[0])!.domain;
  let n = -1;
  for (const [d, c] of counts) if (c > n) [best, n] = [d, c];
  return best;
}

/** A read-only view of `base` with one extra member, without copying. */
function plus(base: ReadonlySet<string>, extra: string): ReadonlySet<string> {
  return { has: (x: string) => x === extra || base.has(x) } as ReadonlySet<string>;
}

/**
 * Would `candidates(g, node, …)` find anything? Some unused question about
 * `node` must have an open answer that can itself continue.
 */
export function canAsk(
  g: Graph,
  node: string,
  used: ReadonlySet<string>,
  usedQuestions: ReadonlySet<string>,
  topic?: Domain,
): boolean {
  for (const q of questionsFor(g, node, topic)) {
    for (const b of availableAnswers(g, q, used, usedQuestions)) {
      if (hasContinuation(g, b, plus(used, b), usedQuestions, topic)) return true;
    }
  }
  return false;
}

const nodeDiffs = new WeakMap<Graph, Map<string, number[]>>();
/** Difficulties of every question the archive can ask about `node` (static; ignores what is used). */
function difficultiesAt(g: Graph, node: string, topic?: Domain): number[] {
  let m = nodeDiffs.get(g);
  if (!m) nodeDiffs.set(g, (m = new Map()));
  const cacheKey = topic ? `${topic}|${node}` : node;
  let ds = m.get(cacheKey);
  if (!ds) {
    const prompts = promptGroups(g);
    ds = questionsFor(g, node, topic)
      .filter((q) => prompts.get(promptKey(q)) !== null)
      .map((q) => difficultyOf(g, q, q.answers));
    m.set(cacheKey, ds);
  }
  return ds;
}

/** Hardest question the archive can ask about `node` (static; ignores what is used). */
export function nodeCeiling(g: Graph, node: string, topic?: Domain): number {
  return Math.max(1, ...difficultiesAt(g, node, topic));
}

/** Distance from `target` to the closest question the archive can ask about `node`. */
function nodeFit(g: Graph, node: string, target: number, topic?: Domain): number {
  let best = 5;
  for (const d of difficultiesAt(g, node, topic)) best = Math.min(best, Math.abs(d - target));
  return best;
}

/**
 * Can this question ask for `need` different answers ("Name 20 women.")? It must
 * pluralise, and the archive must hold enough answers or Wikidata must be able
 * to check any member of the bank.
 */
export function crowdable(g: Graph, p: Picked, need: number): boolean {
  const q = p.question;
  if (q.dir === 'edge' || q.dir === 'edgeInv' || !multiText(q.text, need)) return false;
  if (p.viable.length >= need) return true;
  if (q.rel !== 'member_of' || q.dir !== 'inv' || q.closed) return false;
  const hub = g.entities.get(q.via ?? q.subject);
  // Wikidata knows more members than the archive, but not ten times more that anyone could name.
  return !!hub && (!!classRule(hub.noun) || !!HUB_CLASSES[hub.id]?.length) && p.viable.length * 2 >= need;
}

/** Does a pick sit inside the difficulty mode's band for this tier? */
export function inBand(p: Picked, tier: Tier): boolean {
  if (!tier.band) return true;
  const [below, above] = tier.band;
  return p.difficulty >= tier.target - below && p.difficulty <= tier.target + above;
}

export function candidates(g: Graph, node: string, ctx: PickContext): Picked[] {
  const res: Picked[] = [];
  const usedPlus = new Set(ctx.used);
  usedPlus.add(node);
  for (const q of questionsFor(g, node, ctx.topic)) {
    const open = availableAnswers(g, q, usedPlus, ctx.usedQuestions);
    if (open.length === 0) continue;
    // Lookahead: an answer is viable only if the next step can be asked *about it*
    // (so the chain doesn't have to pivot through a neighbour).
    const viable = ctx.allowDeadEnds ? open : open.filter((a) => canAsk(g, a, plus(usedPlus, a), ctx.usedQuestions, ctx.topic));
    if (viable.length === 0) continue;
    const famous = viable.filter((a) => g.entities.get(a)!.fame >= 3).length;
    const backFrac = ctx.ring ? viable.filter((a) => ctx.ring!.has(a)).length / viable.length : 0;
    let fit = 0;
    let weight = 0;
    for (const a of viable) {
      const w = DIFFICULTY.fameWeight[g.entities.get(a)!.fame] || DIFFICULTY.fameWeight[1];
      fit += w * nodeFit(g, a, ctx.tier.target, ctx.topic);
      weight += w;
    }
    res.push({
      question: q,
      famous,
      backFrac,
      viable,
      difficulty: difficultyOf(g, q, viable),
      domain: dominantDomain(g, q, viable),
      nextFit: fit / weight,
    });
  }
  return res;
}

export function score(p: Picked, ctx: PickContext): number {
  const t = ctx.tier.target;
  // Later tiers care more about hitting the target than about variety.
  const fit = SELECTOR.fit * (1 + SELECTOR.fitRamp * (ctx.tier.index / 5));
  let s = -fit * Math.abs(p.difficulty - t);
  if (p.difficulty < t - 1.2) s -= SELECTOR.tooEasy * (t - 1.2 - p.difficulty);
  const [d1, d2] = ctx.recentDomains;
  if (d1 && p.domain !== d1) s += SELECTOR.domainShift;
  if (d1 && d2 && p.domain === d1 && p.domain === d2) s -= SELECTOR.domainRepeat;
  const fam = relFamily(p.question.rel);
  if (ctx.lastRel && fam === relFamily(ctx.lastRel)) s -= SELECTOR.relRepeat;
  // Fatigue: relation families asked often lately lose appeal, so the chain keeps changing shape.
  let n = 0;
  for (const [rel, c] of ctx.relCounts ?? []) if (relFamily(rel) === fam) n += c;
  s -= SELECTOR.relFatigue * n;
  // Prefer answers that lead somewhere the next question can still fit the
  // mode: easy material on Easy, harder material as Hard climbs.
  s -= SELECTOR.lookFit * (p.nextFit ?? 0);
  // Single-record lookups ("In which city was X born?") test memory, not recall.
  if (/^(born|died)_/.test(p.question.rel)) {
    s -= p.question.dir === 'fwd' || p.question.dir === 'edge' ? SELECTOR.birthLookup : SELECTOR.birthLookup / 2;
  }
  // A question must be brainstormable: someone should be able to name *an* answer.
  if (p.famous === 0) s -= SELECTOR.noFamous;
  else if (p.famous === 1 && p.viable.length <= 2) s -= SELECTOR.fewFamous;
  // Don't wander back into a cluster of topics already covered this run.
  s -= SELECTOR.loopBack * p.backFrac;
  if (ctx.avoid?.has(p.question.id)) s -= SELECTOR.seenBefore;
  // Hand-written edge questions are the archive's best material — but they are single-answer
  // and often obscure, so early on prefer open "Name a …" questions a player can brainstorm.
  const authored = p.question.dir === 'edge' || p.question.dir === 'edgeInv';
  if (authored && ctx.tier.index >= 2) s += SELECTOR.curatedBonus;
  if (ctx.tier.index <= 1 && p.question.answers.length === 1) s -= SELECTOR.singleAnswerEarly;
  s += SELECTOR.brainstorm * Math.min(4, p.famous);
  // Crowds: prefer banks with at least as many well-known answers as the question asks for.
  if (ctx.crowd) s -= SELECTOR.crowdShort * Math.max(0, ctx.crowd - p.famous) / ctx.crowd;
  return s;
}

export function pickQuestion(g: Graph, node: string, ctx: PickContext): Picked | null {
  const found = candidates(g, node, ctx);
  const all = ctx.crowd ? found.filter((c) => crowdable(g, c, ctx.crowd!)) : found;
  if (all.length === 0) return null;
  // The difficulty mode is a hard preference: stay inside its band whenever this node allows it.
  const fitting = all.filter((c) => inBand(c, ctx.tier));
  const cands = fitting.length ? fitting : all;
  // Stable order first so the seeded jitter sequence is reproducible.
  cands.sort((x, y) => (x.question.id < y.question.id ? -1 : 1));
  const scored = cands
    .map((c) => ({ c, s: score(c, ctx) + (ctx.rng() - 0.5) * SELECTOR.jitter }))
    .sort((x, y) => y.s - x.s);
  const top = scored.slice(0, SELECTOR.topWeights.length);
  const weights = SELECTOR.topWeights.slice(0, top.length);
  const total = weights.reduce((acc, w) => acc + w, 0);
  let r = ctx.rng() * total;
  for (let i = 0; i < top.length; i++) {
    r -= weights[i];
    if (r <= 0) return top[i].c;
  }
  return top[0].c;
}
