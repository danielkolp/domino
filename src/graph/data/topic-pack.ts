import { entities, module, type Row } from '../dsl';
import type { Domain, Edge } from '../schema';

type Term = string | [name: string, fame: number, aliases?: string];
type Clue = [subject: Term, answer: Term, question: string, explanation: string, inverseQuestion?: string];
type Group = [name: string, memberNoun: string, clues: Clue[]];

/** A small topic pack with category questions and individually written connections. */
export function topicPack(topic: Domain, groups: Group[]) {
  const rows = new Map<string, Row>();
  const edges: Edge[] = [];
  const starters: string[] = [];
  function add(term: Term): string {
    const [name, fame, aliases] = typeof term === 'string' ? [term, 4, undefined] : term;
    if (name.startsWith('@')) return name.slice(1);
    const id = `${topic}_${name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`;
    if (!rows.has(id)) rows.set(id, [id, name, 'concept', fame, { a: aliases }]);
    return id;
  }
  for (const [name, noun, clues] of groups) {
    const hub = add([name, 5]);
    rows.set(hub, [hub, name, 'hub', 5, { noun }]);
    starters.push(hub);
    for (const [subject, answer, q, note, qi] of clues) {
      const s = add(subject);
      const o = add(answer);
      edges.push({ s, rel: 'member_of', o: hub, topic });
      edges.push({ s, rel: 'archive_fact', o, q, note, qi, topic });
    }
  }
  return { data: module(entities(topic, [...rows.values()]), edges), starters };
}
