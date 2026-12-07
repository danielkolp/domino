import { surnamesOf, type Graph } from '../graph/graph';
import { APPROVED, approvedMatch, compileApproved, newAnswers } from '../knowledge/approved';
import { REL } from '../graph/relations';
import { GENERIC_WORDS, autoAliases, distance, key, root, singular, stemKey, tolerance, words } from './normalize';
import type { Question } from './questions';

export type AcceptHow = 'exact' | 'variant' | 'surname' | 'partial' | 'fuzzy' | 'external';

export type Verdict =
  | { kind: 'accept'; id: string; how: AcceptHow }
  | { kind: 'wrong'; id: string }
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
  /** Every name's words; `primary` marks the entity's own name, not an alias. */
  seqs: { id: string; words: string[]; primary?: boolean }[];
  /** Roots of the words the question itself uses. */
  asked: Set<string>;
}

const indexes = new WeakMap<Question, AnswerIndex>();

/** Owner-approved answers per clue (src/knowledge/approved-answers.json), compiled once per graph. */
const approvedIndexes = new WeakMap<Graph, ReturnType<typeof compileApproved>>();
function approvedIndex(g: Graph) {
  let hit = approvedIndexes.get(g);
  if (!hit) approvedIndexes.set(g, (hit = compileApproved(APPROVED, (id) => g.entities.get(id)?.name)));
  return hit;
}

/** An answer added only by an approval (src/knowledge/approved-answers.json): it means nothing to other clues. */
const APPROVED_ONLY = new Set(newAnswers(APPROVED).map((a) => a.id));
const isApprovedOnly = (id: string) => APPROVED_ONLY.has(id);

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
  const add = (id: string, name: string, primary = false) => {
    const w = words(name);
    if (!w.length) return;
    push(exact, w.join(''), id);
    push(stem, w.map(singular).join(''), id);
    if (w.length > 1 || w[0].length >= 4) seqs.push({ id, words: w, primary });
  };
  for (const id of q.answers) {
    const e = g.entities.get(id);
    if (!e) continue;
    add(id, e.name, true);
    push(canonical, key(e.name), id);
    for (const a of e.aliases) add(id, a);
    for (const a of e.preferredAliases ?? []) {
      push(preferred, key(a), id);
      add(id, a);
    }
    for (const a of autoAliases(e.name, e.type === 'person' ? 'person' : undefined)) add(id, a);
  }
  for (const { name, id } of q.answerAliases ?? []) add(id, name);
  const asked = new Set(words(q.text.replace(/\*/g, '')).map(root));
  const built = { exact, canonical, preferred, stem, seqs, asked };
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
/** Answers whose next question depends on which one is meant, so a shared name is asked about. */
// `words` already folds decimal 1–20 to Roman numerals. Retain those
// tokens in typo matching so a close model or sequel can't steal a guess.
const NUMBER_TOKEN = /^(?:\d+|i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii|xiv|xv|xvi|xvii|xviii|xix|xx)$/;
const numberSignature = (tokens: string[]) => tokens.filter((w) => NUMBER_TOKEN.test(w)).join(' ');

const PLACE_LIKE = new Set(['team', 'city', 'place', 'country', 'venue', 'state', 'region', 'university', 'building']);

