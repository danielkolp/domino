import { DOMAINS, type Domain } from '../graph/schema';

type Trophy = { name: string; points: number };
export type Collection = Partial<Record<Domain, Trophy>>;
const key = 'domino:gold:v1';

export function readCollection(): Collection {
  const result: Collection = {};
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    for (const topic of DOMAINS) {
      const t = saved?.[topic];
      if (typeof t?.name === 'string' && Number.isFinite(t.points)) result[topic] = t;
    }
  } catch { /* Storage can be blocked in private mode. */ }
  return result;
}

export function collect(topic: Domain, trophy: Trophy) {
  const book = readCollection();
  if ((book[topic]?.points ?? 0) >= trophy.points) return 'Gold tile';
  const message = book[topic] ? 'New tile best' : 'New gold tile';
  try {
    localStorage.setItem(key, JSON.stringify({ ...book, [topic]: trophy }));
    return message;
  } catch { return 'Gold tile'; }
}
