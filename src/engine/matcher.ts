import { surnamesOf, type Graph } from '../graph/build';
import { REL } from '../graph/relations';
import { coreWords, distance, isWordPrefix, key, tolerance, words } from './normalize';
import type { Question } from './questions';

export type Verdict =
  | { kind: 'accept'; id: string; how: 'exact' | 'surname' | 'fuzzy' }
  | { kind: 'wrong'; id: string }
  | { kind: 'duplicate'; id: string }
  | { kind: 'ambiguous' }
  | { kind: 'unverified' }
  | { kind: 'empty' };

/**
 * Deterministic, conservative validation.
 *
 * Fatal only when the archive can *prove* the answer wrong. A typo, an
 * uncatalogued-but-plausible answer, or an incomplete record never ends a run:
 * it returns `unverified` and the clock keeps running.
 */
export function judge(g: Graph, q: Question, input: string, used: ReadonlySet<string>): Verdict {
  const k = key(input);
  if (!k) return { kind: 'empty' };

  const answers = new Set(q.answers);
  const aliases = q.answerAliases ?? [];
  const scoped = aliases.filter(({ name }) => key(name) === k).map(({ id }) => id);
  const kc = coreWords(input).join('');
  const exact = [...new Set([...scoped, ...(g.alias.get(k) ?? []), ...(kc && kc !== k ? g.alias.get(kc) ?? [] : [])])];
  const named = exact.filter((id) => key(g.entities.get(id)!.name) === k);
  const resolve = (ids: string[], how: 'exact' | 'surname' | 'fuzzy'): Verdict | undefined => {
    if (ids.length > 1) return { kind: 'ambiguous' };
    const [id] = ids;
    if (!id) return undefined;
    return used.has(id) ? { kind: 'duplicate', id } : { kind: 'accept', id, how };
  };

  const exactAnswer = resolve(named.filter((id) => answers.has(id)), 'exact') ??
    resolve(exact.filter((id) => answers.has(id)), 'exact');
  if (exactAnswer) return exactAnswer;

  if (k.length >= 4) {
    const surname = resolve(q.answers.filter((id) => surnamesOf(g, id).includes(k)), 'surname');
    if (surname) return surname;
  }

  // Multi-word short forms can omit a trailing descriptor ("cross country skiing").
  // For a single word, use known aliases unless it is an ambiguous beginning.
  if (!exact.length) {
    const typed = coreWords(input);
    const byPrefix = q.answers.filter((id) => {
      const e = g.entities.get(id)!;
      return isWordPrefix(typed, words(e.name)) || isWordPrefix(typed, coreWords(e.name));
    });
    if (typed.length > 1 || byPrefix.length > 1) {
      const prefix = resolve(byPrefix, 'exact');
      if (prefix) return prefix;
    }
  }

  if (exact.length) {
    if (exact.length === 1 && used.has(exact[0])) return { kind: 'duplicate', id: exact[0] };
    const candidates = named.length ? named : exact;
    const wrong = candidates.filter((id) => definitelyWrong(g, q, id));
    if (wrong.length === candidates.length) return { kind: 'wrong', id: wrong[0] };
    return { kind: 'unverified' };
  }

  // 4. Conservative fuzzy match, only if nothing outside the set is closer.
  const short = /^[a-z]{4}$/.test(k);
  const tol = short ? 1 : tolerance(k.length);
  if (tol > 0) {
    let bestDistance = tol + 1;
    const bestIds = new Set<string>();
    const answerKeys = new Set<string>();
    for (const id of answers) {
      const scopedKeys = aliases.filter((alias) => alias.id === id).map((alias) => key(alias.name));
      for (const cand of [...(g.keys.get(id) ?? []), ...surnamesOf(g, id), ...scopedKeys]) {
        answerKeys.add(cand);
        if (short && !isAdjacentSwap(k, cand)) continue;
        const d = distance(k, cand, tol);
        if (d > tol || d > bestDistance) continue;
        if (d < bestDistance) {
          bestDistance = d;
          bestIds.clear();
        }
        bestIds.add(id);
      }
    }
    if (bestIds.size === 1) {
      for (const [id, ks] of g.keys) {
        if (answers.has(id)) continue;
        for (const cand of [...ks, ...surnamesOf(g, id)]) {
          // A name shared by multiple places can still be clear in the clue's context.
          if (answerKeys.has(cand)) continue;
          // For four-letter typos only a competing swap counts; an archive of tens of
          // thousands of names always has some word one letter away.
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
  // x's own list for this relation is known to be partial: it can't be ruled out.
  if (q.dir === 'inv' && e.tags.includes(`open:${q.rel}`)) return false;
  if (q.closed) return true;
  if (q.rel === 'member_of' || q.rel === 'archive_fact' || x.startsWith('cls_')) return false;
  const def = REL[q.rel];
  if (!def) return false;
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
