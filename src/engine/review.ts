import type { Graph } from '../graph/graph';
import { resolvedQid } from '../graph/data/qids';
import { APPROVED, approvedId } from '../knowledge/approved';
import type { Entity } from '../graph/schema';
import type { Link } from './game';
import { autoAliases, key } from './normalize';
import { explain, extraQuestionsFor, questionsFor, type Question } from './questions';
import { rarity } from './rarity';

export function reviewQuestion(g: Graph, id: string) {
  const subject = id.split('|')[0];
  const list = id.includes('|extra_') ? extraQuestionsFor(g, subject) : questionsFor(g, subject);
  return list.find(q => q.id === id);
}

export interface AnswerRow {
  id: string;
  name: string;
  points: number;
  yours: boolean;
  verified: boolean;
  url?: string;
  aliases: string[];
  search: string[];
}

/** Called only when the player opens a question in Results. A question can have
 * tens of thousands of answers. Rarity depends only on fame within this list. */
export function reviewAnswers(g: Graph, q: Question, chain: Link[], entity: (id: string) => Entity | undefined): AnswerRow[] {
  const yours = new Map(chain.filter(l => l.questionId === q.id).map(l => [l.answer, l]));
  const points = new Map<number, number>();
  const specific = new Map<string, string[]>();
  for (const { id, name } of q.answerAliases ?? []) {
    const list = specific.get(id) ?? [];
    list.push(name);
    specific.set(id, list);
  }
  const accepted = new Set(q.answers);
  for (const entry of APPROVED) {
    if (entry.clueId !== q.id) continue;
    const id = approvedId(entry);
    if (!g.entities.has(id)) continue;
    specific.set(id, [...(specific.get(id) ?? []), entry.guess, ...(entry.alias ? [entry.alias] : [])]);
  }
  const rows: AnswerRow[] = [];
  for (const id of new Set([...accepted, ...specific.keys(), ...yours.keys()])) {
    const link = yours.get(id);
    const e = entity(id);
    const name = e?.name ?? link?.typed ?? id;
    const fame = e?.fame ?? 1;
    let value = link?.points ?? (accepted.has(id) ? points.get(fame) : undefined);
    if (value === undefined) {
      value = rarity(g, q, id, e).points;
      if (accepted.has(id)) points.set(fame, value);
    }
    const aliases = [...new Set([...(specific.get(id) ?? []), ...(e?.preferredAliases ?? []), ...(e?.aliases ?? []),
      ...autoAliases(name, e?.type === 'person' ? 'person' : undefined)])].filter(a => a && a !== name);
    const qid = e?.qid ?? /^(?:wd|ext)_(Q\d+)$/.exec(id)?.[1] ?? resolvedQid(id);
    rows.push({
      id, name, aliases, points: value, yours: !!link, verified: !!link?.verified,
      url: qid ? 'https://www.wikidata.org/wiki/' + qid : undefined,
      search: [name, ...aliases].map(key),
    });
  }
  return rows.sort((a, b) => Number(b.yours) - Number(a.yours) || b.points - a.points || a.name.localeCompare(b.name, 'en'));
}

export function reviewReason(g: Graph, q: Question, id: string) {
  if (APPROVED.some(a => a.clueId === q.id && approvedId(a) === id)) return 'Reviewed and accepted for this clue.';
  if (!q.answers.includes(id)) return 'Verified against a matching record during this run.';
  return explain(g, q, id);
}
