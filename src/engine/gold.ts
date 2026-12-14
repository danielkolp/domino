import { hash } from './rng';
import type { Domain } from '../graph/schema';
import type { Link } from './game';

export type Target = { label: string; matches: (name: string) => boolean };

const letters = (name: string) => name.match(/\p{L}/gu)?.length ?? 0;
const words = (name: string) => name.trim().split(/\s+/).length;
const initial = (name: string) => name.normalize('NFD').toUpperCase().match(/\p{L}/u)?.[0];

/** Optional collectibles only. No extra points or changes to the run's random stream.
 * Use the archive name on the domino, so shortcuts and spelling fixes count equally. */
export function targetFor(seed: string, names: string[]): Target {
  const solve = { label: 'Any correct answer', matches: () => true };
  if (names.length < 4) return solve;
  const choices: Target[] = [
    { label: 'One word', matches: s => words(s) === 1 },
    { label: 'Two words', matches: s => words(s) === 2 },
    { label: '3+ words', matches: s => words(s) >= 3 },
    { label: '5 letters or fewer', matches: s => letters(s) > 0 && letters(s) <= 5 },
    { label: '8+ letters', matches: s => letters(s) >= 8 },
    { label: '12+ letters', matches: s => letters(s) >= 12 },
    { label: 'Double letter', matches: s => /(\p{L})\1/iu.test(s) },
    { label: 'Ends in a vowel', matches: s => /[aeiou]$/i.test(s.normalize('NFD').replace(/\p{M}/gu, '')) },
  ];
  const initials = new Map<string, number>();
  for (const name of names) {
    const first = initial(name);
    if (first && /^[A-Z]$/.test(first)) initials.set(first, (initials.get(first) ?? 0) + 1);
  }
  for (const [first, count] of initials) {
    if (count >= Math.max(2, names.length * .05)) {
      choices.push({ label: 'Starts with ' + first, matches: s => initial(s) === first });
    }
  }
  const possible = choices.filter(({ matches }) => {
    const count = names.filter(matches).length;
    return count >= 2 && count < names.length;
  });
  return possible.length ? possible[hash(seed) % possible.length] : solve;
}

export function gild(chain: Link[], topic: Domain, target: Target, name: string): Link[] {
  const last = chain.at(-1);
  if (!last || !target.matches(name) || chain.some(l => l.n === last.n && l.gold)) return chain;
  return [...chain.slice(0, -1), { ...last, gold: topic }];
}
