import { DIFFICULTY, SELECTOR, type Tier } from '../config/difficulty';
import type { Graph } from '../graph/build';
import type { Domain } from '../graph/schema';
import { key } from './normalize';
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
  rng: Rng;
}

export interface Picked {
  question: Question;
  difficulty: number;
  /** Open answers preferred by lookahead, or all open answers when a pivot is available. */
  viable: string[];
  domain: Domain;
  /** Mean hardest-question difficulty at the viable answers: how hard the *next* step can get. */
  nextCeiling?: number;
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

function availableAnswers(
  g: Graph,
  q: Question,
  used: ReadonlySet<string>,
  usedQuestions?: ReadonlySet<string>,
): string[] {
  if (usedQuestions?.has(q.id)) return [];
  const group = promptGroups(g).get(promptKey(q));
  if (group === null || group?.some((other) => other.subject === q.subject && usedQuestions?.has(other.id))) return [];
  const open = q.answers.filter((a) => a !== q.subject && !used.has(a));
  // The generated "Name …" templates explicitly ask for an example. With a
  // direct clue such as "Who founded X?", don't demand a less obvious answer
  // after taking away one of the answers that the wording points to.
  return open.length < q.answers.length && !q.text.startsWith('Name ') ? [] : open;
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

/**
 * Difficulty of a concrete question on a 1–6 scale.
 * Emerges from the graph: famous answers and subjects are easy, obscure ones
 * are hard, and large answer sets are forgiving.
 */
export function difficultyOf(g: Graph, q: Question, viable: string[]): number {
  const subj = g.entities.get(q.subject)!;
  const answers = q.answers.length ? q.answers : viable;
  const maxFame = Math.max(...answers.map((id) => g.entities.get(id)!.fame));
  let d = q.base + DIFFICULTY.answerObscurity * (5 - maxFame) + DIFFICULTY.subjectObscurity * (5 - subj.fame);
  d -= Math.min(DIFFICULTY.maxSetDiscount, DIFFICULTY.setDiscount * Math.log2(answers.length));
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

const ceilings = new WeakMap<Graph, Map<string, number>>();
/** Hardest question the archive can ask about `node` (static; ignores what is used). */
export function nodeCeiling(g: Graph, node: string, topic?: Domain): number {
  let m = ceilings.get(g);
  if (!m) ceilings.set(g, (m = new Map()));
  const cacheKey = topic ? `${topic}|${node}` : node;
  let c = m.get(cacheKey);
  if (c === undefined) {
    c = 1;
    const prompts = promptGroups(g);
    for (const q of questionsFor(g, node, topic)) {
      if (prompts.get(promptKey(q)) !== null) c = Math.max(c, difficultyOf(g, q, q.answers));
    }
    m.set(cacheKey, c);
  }
  return c;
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
    res.push({
      question: q,
      viable,
      difficulty: difficultyOf(g, q, viable),
      domain: dominantDomain(g, q, viable),
      nextCeiling: viable.reduce((acc, id) => acc + nodeCeiling(g, id, ctx.topic), 0) / viable.length,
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
  // Late tiers lean towards questions whose answers lead somewhere with harder
  // material, so the chain doesn't get stuck circling easy hubs.
  const depth = Math.max(0, ctx.tier.index - 1) / 4;
  if (p.nextCeiling !== undefined) s += SELECTOR.descend * depth * (p.nextCeiling - 3);
  // Hand-written edge questions are the archive's best material.
  if (p.question.dir === 'edge' || p.question.dir === 'edgeInv') s += SELECTOR.curatedBonus;
  return s;
}

export function pickQuestion(g: Graph, node: string, ctx: PickContext): Picked | null {
  const cands = candidates(g, node, ctx);
  if (cands.length === 0) return null;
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
