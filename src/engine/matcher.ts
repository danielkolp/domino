import { surnamesOf, type Graph } from '../graph/build';
import { GENERIC_WORDS, autoAliases, distance, key, singular, stemKey, tolerance, words } from './normalize';
import type { Question } from './questions';
import { REL } from '../graph/relations';
import type { EType } from '../graph/schema';

export type AcceptHow = 'exact' | 'variant' | 'surname' | 'partial' | 'fuzzy' | 'external';

export type Verdict =
  | { kind: 'accept'; id: string; how: AcceptHow }
  | { kind: 'wrong'; id: string }
  /** A real thing of a closely related kind ("Moon" for a planet): not an answer, but not a fatal one. */
  | { kind: 'near'; id: string }
  | { kind: 'duplicate'; id: string }
  | { kind: 'unverified' }
  | { kind: 'empty' };

/**
 * Everything needed to recognise an answer to one question, computed once per
 * question (a "Name a footballer" question has thousands of valid answers).
 */
interface AnswerIndex {
  /** key → answer ids (names, aliases and edge-specific aliases). */
  exact: Map<string, string[]>;
  /** plural-folded key → answer ids. */
  stem: Map<string, string[]>;
  /** Every name variant as words, for partial-name matching. */
  seqs: { id: string; words: string[] }[];
}

const indexes = new WeakMap<Question, AnswerIndex>();

function push(m: Map<string, string[]>, k: string, id: string) {
  const arr = m.get(k);
  if (!arr) m.set(k, [id]);
  else if (!arr.includes(id)) arr.push(id);
}

function answerIndex(g: Graph, q: Question): AnswerIndex {
  const hit = indexes.get(q);
  if (hit) return hit;
  const exact = new Map<string, string[]>();
  const stem = new Map<string, string[]>();
  const seqs: AnswerIndex['seqs'] = [];
  const add = (id: string, name: string) => {
    const w = words(name);
    if (!w.length) return;
    push(exact, w.join(''), id);
    push(stem, w.map(singular).join(''), id);
    if (w.length > 1 || w[0].length >= 4) seqs.push({ id, words: w });
  };
  for (const id of q.answers) {
    const e = g.entities.get(id);
    if (!e) continue;
    add(id, e.name);
    for (const a of e.aliases) add(id, a);
    for (const a of autoAliases(e.name, e.type === 'person' ? 'person' : undefined)) add(id, a);
  }
  for (const { name, id } of q.answerAliases ?? []) add(id, name);
  const built = { exact, stem, seqs };
  indexes.set(q, built);
  return built;
}

/** Typed words are a run of consecutive words inside `name` (or the other way round for short names). */
function containsRun(name: string[], typed: string[]): number {
  for (let i = 0; i + typed.length <= name.length; i++) {
    let ok = true;
    for (let j = 0; j < typed.length; j++) if (name[i + j] !== typed[j]) { ok = false; break; }
    if (ok) return i;
  }
  return -1;
}

const best = (g: Graph, ids: string[]) =>
  ids.slice().sort((x, y) => g.entities.get(y)!.fame - g.entities.get(x)!.fame || (x < y ? -1 : 1))[0];

/**
 * Deterministic, conservative validation.
 *
 * Fatal only when the archive can *prove* the answer wrong. A typo, an
 * uncatalogued-but-plausible answer, or an incomplete record never ends a run:
 * it returns `unverified` and the clock keeps running (the UI may then ask
 * Wikidata, see engine/verify.ts).
 */
