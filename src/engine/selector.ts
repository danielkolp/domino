import { easyEnough } from './easy';
import { DIFFICULTY, QUALITY, SELECTOR, nearDomain, type Tier } from '../config/difficulty';
import type { Graph } from '../graph/build';
import type { Domain } from '../graph/schema';
import { key, words } from './normalize';
import { canPluralize } from './plural';
import { askableFor, extraQuestionsFor, type Question } from './questions';
import type { Rng } from './rng';

export interface PickContext {
  used: ReadonlySet<string>;
  usedQuestions: ReadonlySet<string>;
  /** Normalised text of every prompt already asked this run. */
  usedPrompts?: ReadonlySet<string>;
  recentPrompts?: string[];
  expandedVariety?: boolean;
  expansionOnly?: boolean;
  recentDomains: Domain[];
  /** Domains of the last few questions, newest first (see SELECTOR.domainWindow). */
  domainHistory?: Domain[];
  lastRel?: string;
  /** How many times each relation has been asked this run. */
  relCounts?: ReadonlyMap<string, number>;
  /** Topic hubs the recent chain has touched, with visit counts. */
  recentHubs?: ReadonlyMap<string, number>;
  /** Text of the last questions: nothing they named may be the next answer. */
  avoidText?: string;
  /** The answer the question is being chosen for; questions about anything else are "siblings". */
  from?: string;
  /** Domain of `from`. */
  fromDomain?: Domain;
  /** Entity types of the last few question subjects. */
  recentSubjectTypes?: string[];
  typeOf?: (id: string) => string;
  /** Is `node` a member of `hub`? Supplied with recentHubs. */
  inHub?: (node: string, hub: string) => boolean;
  tier: Tier;
  clueFit?: number;
  /** Only clues most people can answer (engine/easy.ts). */
  easy?: boolean;
  deepCuts?: boolean;
  topic?: Domain;
  allowDeadEnds?: boolean;
  /** Multiple-answer rounds: how many answers the player must give. */
  need?: number;
  rng: Rng;
  /** Daily: only clues the bundled data can judge, with no lookup. */
  offline?: boolean;
  /** Skip questions before any work is spent on them (Classic route search, forced openings). */
  prefilter?: (q: Question) => boolean;
  /** Keep a question only if its open-answer count and difficulty pass; checked before lookahead. */
  admit?: (q: Question, open: number, difficulty: number) => boolean;
  /** One-step lookahead: an answer is viable if anything can be asked about it (Classic route search). */
  shallow?: boolean;
}

export interface Picked {
  question: Question;
  difficulty: number;
  /** Open answers preferred by lookahead (a sample for large sets). */
  viable: string[];
  domain: Domain;
  /** Number of answers still open for this question. */
  open: number;
  /** Mean hardest-question difficulty at the viable answers: how hard the *next* step can get. */
  nextCeiling?: number;
}

/** How many candidate answers lookahead inspects per question. */
const LOOKAHEAD = 14;
const SCAN = 160;

/**
 * Relations that walk the same edge shape count as one family for fatigue
 * (born_city and born_country alternate person ↔ place endlessly otherwise).
 */
export function relFamily(rel: string): string {
  return rel.replace(/_(city|country)$/, '');
}

/** A question sharing its wording with others: enough to tell them apart. */
type Twin = Pick<Question, 'id' | 'subject'>;
// A null group marks wording that points to incompatible answer sets.
const repeatedPrompts = new WeakMap<Graph, Map<string, Twin[] | null>>();

/** The repeated-wording table as JSON, so the prebuilt archive can carry it (scanning every question takes a second). */
export function promptGroupData(g: Graph): [string, [string, string][] | null][] {
  return [...promptGroups(g)].map(([prompt, group]) => [prompt, group && group.map((q) => [q.id, q.subject])]);
}

/** Use a table from promptGroupData instead of scanning `g`. */
export function seedPromptGroups(g: Graph, data: [string, [string, string][] | null][]): void {
  repeatedPrompts.set(g, new Map(data.map(([prompt, group]) => [prompt, group && group.map(([id, subject]) => ({ id, subject }))])));
}

