import { key, stemKey } from '../engine/normalize';
import approvedAnswers from './approved-answers.json';

/**
 * Answers the owner approved from player reports ("This should count"), per
 * clue. Checked first by the matcher for that clue only: they never change a
 * question's answer list, so selection, difficulty and the Daily sequence stay
 * as they were. Added by `scripts/review/reports.ts approve`, never automatically.
 *
 * An entry either points at an archive entity (`answer`) or brings a new one
 * (`newAnswer`), which the graph adds with no edges (src/graph/data/knowledge.ts)
 * so the game can show and score it. Another entry may point at a new answer
 * by its id: several spellings of one drink are one answer, counted once.
 */
export interface NewAnswer {
  id: string;
  name: string;
  aliases?: string[];
  /**
   * The archive's 1-5 fame, for rarity points; default 2. At most 3: fame 4+ makes an
   * entity a candidate opener or fresh topic, and approvals must not change selection.
   */
  fame?: number;
}

export const NEW_ANSWER_FAME = 2;
export const MAX_NEW_ANSWER_FAME = 3;

export interface ApprovedAnswer {
  clueId: string;
  answer?: string;
  newAnswer?: NewAnswer;
  /** An extra spelling that counts, beside the guess and the answer's names. */
  alias?: string;
  /** What the player typed. */
  guess: string;
  /** YYYY-MM-DD. */
  approvedAt: string;
  note?: string;
}

/** New-answer ids carry this prefix, so they can't collide with archive ids. */
export const NEW_ANSWER_PREFIX = 'ap_';

export const APPROVED = approvedAnswers as ApprovedAnswer[];

/** The entity an entry approves. */
export const approvedId = (e: Pick<ApprovedAnswer, 'answer' | 'newAnswer'>) => e.newAnswer?.id ?? e.answer ?? '';

/** Every new answer, once each (the first entry that defines it wins). */
export function newAnswers(list: readonly ApprovedAnswer[] = APPROVED): (NewAnswer & { clueId: string })[] {
  const seen = new Map<string, NewAnswer & { clueId: string }>();
  for (const e of list) if (e.newAnswer && !seen.has(e.newAnswer.id)) seen.set(e.newAnswer.id, { ...e.newAnswer, clueId: e.clueId });
  return [...seen.values()];
}

/** Problems with the list, as readable lines; empty when it is fine. `known` says whether an archive entity exists. */
export function checkApproved(list: readonly ApprovedAnswer[], known: (id: string) => boolean): string[] {
  const problems: string[] = [];
  const defined = new Map<string, NewAnswer>();
  for (const e of list) {
    if (e.newAnswer) {
      const prev = defined.get(e.newAnswer.id);
      if (prev && prev.name !== e.newAnswer.name) problems.push(`${e.newAnswer.id} is defined twice with different names`);
      defined.set(e.newAnswer.id, e.newAnswer);
    }
  }
  list.forEach((e, i) => {
    const at = `entry ${i} (${e.clueId} / ${e.guess})`;
    if (!e.clueId || !e.clueId.includes('|')) problems.push(`${at}: clueId looks wrong`);
    if (!key(e.guess ?? '')) problems.push(`${at}: empty guess`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.approvedAt ?? '')) problems.push(`${at}: approvedAt must be YYYY-MM-DD`);
    if (!!e.answer === !!e.newAnswer) problems.push(`${at}: give exactly one of answer or newAnswer`);
    if (e.newAnswer) {
      if (!e.newAnswer.id.startsWith(NEW_ANSWER_PREFIX) || !/^[a-z0-9_]+$/.test(e.newAnswer.id)) problems.push(`${at}: new answer ids look like ${NEW_ANSWER_PREFIX}some_name`);
      if (!key(e.newAnswer.name)) problems.push(`${at}: new answer has no name`);
      const fame = e.newAnswer.fame ?? NEW_ANSWER_FAME;
      if (!Number.isInteger(fame) || fame < 1 || fame > MAX_NEW_ANSWER_FAME) problems.push(`${at}: fame must be 1-${MAX_NEW_ANSWER_FAME}`);
      if (known(e.newAnswer.id)) problems.push(`${at}: ${e.newAnswer.id} already exists in the archive`);
    }
    if (e.answer && !defined.has(e.answer) && !known(e.answer)) problems.push(`${at}: no entity ${e.answer}`);
  });
  return problems;
}

interface Compiled {
  id: string;
  keys: Set<string>;
  stems: Set<string>;
}

/**
 * Per clue: each approved answer with the spellings that count for it. The
 * entity's own archive name counts too (`nameOf`), but not its archive aliases,
 * which may mean something else in this clue.
 */
export function compileApproved(list: readonly ApprovedAnswer[], nameOf: (id: string) => string | undefined): Map<string, Compiled[]> {
  const news = new Map(newAnswers(list).map((n) => [n.id, n]));
  const byClue = new Map<string, Compiled[]>();
  for (const e of list) {
    const id = approvedId(e);
    if (!id) continue;
    const entries = byClue.get(e.clueId) ?? byClue.set(e.clueId, []).get(e.clueId)!;
    let c = entries.find((x) => x.id === id);
    if (!c) entries.push((c = { id, keys: new Set(), stems: new Set() }));
    const fresh = news.get(id);
    const names = [e.guess, e.alias, ...(fresh ? [fresh.name, ...(fresh.aliases ?? [])] : [nameOf(id)])];
    for (const n of names) {
      if (!n || !key(n)) continue;
      c.keys.add(key(n));
      c.stems.add(stemKey(n));
    }
  }
  return byClue;
}

/** The approved answer `input` names for clue `clueId`, if any. */
export function approvedMatch(byClue: Map<string, Compiled[]>, clueId: string, input: string): string | undefined {
  const entries = byClue.get(clueId);
  if (!entries) return undefined;
  const k = key(input);
  const s = stemKey(input);
  return entries.find((c) => c.keys.has(k))?.id ?? entries.find((c) => c.stems.has(s))?.id;
}