export function judge(g: Graph, q: Question, input: string, used: ReadonlySet<string>): Verdict {
  const k = key(input);
  if (!k) return { kind: 'empty' };

  const idx = answerIndex(g, q);
  const open = q.answers.filter((id) => !used.has(id));
  const openSet = new Set(open);
  const inSet = idx.exact.get(k) ?? [];
  const exact = [...inSet, ...(g.alias.get(k) ?? [])];

  // 1. Exact name or alias of a live answer.
  const hit = inSet.find((id) => openSet.has(id)) ?? exact.find((id) => openSet.has(id));
  if (hit) return { kind: 'accept', id: hit, how: 'exact' };

  // 2. Already in the chain (exact name, or its plural/singular).
  const sk = stemKey(input);
  const stemIds = idx.stem.get(sk) ?? [];
  const dup = exact.find((id) => used.has(id) && q.answers.includes(id)) ??
    exact.find((id) => used.has(id)) ??
    stemIds.find((id) => used.has(id));
  const stemHit = stemIds.find((id) => openSet.has(id));

  // 3. Plural / singular ("snakes and ladders" vs "snake and ladder").
  if (stemHit) return { kind: 'accept', id: stemHit, how: 'variant' };
  if (dup) return { kind: 'duplicate', id: dup };

  // 4. Surname inside the answer set ("Porsche" -> Ferdinand Porsche). Every match
  // is a correct answer, so when several people share it, take the best known.
  if (k.length >= 4) {
    const bySurname = open.filter((id) => surnamesOf(g, id).includes(k));
    if (bySurname.length) return { kind: 'accept', id: best(g, bySurname), how: 'surname' };
  }

  // 5. Part of a longer name: "Apple" for Apple Inc., "cross country" for Cross-country skiing.
  const typed = words(input).map(singular);
  const typedKey = typed.join('');
  const generic = typed.length === 1 && GENERIC_WORDS.has(typed[0]);
  // A single word that names something else in the archive ("Mexico" when asked for a city) is that thing.
  if (typedKey.length >= 4 && !generic && !(typed.length === 1 && exact.length > 0)) {
    const matches = new Map<string, number>();
    for (const s of idx.seqs) {
      if (!openSet.has(s.id)) continue;
      const nameWords = s.words.map(singular);
      const at = containsRun(nameWords, typed);
      if (at < 0) continue;
      // A single typed word must open the name ("Apple" → "Apple Inc."); several words may sit anywhere.
      if (typed.length === 1 && at !== 0) continue;
      // First names alone ("Harrison") identify nobody: persons need a full run or their surname.
      const e = g.entities.get(s.id)!;
      if (e.type === 'person' && typed.length === 1) continue;
      // Prefer the name the typed words cover most of ("cross country" → Cross-country skiing, not a long rally title).
      const cover = typed.length / nameWords.length;
      if (cover > (matches.get(s.id) ?? 0)) matches.set(s.id, cover);
    }
    if (matches.size) {
      const top = Math.max(...matches.values());
      return { kind: 'accept', id: best(g, [...matches].filter(([, c]) => c >= top - 0.01).map(([id]) => id)), how: 'partial' };
    }
  }

  // 6. Exact archive entity that isn't an answer: wrong only if provably so, and
  // a near miss (a moon for "planet") never ends the run.
  if (exact.length) {
    const near = exact.find((id) => isNearMiss(g, q, id, k));
    // "Ford" also names a person: when something of the right kind carries the name, that is what was meant.
    const ofKind = exact.filter((id) => q.answerTypes.includes(g.entities.get(id)!.type));
    const pool = ofKind.length ? ofKind : exact;
    const wrong = pool.filter((id) => definitelyWrong(g, q, id));
    if (wrong.length === pool.length) return near ? { kind: 'near', id: near } : { kind: 'wrong', id: wrong[0] };
    return { kind: 'unverified' };
  }

  // 7. Conservative fuzzy match, only if nothing outside the set is closer.
  const short = /^[a-z]{4}$/.test(k);
  const tol = short ? 1 : tolerance(k.length);
  if (tol > 0) {
    let bestDistance = tol + 1;
    const bestIds = new Set<string>();
    const bestKeys = new Set<string>();
    const answerKeys = new Set<string>();
    for (const id of open) {
      const scopedKeys = (q.answerAliases ?? []).filter((alias) => alias.id === id).map((alias) => key(alias.name));
      for (const cand of [...(g.keys.get(id) ?? []), ...surnamesOf(g, id), ...scopedKeys]) {
        answerKeys.add(cand);
        if (short && !isAdjacentSwap(k, cand)) continue;
        const d = distance(k, cand, tol);
        if (d > tol || d > bestDistance) continue;
        if (d < bestDistance) {
          bestDistance = d;
          bestIds.clear();
          bestKeys.clear();
        }
        bestIds.add(id);
        bestKeys.add(cand);
      }
    }
    // Several answers can share one spelling (two entries called "pawn"): that is still one clear match.
    if (bestKeys.size === 1) {
      for (const [id, ks] of g.keys) {
        if (openSet.has(id)) continue;
        for (const cand of [...ks, ...surnamesOf(g, id)]) {
          // A name shared by multiple places can still be clear in the clue's context.
          if (answerKeys.has(cand)) continue;
          // A four-letter transposition is only ambiguous with another transposition.
          if (short && !isAdjacentSwap(k, cand)) continue;
          if (distance(k, cand, bestDistance) <= bestDistance) return { kind: 'unverified' };
        }
      }
      return { kind: 'accept', id: best(g, [...bestIds]), how: 'fuzzy' };
    }
  }
  return { kind: 'unverified' };
}

