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
  | { kind: 'ambiguous' }
  | { kind: 'unverified' }
  | { kind: 'empty' };

/**
 * Everything needed to recognise an answer to one question, computed once per
 * question (a "Name a footballer" question has thousands of valid answers).
 */
interface AnswerIndex {
  /** key → answer ids (names, aliases and edge-specific aliases). */
  exact: Map<string, string[]>;
  canonical: Map<string, string[]>;
  preferred: Map<string, string[]>;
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
  const canonical = new Map<string, string[]>();
  const preferred = new Map<string, string[]>();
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
    push(canonical, key(e.name), id);
    for (const a of e.aliases) add(id, a);
    for (const a of e.preferredAliases ?? []) {
      push(preferred, key(a), id);
      add(id, a);
    }
    for (const a of autoAliases(e.name, e.type === 'person' ? 'person' : undefined)) add(id, a);
  }
  for (const { name, id } of q.answerAliases ?? []) add(id, name);
  const built = { exact, canonical, preferred, stem, seqs };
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
  const resolve = (ids: string[], how: AcceptHow): Verdict | undefined => {
    if (ids.length > 1) {
      // Every candidate is a valid answer. When one is clearly the one people mean ("Zidane" →
      // Zinedine, not his sons), credit it; a real toss-up ("Manchester") stays ambiguous.
      const ranked = ids.map((x) => ({ id: x, fame: g.entities.get(x)?.fame ?? 0 })).sort((p, q) => q.fame - p.fame || (p.id < q.id ? -1 : 1));
      if (ranked[0].fame - ranked[1].fame < 2) return { kind: 'ambiguous' };
      ids = [ranked[0].id];
    }
    const [id] = ids;
    if (!id) return undefined;
    return used.has(id) ? { kind: 'duplicate', id } : { kind: 'accept', id, how };
  };

  const exact = g.alias.get(k) ?? [];
  const canonical = idx.canonical.get(k) ?? [];
  const local = resolve(idx.preferred.get(k) ?? [], 'exact') ??
    resolve(canonical, 'exact') ??
    resolve(idx.exact.get(k) ?? [], 'exact') ??
    resolve(idx.stem.get(stemKey(input)) ?? [], 'variant');
  if (local) return local;

  if (k.length >= 4) {
    const surname = resolve(q.answers.filter((id) => surnamesOf(g, id).includes(k)), 'surname');
    if (surname) return surname;
  }

  const typed = words(input).map(singular);
  const generic = typed.length === 1 && GENERIC_WORDS.has(typed[0]);
  if (!generic && (typed.length > 1 || k.length >= 4)) {
    const matches = new Set<string>();
    for (const variant of idx.seqs) {
      const name = variant.words.map(singular);
      const at = containsRun(name, typed);
      if (at < 0 || typed.length >= name.length) continue;
      if (typed.length === 1 && (at !== 0 || g.entities.get(variant.id)?.type === 'person')) continue;
      matches.add(variant.id);
    }
    if (!exact.length || matches.size > 1) {
      const partial = resolve([...matches], 'partial');
      if (partial) return partial;
    }
  }

  // 6. An archive entity that isn't an answer: wrong only if provably so, and a near miss
  // (a moon for "planet") never ends the run.
  if (exact.length) {
    if (exact.length === 1 && used.has(exact[0])) return { kind: 'duplicate', id: exact[0] };
    const named = exact.filter((id) => key(g.entities.get(id)!.name) === k);
    const hits = named.length ? named : exact;
    // "Ford" also names a person: when something of the right kind carries the name, that is what was meant.
    const typedHits = hits.filter((id) => q.answerTypes.includes(g.entities.get(id)!.type));
    const candidates = typedHits.length ? typedHits : hits;
    if (candidates.every((id) => definitelyWrong(g, q, id))) {
      const near = exact.find((id) => isNearMiss(g, q, id, k));
      return near ? { kind: 'near', id: near } : { kind: 'wrong', id: candidates[0] };
    }
    return { kind: 'unverified' };
  }

  // 7. Conservative fuzzy match, only if nothing outside the set is closer.
  const short = /^[a-z]{4}$/.test(k);
  const tol = short ? 1 : tolerance(k.length);
  if (tol > 0) {
    let bestDistance = tol + 1;
    const bestIds = new Set<string>();
    const answers = new Set(q.answers);
    const answerKeys = new Map(idx.exact);
    for (const id of q.answers) {
      for (const name of surnamesOf(g, id)) push(answerKeys, name, id);
    }
    for (const [cand, ids] of answerKeys) {
      if (short && !isAdjacentSwap(k, cand)) continue;
      const d = distance(k, cand, tol);
      if (d > tol || d > bestDistance) continue;
      if (d < bestDistance) {
        bestDistance = d;
        bestIds.clear();
      }
      for (const id of ids) bestIds.add(id);
    }
    if (bestIds.size === 1) {
      for (const [id, ks] of g.keys) {
        if (answers.has(id)) continue;
        for (const cand of [...ks, ...surnamesOf(g, id)]) {
          // A name shared by multiple places can still be clear in the clue's context.
          if (answerKeys.has(cand)) continue;
          // A four-letter transposition is only ambiguous with another transposition.
          if (short && !isAdjacentSwap(k, cand)) continue;
          if (distance(k, cand, bestDistance) <= bestDistance) return { kind: 'unverified' };
        }
      }
      return resolve([...bestIds], 'fuzzy')!;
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
  // x's own list for this relation is known to be partial: it can't be ruled out.
  if (q.dir === 'inv' && e.tags.includes(`open:${q.rel}`)) return false;
  if (q.closed) return true;
  if (q.rel === 'member_of' || q.rel === 'archive_fact') return false;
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
  return !q.group && invClosed && !subjectOpen && theirs.some((ed) => ed.src !== 'wd') && !theirs.some((ed) => ed.s === q.subject);
}
