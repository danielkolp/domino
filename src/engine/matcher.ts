import { surnamesOf, type Graph } from '../graph/build';
import { REL } from '../graph/relations';
import { distance, key, tolerance } from './normalize';
import type { Question } from './questions';

export type Verdict =
  | { kind: 'accept'; id: string; how: 'exact' | 'surname' | 'fuzzy' }
  | { kind: 'wrong'; id: string }
  | { kind: 'duplicate'; id: string }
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

  const open = q.answers.filter((id) => !used.has(id));
  const aliases = q.answerAliases ?? [];
  const scoped = aliases.filter(({ name }) => key(name) === k).map(({ id }) => id);
  const exact = [...scoped, ...(g.alias.get(k) ?? [])];

  // 1. Exact alias hit on a live answer.
  const hit = exact.find((id) => open.includes(id));
  if (hit) return { kind: 'accept', id: hit, how: 'exact' };

  // 1b. Surname inside the answer set ("Porsche" -> Ferdinand Porsche). Every match
  // is a correct answer, so when several people share it, take the best known.
  if (k.length >= 4) {
    const bySurname = open.filter((id) => surnamesOf(g, id).includes(k));
    if (bySurname.length) {
      const best = bySurname.sort((x, y) => g.entities.get(y)!.fame - g.entities.get(x)!.fame || (x < y ? -1 : 1))[0];
      return { kind: 'accept', id: best, how: 'surname' };
    }
  }

  // 2. Already in the chain.
  const dup = exact.find((id) => used.has(id) && q.answers.includes(id)) ??
    exact.find((id) => used.has(id));
  if (dup) return { kind: 'duplicate', id: dup };

  // 3. Exact archive entity that isn't an answer: wrong only if provably so.
  if (exact.length) {
    const wrong = exact.filter((id) => definitelyWrong(g, q, id));
    if (wrong.length === exact.length) return { kind: 'wrong', id: wrong[0] };
    return { kind: 'unverified' };
  }

  // 4. Conservative fuzzy match, only if nothing outside the set is closer.
  const short = /^[a-z]{4}$/.test(k);
  const tol = short ? 1 : tolerance(k.length);
  if (tol > 0) {
    let bestDistance = tol + 1;
    const bestIds = new Set<string>();
    const answerKeys = new Set<string>();
    for (const id of open) {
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
      const openSet = new Set(open);
      for (const [id, ks] of g.keys) {
        if (openSet.has(id)) continue;
        for (const cand of [...ks, ...surnamesOf(g, id)]) {
          // A name shared by multiple places can still be clear in the clue's context.
          if (answerKeys.has(cand)) continue;
          if (distance(k, cand, bestDistance) <= bestDistance) return { kind: 'unverified' };
        }
      }
      const [id] = bestIds;
      return { kind: 'accept', id, how: 'fuzzy' };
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
  if (q.dir === 'edge' || q.dir === 'edgeInv') return true;
  // Membership banks list examples. An entity's archive type doesn't prove it
  // can't belong (a country and its national team can share the same name).
  if (q.rel === 'member_of' && !q.closed) return false;
  if (!q.answerTypes.includes(e.type)) return true;
  // x's own list for this relation is known to be partial: it can't be ruled out.
  if (q.dir === 'inv' && e.tags.includes(`open:${q.rel}`)) return false;
  if (q.closed) return true;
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
    if (invClosed && !subjectOpen && theirs.length > 0 && !theirs.some((ed) => ed.s === q.subject)) return true;
  }
  return false;
}
