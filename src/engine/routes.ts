import { TOPICS } from '../config/topics';
import type { Graph } from '../graph/build';
import type { Domain } from '../graph/schema';
import type { Active } from './game';
import { key } from './normalize';
import { answerable, type Question } from './questions';
import type { Rng } from './rng';
import { promptKey, type Picked } from './selector';

/**
 * The fair pair behind a Classic fork. Safe is an ordinary linked clue near the
 * tier's target (the normal pick when it has a partner); Risky is a different
 * linked clue that is clearly harder but never thinner than that Safe, and
 * judgeable from bundled data so a slow lookup can't cost the bonus.
 * Every limit is a count, so the same run always gets the same fork.
 */
export const RISKY = {
  /** Risky must be at least this much harder than Safe... */
  gap: 0.4,
  /** ...and is chosen closest to Safe plus this. */
  aim: 0.8,
  /** Never more than this above the tier's target. */
  above: 1.5,
  /** Fewest open answers, whatever Safe has. */
  minOpen: 5,
  /** A Safe other than the normal pick must sit this close to the tier's target. */
  safeWindow: 1.2,
} as const;

/** Clues that could be a Risky side at all: enough open answers, judgeable offline. */
export function riskyPool(g: Graph, pool: readonly Picked[]): Picked[] {
  return pool.filter((p) => p.open >= RISKY.minOpen && answerable(g, p.question, true));
}

/**
 * The Risky partner for `safe` among `pool` (from riskyPool), or null. `used` holds
 * answers already given, `target` the tier's difficulty target; `rng` breaks ties.
 */
export function partnerFor(safe: Picked, pool: readonly Picked[], used: ReadonlySet<string>, target: number, rng: Rng): Picked | null {
  const sq = safe.question;
  const safeKey = promptKey(sq);
  const minDifficulty = safe.difficulty + RISKY.gap;
  const maxDifficulty = target + RISKY.above;
  const minOpen = Math.max(RISKY.minOpen, safe.open);
  const aim = safe.difficulty + RISKY.aim;
  if (minDifficulty > maxDifficulty) return null;
  let best: Picked[] = [];
  let bestDistance = Infinity;
  for (const p of pool) {
    const q = p.question;
    if (p.open < minOpen || p.difficulty < minDifficulty || p.difficulty > maxDifficulty) continue;
    if (q.subject === sq.subject || q.id === sq.id || promptKey(q) === safeKey) continue;
    // Neither topic shown on the chooser may be an open answer of the other side.
    if (q.answers.includes(sq.subject) || (sq.answers.includes(q.subject) && !used.has(q.subject))) continue;
    const distance = Math.round(Math.abs(p.difficulty - aim) * 1000);
    if (distance < bestDistance) [best, bestDistance] = [[p], distance];
    else if (distance === bestDistance) best.push(p);
  }
  if (!best.length) return null;
  best.sort((x, y) => (x.question.id < y.question.id ? -1 : 1));
  return best[Math.floor(rng() * best.length)];
}

/** Does `text` name one of the clue's answers? */
function namesAnswer(g: Graph, q: Question, text: string): boolean {
  const t = key(text);
  if (!t) return false;
  for (const id of q.answers) {
    const names = g.keys.get(id) ?? [key(g.entities.get(id)?.name ?? '')];
    if (names.some((k) => k === t || (k.length >= 4 && t.includes(k)))) return true;
  }
  return false;
}

export interface RoutePreview {
  /** What the clue is about: the subject's name, or a broader label if that name would give an answer away. */
  topic: string;
  domain: Domain;
}

/** The route chooser shows the topic, never the clue. */
export function routePreview(g: Graph, side: Active): RoutePreview {
  const q = side.picked.question;
  const domain = side.picked.domain;
  const subject = g.entities.get(side.subject);
  const hubs = (g.out.get(side.subject) ?? []).filter((e) => e.rel === 'member_of').map((e) => g.entities.get(e.o)?.noun).filter((x): x is string => !!x);
  const options = [subject?.name, ...hubs.map((noun) => noun.charAt(0).toUpperCase() + noun.slice(1))];
  const topic = options.find((x) => !!x && !namesAnswer(g, q, x)) ?? TOPICS[domain].label;
  return { topic, domain };
}
