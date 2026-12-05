import { TOPICS } from '../config/topics';
import type { Graph } from '../graph/build';
import type { Domain } from '../graph/schema';
import type { Active } from './game';
import { key } from './normalize';
import { answerable, type Question } from './questions';
import { candidates, difficultyOf, promptKey, type PickContext, type Picked } from './selector';

/**
 * The fair pair behind a Classic fork. Safe is the clue the normal rules pick;
 * Risky is a different linked clue that is clearly harder but never thinner,
 * and judgeable from bundled data so a slow lookup can't cost the bonus.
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
} as const;

/** The best Risky clue among questions about `nodes`, or null. `ctx.rng` breaks ties. */
export function riskyFor(g: Graph, safe: Active, nodes: readonly string[], ctx: PickContext): Picked | null {
  const sq = safe.picked.question;
  const safeKey = promptKey(sq);
  const safeAnswers = new Set(sq.answers);
  const minDifficulty = safe.picked.difficulty + RISKY.gap;
  const maxDifficulty = ctx.tier.target + RISKY.above;
  const minOpen = Math.max(RISKY.minOpen, safe.picked.open);
  const aim = safe.picked.difficulty + RISKY.aim;
  if (minDifficulty > maxDifficulty) return null;
  const inRange = (d: number) => d >= minDifficulty && d <= maxDifficulty;
  const search: PickContext = {
    ...ctx,
    need: safe.need,
    shallow: true,
    // A single-answer clue's difficulty depends on the question alone, so it is checked before scanning answers.
    prefilter: (q) => q.answers.length >= minOpen && q.subject !== sq.subject && q.id !== sq.id && promptKey(q) !== safeKey
      && !q.answers.includes(sq.subject) && answerable(g, q, true) && (!!safe.need || inRange(difficultyOf(g, q, q.answers))),
    admit: (_q, open, d) => open >= minOpen && inRange(d),
  };
  let best: Picked[] = [];
  let bestDistance = Infinity;
  for (const node of nodes) {
    // A subject the Safe clue would accept as an answer would give Safe away on the chooser.
    if (node === sq.subject || safeAnswers.has(node)) continue;
    for (const p of candidates(g, node, search)) {
      const distance = Math.round(Math.abs(p.difficulty - aim) * 1000);
      if (distance < bestDistance) [best, bestDistance] = [[p], distance];
      else if (distance === bestDistance) best.push(p);
    }
  }
  if (!best.length) return null;
  best.sort((x, y) => (x.question.id < y.question.id ? -1 : 1));
  return best[Math.floor(ctx.rng() * best.length)];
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