function isAdjacentSwap(input: string, candidate: string): boolean {
  if (input.length !== candidate.length) return false;
  for (let i = 0; i < input.length - 1; i++) {
    if (input.slice(0, i) + input[i + 1] + input[i] + input.slice(i + 2) === candidate) return true;
  }
  return false;
}

/** Kinds of thing that are easy to confuse for one another. */
const NEAR_TYPES: Partial<Record<EType, EType[]>> = {
  planet: ['moon'],
  moon: ['planet'],
  country: ['state', 'team', 'continent', 'city'],
  state: ['country'],
  continent: ['country'],
  city: ['country', 'place'],
  element: ['concept'],
};

/** Typed something real, of a closely related kind or a known tempting miss, for a closed question. */
export function isNearMiss(g: Graph, q: Question, x: string, typed = ''): boolean {
  const e = g.entities.get(x);
  if (!e || !q.closed) return false;
  const subject = g.entities.get(q.subject);
  // Complete hubs name their own tempting misses (Pluto for planets, Greenland for continents).
  if (subject?.near?.some((n) => key(n) === typed || key(n) === key(e.name))) return true;
  if (q.dir !== 'fwd' && q.dir !== 'inv') return false;
  // A space object typed for "planet" is closer than most mistakes.
  if (subject?.id === 'solar_system' && e.domain === 'space') return true;
  // A category hub accepts every kind of thing, so its answer types say nothing about what is close.
  if (q.rel === 'member_of') return false;
  return q.answerTypes.some((t) => NEAR_TYPES[t]?.includes(e.type));
}

/**
 * Can the archive *prove* that entity `x` does not answer `q`?
 *
 * Only an authoritative question can: a complete hub (planets, elements) or a hand-checked
 * relation whose list is known to be complete. Anything imported from Wikidata, and every
 * open category (footballers, films …), is never provably wrong: the answer is simply
 * unconfirmed, and the live check may still accept it.
 */
export function definitelyWrong(g: Graph, q: Question, x: string): boolean {
  const e = g.entities.get(x);
  if (!e) return false;
  if (q.dir === 'edge' || q.dir === 'edgeInv') return true;
  // x's own list for this relation is known to be partial: it can't be ruled out.
  if (q.dir === 'inv' && e.tags.includes(`open:${q.rel}`)) return false;
  if (q.closed) return true;
  // An open question is still settled when x's own *hand-checked* record contradicts it
  // ("Camus was born in Algeria, not Paris"). Imported records never settle anything.
  const def = REL[q.rel];
  if (!def || !q.answerTypes.includes(e.type)) return false;
  if (q.dir === 'inv') {
    const mine = (g.out.get(x) ?? []).filter((ed) => ed.rel === q.rel);
    // Hand-checked edges settle it, provided no source (imported included) says otherwise.
    const checked = mine.some((ed) => ed.src !== 'wd');
    return !!def.fwdClosed && checked && !mine.some((ed) => ed.o === q.subject);
  }
  const theirs = (g.in.get(x) ?? []).filter((ed) => ed.rel === q.rel);
  const invClosed = typeof def.invClosed === 'function' ? def.invClosed(e) : !!def.invClosed;
  const subjectOpen = g.entities.get(q.subject)?.tags.includes(`open:${q.rel}`);
  return invClosed && !subjectOpen && theirs.some((ed) => ed.src !== 'wd') && !theirs.some((ed) => ed.s === q.subject);
}
