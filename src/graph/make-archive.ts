import { promptGroupData } from '../engine/selector';
import { packGraph } from './archive';
import { getGraph } from './index';

/** The archive the browser loads, as JSON. Runs in Node at build time (see vite.config.ts). */
export function archiveJson(): string {
  const g = getGraph();
  return JSON.stringify({ ...packGraph(g), prompts: promptGroupData(g) });
}
