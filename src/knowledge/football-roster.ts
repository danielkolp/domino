import type { Question } from '../engine/questions';
import { key } from '../engine/normalize';
import type { ExternalAnswer } from '../engine/verify';
import type { Graph } from '../graph/build';

export type Footballer = [qid: number, name: string, clubs: number[], countries: number[], woman?: 1];
export type FootballPage = Record<string, Footballer[]>;

export function footballPage(answerKey: string): string {
  let hash = 2166136261;
  for (let i = 0; i < answerKey.length; i++) hash = Math.imul(hash ^ answerKey.charCodeAt(i), 16777619);
  return (hash & 255).toString(16).padStart(2, '0');
}

type Scope = (player: Footballer) => boolean;

function rosterScope(g: Graph, q: Question): Scope | null {
  if (q.closed || q.dir !== 'inv') return null;
  if (q.rel === 'member_of') {
    if (q.subject === 'kg_footballer' || q.subject === 'kg_sportsperson') return () => true;
    if (q.subject === 'kg_woman') return (player) => player[4] === 1;
    return null;
  }
  const qid = g.entities.get(q.subject)?.qid;
  if (!qid || !/^Q[1-9]\d*$/.test(qid)) return null;
  const id = Number(qid.slice(1));
  if (q.rel === 'citizen_of') {
    if (q.group === 'footballer') return (player) => player[3].includes(id);
    if (q.group === 'woman') return (player) => player[4] === 1 && player[3].includes(id);
  }
  if (q.rel === 'plays_for' && q.group === 'footballer') return (player) => player[2].includes(id);
  return null;
}

export function hasFootballRoster(g: Graph, q: Question): boolean {
  return rosterScope(g, q) !== null;
}

export async function lookupFootballRoster(
  g: Graph,
  q: Question,
  input: string,
  pages: Map<string, FootballPage>,
  signal: AbortSignal,
): Promise<ExternalAnswer | null> {
  const applies = rosterScope(g, q);
  if (!applies || signal.aborted || input.length > 100) return null;
  const name = key(input);
  if (!name) return null;
  const bucket = footballPage(name);
  let page = pages.get(bucket);
  if (!page) {
    const base = import.meta.env?.BASE_URL ?? '/';
    try {
      const response = await fetch(`${base}data/football-roster/${bucket}.json`, { signal });
      if (!response.ok) return null;
      page = await response.json() as FootballPage;
      if (signal.aborted) return null;
      pages.set(bucket, page);
      if (pages.size > 16) pages.delete(pages.keys().next().value!);
    } catch {
      return null;
    }
  }
  const matching = (Object.hasOwn(page, name) ? page[name] : []).filter(applies);
  if (matching.length !== 1) return null;
  const [[id, label, clubs, countries]] = matching;
  return { qid: `Q${id}`, label, linked: [...clubs, ...countries].map((item) => `Q${item}`) };
}