export function promptKey(q: Pick<Question, 'text'>): string {
  // Ignore display-only italics. Preserve symbols that distinguish C from C++.
  return q.text.replace(/\*/g, '').toLowerCase().trim();
}

function promptGroups(g: Graph): Map<string, Twin[] | null> {
  const cached = repeatedPrompts.get(g);
  if (cached) return cached;
  const first = new Map<string, Question>();
  const repeated = new Map<string, Twin[] | null>();
  for (const id of g.entities.keys()) {
    for (const q of askableFor(g, id)) {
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

/** Answers sorted best-known first (cached per question). */
const sortedCache = new WeakMap<Question, string[]>();
function byFame(g: Graph, q: Question): string[] {
  let s = sortedCache.get(q);
  if (!s) {
    s = q.answers
      .slice()
      .sort((x, y) => g.entities.get(y)!.fame - g.entities.get(x)!.fame || (x < y ? -1 : 1));
    sortedCache.set(q, s);
  }
  return s;
}

const textKeys = new WeakMap<Question, { compact: string; words: string }>();
const namesByEntity = new WeakMap<object, string[]>();

function namedIn(g: Graph, id: string, text: string): boolean {
  const answer = g.entities.get(id)!;
  let names = namesByEntity.get(answer);
  if (!names) {
    names = [answer.name, ...answer.aliases, ...(answer.preferredAliases ?? [])]
      .map((name) => words(name).join(' ')).filter((name) => name.length >= 4);
    namesByEntity.set(answer, names);
  }
  return names.some((name) => text.includes(` ${name} `));
}

/** A clue can give an answer away using any of its common names. */
function mentions(g: Graph, q: Question, id: string): boolean {
  let text = textKeys.get(q);
  if (!text) {
    text = { compact: key(q.text), words: ` ${words(q.text).join(' ')} ` };
    textKeys.set(q, text);
  }
  const primary = g.keys.get(id)?.[0] ?? '';
  return (primary.length >= 4 && text.compact.includes(primary)) || namedIn(g, id, text.words);
}

const unmentionedCache = new WeakMap<Question, string[]>();
/** Answers best-known first, without those the clue's own text names (cached per question). */
function unmentioned(g: Graph, q: Question): string[] {
  let list = unmentionedCache.get(q);
  if (!list) unmentionedCache.set(q, (list = byFame(g, q).filter((a) => !mentions(g, q, a))));
  return list;
}

let echoes = { text: '', blocked: new WeakMap<Question, ReadonlySet<string>>() };
/** Answers to `q` that the recent clues' text names, cached for the current recent text. */
function echoed(g: Graph, q: Question, avoidText: string, avoid: string, recentText: string): ReadonlySet<string> {
  if (echoes.text !== avoidText) echoes = { text: avoidText, blocked: new WeakMap() };
  let blocked = echoes.blocked.get(q);
  if (!blocked) {
    blocked = new Set(unmentioned(g, q).filter((a) => {
      const k = nameKey(g, a);
      return (k.length >= 4 && avoid.includes(k)) || namedIn(g, a, recentText);
    }));
    echoes.blocked.set(q, blocked);
  }
  return blocked;
}

const nameKeys = new WeakMap<object, string>();
/** key() of an entity's name, cached: hub questions filter thousands of answers by it. */
function nameKey(g: Graph, id: string): string {
  const e = g.entities.get(id)!;
  let k = nameKeys.get(e);
  if (k === undefined) nameKeys.set(e, (k = key(e.name)));
  return k;
}

const sharedNames = new WeakMap<Question, Set<string>>();

function ambiguousNames(g: Graph, q: Question): Set<string> {
  const cached = sharedNames.get(q);
  if (cached) return cached;
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const id of q.answers) {
    const name = nameKey(g, id);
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
  usedPrompts?: ReadonlySet<string>,
): string[] {
  if (usedQuestions?.has(q.id)) return [];
  const pk = promptKey(q);
  if (usedPrompts?.has(pk)) return [];
  const group = promptGroups(g).get(pk);
  if (group === null || group?.some((other) => other.subject === q.subject && usedQuestions?.has(other.id))) return [];
  const open = unmentioned(g, q).filter((a) => a !== q.subject && !used.has(a));
  // The generated "Name …" templates explicitly ask for an example. With a
  // direct clue such as "Who founded X?", don't demand a less obvious answer
  // after taking away one of the answers that the wording points to.
  if (open.length < q.answers.length && !q.text.startsWith('Name ')) return [];
  const shared = ambiguousNames(g, q);
  return shared.size ? open.filter((id) => !shared.has(nameKey(g, id))) : open;
}

/** Does `node` have at least one question with an answer outside `used`? */
export function hasContinuation(
  g: Graph,
  node: string,
  used: ReadonlySet<string>,
  usedQuestions?: ReadonlySet<string>,
  topic?: Domain,
  offline = false,
): boolean {
  for (const q of askableFor(g, node, topic, offline)) {
    // The answer must itself be askable, or the chain would have to pivot.
    for (const a of availableAnswers(g, q, used, usedQuestions).slice(0, SCAN)) {
      if (askableFor(g, a, topic, offline).length > 0) return true;
    }
  }
  return false;
}

/** Fame-weighted size of an answer set: roughly how many answers a player could think of. */
const pools = new WeakMap<Question, number>();
export function recallPool(g: Graph, q: Question, answers: readonly string[]): number {
  const cached = answers === q.answers ? pools.get(q) : undefined;
  if (cached !== undefined) return cached;
  let w = 0;
  for (const id of answers) w += DIFFICULTY.fameWeight[g.entities.get(id)!.fame] ?? 0;
  if (answers === q.answers) pools.set(q, w);
  return w;
}

/**
 * Difficulty of a concrete question on a 1–6 scale: how hard it is to come up
 * with a correct answer (or, for lists, with `need` of them). Famous answers and
 * subjects are easy, obscure ones are hard, a big pool of well-known answers is
 * forgiving ("Name a woman."), and a question that stacks two conditions
 * ("Name an astronomer born in Germany.") is harder than either alone.
 */
export function difficultyOf(g: Graph, q: Question, available: string[], need = 1): number {
  const subj = g.entities.get(q.subject)!;
  const answers = q.answers.length ? q.answers : available;
  const answerFame = need > 1
    ? g.entities.get(available[Math.min(need, available.length) - 1])!.fame
    : answers.length > 400 ? 5 : Math.max(...answers.map((id) => g.entities.get(id)!.fame));
  // For "Name a …" category questions the subject is the category itself, so an obscure category weighs more.
  const category = q.rel === 'member_of' && q.dir === 'inv';
  let d = q.base + DIFFICULTY.answerObscurity * (5 - answerFame);
  d += (category ? DIFFICULTY.categoryObscurity : DIFFICULTY.subjectObscurity) * (5 - subj.fame);
  // Breadth: how many well-known answers there are beyond the one the bar is set by.
  const best = DIFFICULTY.fameWeight[answerFame] || DIFFICULTY.fameWeight[1];
  const pool = recallPool(g, q, answers) / need;
  d -= Math.min(DIFFICULTY.maxBreadth, DIFFICULTY.breadth * Math.log2(Math.max(1, pool / best)));
  if (q.group) d += DIFFICULTY.conjunction;
  // Name leakage ("Who founded Porsche?") makes a question easier.
  const sk = key(subj.name);
  const leaks = answers.length <= 40 && answers.some((id) => {
    const ak = nameKey(g, id);
    return ak.length > 3 && sk.length > 3 && (sk.includes(ak) || ak.includes(sk));
  });
  if (leaks) d -= DIFFICULTY.leakDiscount;
  return Math.max(1, Math.min(6, d));
}

function dominantDomain(g: Graph, q: Question, viable: string[]): Domain {
  if (q.domain) return q.domain;
  const counts = new Map<Domain, number>();
  for (const id of viable) {
    const d = g.entities.get(id)!.domain;
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  let best: Domain = g.entities.get(viable[0])!.domain;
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
  offline = false,
): boolean {
  for (const q of askableFor(g, node, topic, offline)) {
    for (const b of availableAnswers(g, q, used, usedQuestions).slice(0, LOOKAHEAD)) {
      if (hasContinuation(g, b, plus(used, b), usedQuestions, topic, offline)) return true;
    }
  }
  return false;
}

const ceilings = new WeakMap<Graph, Map<string, number>>();
/** Hardest question the archive can ask about `node` (static; ignores what is used). */
export function nodeCeiling(g: Graph, node: string, topic?: Domain, offline = false): number {
  let m = ceilings.get(g);
  if (!m) ceilings.set(g, (m = new Map()));
  const cacheKey = `${offline ? 'off|' : ''}${topic ? `${topic}|${node}` : node}`;
  let c = m.get(cacheKey);
  if (c === undefined) {
    c = 1;
    const prompts = promptGroups(g);
    for (const q of askableFor(g, node, topic, offline)) {
      if (prompts.get(promptKey(q)) !== null) c = Math.max(c, difficultyOf(g, q, q.answers.slice(0, 50)));
    }
    m.set(cacheKey, c);
  }
  return c;
}

/** List-style prompts ("Name a …") that can be turned into "Name 3 …". */
export function isListQuestion(q: Question): boolean {
  return q.text.startsWith('Name ') && q.dir !== 'edge' && q.dir !== 'edgeInv' && canPluralize(q.text);
}

export function candidates(g: Graph, node: string, ctx: PickContext): Picked[] {
  const res: Picked[] = [];
  const usedPlus = new Set(ctx.used);
  usedPlus.add(node);
  const subject = g.entities.get(node);
  if (!subject) return res;
  const ti = ctx.tier.index;
  const avoid = ctx.avoidText ? key(ctx.avoidText) : '';
  const recentText = ctx.avoidText ? ` ${words(ctx.avoidText).join(' ')} ` : '';
  const fameCut = ctx.deepCuts ? 1 : 0;
  const minAnswerFame = Math.max(2, QUALITY.answerFame[Math.min(ti, 5)] - fameCut);
  const minSubjectFame = Math.max(2, QUALITY.subjectFame[Math.min(ti, 5)] - fameCut);
  const singleAnswerFame = ctx.deepCuts ? minAnswerFame : ti >= 4 ? 3 : QUALITY.singleAnswerFame;
  // An obscure subject is only acceptable when the question asks for something familiar.
  const subjectOk = ctx.allowDeadEnds || subject.fame >= minSubjectFame || subject.type === 'hub';
  if (!subjectOk) return res;
  const baseQuestions = ctx.expansionOnly ? [] : askableFor(g, node, ctx.topic, ctx.offline);
  const extra = ctx.expandedVariety && !ctx.offline ? extraQuestionsFor(g, node, ctx.topic) : [];
  for (const q of extra.length ? [...baseQuestions, ...extra] : baseQuestions) {
    // Added clue families rotate; a dense fact table must never dominate a chain.
    if (!ctx.prefilter && q.explanation && (ctx.relCounts?.get(q.rel) ?? 0) >= 1) continue;
    if (ctx.prefilter && !ctx.prefilter(q)) continue;
    if (q.easyOnly && !ctx.easy && !ctx.prefilter) continue;
    if (ctx.easy && !easyEnough(g, q, !!ctx.topic)) continue;
    let open = availableAnswers(g, q, usedPlus, ctx.usedQuestions, ctx.usedPrompts);
    // The answer must not have been handed over by the previous question ("opposite of luge" → "skeleton" → "opposite of skeleton").
    if (avoid) {
      const blocked = echoed(g, q, ctx.avoidText!, avoid, recentText);
      if (blocked.size) open = open.filter((a) => !blocked.has(a));
    }
    if (open.length === 0) continue;
    if (open.length === 1 && !q.closed && q.text.startsWith('Name ')) continue;
    if (ctx.need) {
      const room = ctx.need >= 5 ? ctx.need * 2 : ctx.need + 2;
      if (!isListQuestion(q) || open.length < room) continue;
      if (g.entities.get(open[ctx.need - 1])!.fame < Math.max(2, minAnswerFame - 1)) continue;
    }
    // A rescue question should still offer a recognizable answer.
    if (g.entities.get(open[0])!.fame < (ctx.allowDeadEnds ? Math.max(2, minAnswerFame - 1) : minAnswerFame)) continue;
    if (!ctx.allowDeadEnds) {
      if (open.length === 1 && g.entities.get(open[0])!.fame < singleAnswerFame) continue;
      // "Name a … born in X" with one possible answer is a riddle, not a brainstorm.
      if (open.length === 1 && q.dir === 'inv' && q.text.startsWith('Name ')) continue;
    }
    const known = ctx.admit ? difficultyOf(g, q, open, ctx.need) : undefined;
    if (known !== undefined && !ctx.admit!(q, open.length, known)) continue;
    // Lookahead: an answer is viable only if the next step can be asked *about it*
    // (so the chain doesn't have to pivot through a neighbour). Large sets are sampled.
    let viable: string[];
    if (ctx.allowDeadEnds || ctx.need) viable = open.slice(0, LOOKAHEAD);
    else if (ctx.shallow) viable = open.slice(0, SCAN).filter((a) => askableFor(g, a, ctx.topic, ctx.offline).length > 0).slice(0, LOOKAHEAD);
    else {
      viable = [];
      for (const a of open.slice(0, SCAN)) {
        if (canAsk(g, a, plus(usedPlus, a), ctx.usedQuestions, ctx.topic, ctx.offline)) viable.push(a);
        if (viable.length >= LOOKAHEAD) break;
      }
    }
    if (viable.length === 0) continue;
    res.push({
      question: q,
      viable,
      open: open.length,
      difficulty: known ?? difficultyOf(g, q, open, ctx.need),
      domain: dominantDomain(g, q, viable),
      nextCeiling: viable.reduce((acc, id) => acc + nodeCeiling(g, id, ctx.topic, ctx.offline), 0) / viable.length,
    });
  }
  return res;
}

export function score(p: Picked, ctx: PickContext): number {
  const t = ctx.tier.target;
  // Later tiers care more about hitting the target than about variety.
  const fit = SELECTOR.fit * (ctx.clueFit ?? 1) * (1 + SELECTOR.fitRamp * (ctx.tier.index / 5));
  let s = -fit * Math.abs(p.difficulty - t);
  if (ctx.recentPrompts?.includes(promptKey(p.question))) s -= 6;
  if (p.difficulty < t - 1.2) s -= SELECTOR.tooEasy * (t - 1.2 - p.difficulty);
  const [d1, d2] = ctx.recentDomains;
  // After a long run in one domain, leaving it for a neighbouring domain through a
  // linked subject is welcome, not off topic (film → music); unrelated jumps still are.
  const history = ctx.domainHistory ?? [];
  let streak = 0;
  while (streak < history.length && history[streak] === history[0]) streak++;
  if (ctx.from && p.question.subject !== ctx.from && ctx.fromDomain && p.domain !== ctx.fromDomain) {
    const escape = streak >= SELECTOR.domainStreak && nearDomain(ctx.fromDomain, p.domain);
    if (!escape) s -= QUALITY.offTopic;
  }
  // Domain fatigue: the more of the recent chain a domain filled, the less appealing it is.
  const sameDomain = history.filter((d) => d === p.domain).length;
  if (sameDomain > 1) s -= SELECTOR.domainFatigue * (sameDomain - 1);
  if (d1) {
    if (p.domain !== d1) s += nearDomain(d1, p.domain) ? SELECTOR.domainShift * 0.4 : -SELECTOR.domainJump;
    if (d2 && p.domain === d1 && p.domain === d2) s -= SELECTOR.domainRepeat;
  }
  const fam = relFamily(p.question.rel);
  if (ctx.lastRel && fam === relFamily(ctx.lastRel)) s -= SELECTOR.relRepeat;
  // Fatigue: relation families asked often lately lose appeal, so the chain keeps changing shape.
  let n = 0;
  for (const [rel, c] of ctx.relCounts ?? []) if (relFamily(rel) === fam) n += c;
  s -= SELECTOR.relFatigue * n;
  s += QUALITY.familyBias[fam] ?? 0;
  // Answer diversity: questions with plenty of valid answers are fairer to brainstorm.
  if (p.open === 1) s -= QUALITY.singlePenalty;
  else if (p.open < QUALITY.minChoices) s -= QUALITY.singlePenalty * 0.45;
  else s += Math.min(ctx.need ? 1.8 : 0.9, 0.17 * Math.log2(p.open));
  // Don't keep asking about the same kind of subject (country after country after treaty …).
  if (ctx.recentSubjectTypes?.length && ctx.typeOf) {
    const t = ctx.typeOf(p.question.subject);
    s -= QUALITY.subjectTypeRepeat * ctx.recentSubjectTypes.filter((x) => x === t).length;
  }
  // Don't keep circling the same topic hub.
  if (ctx.recentHubs?.size) {
    const node = p.question.subject;
    let worst = 0;
    for (const [hub, c] of ctx.recentHubs) if (c > worst && ctx.inHub?.(node, hub)) worst = c;
    if (worst >= 2) s -= QUALITY.hubRepeat * (worst - 1);
  }
  // Late tiers lean towards questions whose answers lead somewhere with harder
  // material, so the chain doesn't get stuck circling easy hubs.
  const depth = Math.max(0, ctx.tier.index - 1) / 4;
  if (p.nextCeiling !== undefined) s += SELECTOR.descend * depth * (p.nextCeiling - 3);
  // Hand-written edge questions are the archive's best material.
  if (p.question.dir === 'edge' || p.question.dir === 'edgeInv') s += SELECTOR.curatedBonus;
  return s;
}

export function pickQuestion(g: Graph, node: string | string[], ctx: PickContext): Picked | null {
  const nodes = Array.isArray(node) ? node : [node];
  let cands = nodes.flatMap((n) => candidates(g, n, ctx));
  if (ctx.recentPrompts?.length) {
    const unseen = cands.filter((p) => !ctx.recentPrompts!.includes(promptKey(p.question)));
    if (unseen.length) cands = unseen;
  }
  if (cands.length === 0) return null;
  // Stable order first so the seeded jitter sequence is reproducible.
  cands.sort((x, y) => (x.question.id < y.question.id ? -1 : 1));
  const scored = cands
    .map((c) => ({ c, s: score(c, ctx) + (ctx.rng() - 0.5) * SELECTOR.jitter }))
    .sort((x, y) => y.s - x.s);
  // Keep one entry per clue family in the weighted draw when they are close in
  // quality. A large cast or code table shouldn't get several lottery tickets.
  const families = new Set<string>();
  const shortlist = ctx.expandedVariety ? scored.filter(({ c, s }) => {
    if (s < scored[0].s - 1.35) return false;
    const family = relFamily(c.question.rel);
    if (families.has(family)) return false;
    families.add(family);
    return true;
  }) : scored;
  const top = shortlist.slice(0, SELECTOR.topWeights.length);
  const weights = SELECTOR.topWeights.slice(0, top.length);
  const total = weights.reduce((acc, w) => acc + w, 0);
  let r = ctx.rng() * total;
  for (let i = 0; i < top.length; i++) {
    r -= weights[i];
    if (r <= 0) return top[i].c;
  }
  return top[0].c;
}