export function judge(g: Graph, q: Question, input: string, used: ReadonlySet<string>): Verdict {
  const k = key(input);
  if (!k) return { kind: 'empty' };

  // An answer the owner approved for this very clue comes first. It never joins q.answers.
  const approved = approvedMatch(approvedIndex(g), q.id, input);
  if (approved && g.entities.has(approved)) return used.has(approved) ? { kind: 'duplicate', id: approved } : { kind: 'accept', id: approved, how: 'variant' };

  const idx = answerIndex(g, q);
  const resolve = (ids: string[], how: AcceptHow): Verdict | undefined => {
    if (ids.length > 1) {
      // Every id here answers the clue, so a name they share is a right answer:
      // "rabbit" is both a word and a species, two rock songs are called "One",
      // both Luis Suárezes played for Barcelona, "tennis" is in the sports bank
      // twice. Count the name once, as the best-known of them; the full name of
      // another still counts. Ask which one only when it matters and can't be
      // told: places and teams of similar fame ("Manchester" in a league), or
      // a loose spelling that fits several about equally well.
      const fame = (id: string) => g.entities.get(id)?.fame ?? 0;
      const sorted = [...ids].sort((a, b) => fame(b) - fame(a));
      const loose = how !== 'exact' && how !== 'surname';
      const clear = fame(sorted[0]) - fame(sorted[1]) >= 2;
      const placeLike = ids.some((id) => PLACE_LIKE.has(g.entities.get(id)?.type ?? ''));
      const anyWill = q.dir === 'inv' && !loose && !placeLike;
      if (!anyWill && !clear) return { kind: 'ambiguous' };
      const seen = ids.find((id) => used.has(id));
      if (seen) return { kind: 'duplicate', id: seen };
      ids = sorted;
    }
    const [id] = ids;
    if (!id) return undefined;
    return used.has(id) ? { kind: 'duplicate', id } : { kind: 'accept', id, how };
  };

  // Owner-approved answers are invisible outside the clue that approved them (checked above).
  const exact = (g.alias.get(k) ?? []).filter((id) => !isApprovedOnly(id));
  const canonical = idx.canonical.get(k) ?? [];
  // An alias doesn't stand for an answer when it is the actual name of something better known that
  // isn't one: "chess" is a Wikidata alias of GNU Chess, but typed for a video game it means chess.
  const answers = new Set(q.answers);
  const fameOf = (id: string) => g.entities.get(id)?.fame ?? 0;
  // Only in broad banks, whose thousands of answers carry Wikidata's looser aliases.
  const owner = q.rel !== 'member_of' ? [] : exact.filter((id) => !answers.has(id) && key(g.entities.get(id)?.name ?? '') === k);
  const unowned = (ids: string[]) => ids.filter((id) =>
    key(g.entities.get(id)?.name ?? '') === k || !owner.some((o) => fameOf(o) > fameOf(id)));
  const local = resolve(idx.preferred.get(k) ?? [], 'exact') ??
    resolve(canonical, 'exact') ??
    resolve(unowned(idx.exact.get(k) ?? []), 'exact') ??
    resolve(unowned(idx.stem.get(stemKey(input)) ?? []), 'variant');
  if (local) return local;

  if (k.length >= 4) {
    const surname = resolve(q.answers.filter((id) => surnamesOf(g, id).includes(k)), 'surname');
    if (surname) return surname;
  }

  const typed = words(input).map(singular);
  const numeric = /\d/.test(input) ? numberSignature(typed) : '';
  const sameNumber = (tokens: string[]) => !numeric || numeric === numberSignature(tokens);
  const generic = typed.length === 1 && GENERIC_WORDS.has(typed[0]);

  // The words of an answer the question already gives away needn't be typed:
  // "Air cooling" asked as "what type of engine cooling…" is answered by "air".
  // Not when the typed words are the full name of something else the archive knows:
  // "Breaking Bad" is the series, not "El Camino: A Breaking Bad Movie".
  if (!generic && k.length >= 3 && !exact.length) {
    const matches = new Set<string>();
    for (const variant of idx.seqs) {
      if (!sameNumber(variant.words)) continue;
      const core = variant.words.map(singular).filter((w) => !idx.asked.has(root(w)));
      if (core.length && core.length < variant.words.length && core.join(' ') === typed.join(' ')) matches.add(variant.id);
    }
    const implied = resolve([...matches], 'partial');
    if (implied) return implied;
  }
  if (!generic && (typed.length > 1 || k.length >= 4)) {
    const matches = new Set<string>();
    for (const variant of idx.seqs) {
      if (!sameNumber(variant.words)) continue;
      const name = variant.words.map(singular);
      const at = containsRun(name, typed);
      if (at < 0 || typed.length >= name.length) continue;
      // One word only stands for the start of the entity's own name: "Himalaya" is not "Himalaya Peak XV" (Everest).
      if (typed.length === 1 && (at !== 0 || !variant.primary || g.entities.get(variant.id)?.type === 'person')) continue;
      matches.add(variant.id);
    }
    // A word that is itself the name of something else ("tree", "rock") never stands for a longer name
    // ("Tree Pipit", "Rock pigeon"); a longer phrase may stand for the best known of several ("Harry Potter").
    if (!exact.length || (matches.size > 1 && typed.length > 1)) {
      const partial = resolve([...matches], 'partial');
      if (partial) return partial;
    }
  }

  if (exact.length) {
    if (exact.length === 1 && used.has(exact[0])) return { kind: 'duplicate', id: exact[0] };
    const named = exact.filter((id) => key(g.entities.get(id)!.name) === k);
    const hits = named.length ? named : exact;
    const typedHits = hits.filter((id) => q.answerTypes.includes(g.entities.get(id)!.type));
    const candidates = typedHits.length ? typedHits : hits;
    // A two-letter code ("id" is Indonesia's) is too thin to end a run on: it may be a word, or a slip.
    const codeOnly = k.length <= 2 && !named.length;
    if (!codeOnly && candidates.every((id) => definitelyWrong(g, q, id))) return { kind: 'wrong', id: candidates[0] };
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
    const withNumber = numeric ? new Set(idx.seqs.filter((v) => sameNumber(v.words)).map((v) => v.words.join(''))) : null;
    for (const [cand, ids] of answerKeys) {
      if (withNumber && !withNumber.has(cand)) continue;
      if (short && !isAdjacentSwap(k, cand)) continue;
      const d = distance(k, cand, tol);
      if (d > tol || d > bestDistance) continue;
      if (d < bestDistance) {
        bestDistance = d;
        bestIds.clear();
      }
      for (const id of ids) bestIds.add(id);
    }
    // Several within reach ("pawn" is also the last word of Pawn promotion's alias "Promoting a pawn"):
    // the one whose own name is that close is meant.
    if (bestIds.size > 1) {
      const own = [...bestIds].filter((id) => distance(k, key(g.entities.get(id)?.name ?? ''), bestDistance) <= bestDistance);
      if (own.length === 1) {
        bestIds.clear();
        bestIds.add(own[0]);
      }
    }
    if (bestIds.size === 1) {
      for (const [id, ks] of g.keys) {
        if (answers.has(id) || isApprovedOnly(id)) continue;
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

/** Can the archive prove that entity `x` does not answer `q`? */
export function definitelyWrong(g: Graph, q: Question, x: string): boolean {
  const e = g.entities.get(x);
  if (!e) return false;
  // An owner-approved answer (src/knowledge/approved-answers.json) knows only the clue that approved it:
  // it proves nothing about other clues, so typing its name elsewhere stays unverified, as before.
  if (isApprovedOnly(x)) return false;
  // x's own list for this relation is known to be partial: it can't be ruled out.
  if (q.dir === 'inv' && e.tags.includes(`open:${q.rel}`)) return false;
  if (q.closed) return true;
  if (q.rel === 'member_of' || q.rel === 'archive_fact') return false;
  const def = REL[q.rel];
  if (q.dir === 'inv') {
    // x's object list for this relation is complete and does not contain the subject.
    const mine = (g.out.get(x) ?? []).filter((ed) => ed.rel === q.rel);
    const complete = def.fwdClosed && !e.tags.includes(`open:${q.rel}`);
    if (complete && mine.length > 0 && !mine.some((ed) => ed.o === q.subject)) return true;
  } else {
    const theirs = (g.in.get(x) ?? []).filter((ed) => ed.rel === q.rel);
    const invClosed = typeof def.invClosed === 'function' ? def.invClosed(e) : !!def.invClosed;
    // An `open:<rel>` subject may hold this answer even if x's own list omits it.
    const subjectOpen = g.entities.get(q.subject)?.tags.includes(`open:${q.rel}`);
    if (!q.group && invClosed && !subjectOpen && theirs.length > 0 && !theirs.some((ed) => ed.s === q.subject)) return true;
  }
  return false;
}
