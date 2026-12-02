import { getGraph } from '../src/graph/index';
import { questionsFor, type Question } from '../src/engine/questions';

export const g = getGraph();

export function q(id: string): Question {
  const node = id.split('|')[0];
  const hit = questionsFor(g, node).find((x) => x.id === id);
  if (!hit) {
    const ids = questionsFor(g, node).map((x) => x.id);
    throw new Error(`No question ${id}. Available: ${ids.join(', ')}`);
  }
  return hit;
}

export const none = new Set<string>();
