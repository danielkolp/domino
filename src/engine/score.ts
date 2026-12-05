import type { Link, Run } from './game';

/**
 * Score: the rarity points of every answer, each times the multiplier its round
 * was played at. Always derived from the chain, never accumulated, so the number
 * on screen and the number submitted can't drift apart.
 */

/** Multiplier by level: each correct Risky round raises the level by one. */
export const MULTS = [1, 1.5, 2, 2.5, 3] as const;
export const MAX_LEVEL = MULTS.length - 1;

export const multAt = (level: number) => MULTS[Math.max(0, Math.min(MAX_LEVEL, level))];

export const linkScore = (l: Pick<Link, 'points' | 'scored'>) => l.scored ?? l.points ?? 0;

export const scoreOf = (chain: readonly Pick<Link, 'points' | 'scored'>[]) => chain.reduce((sum, l) => sum + linkScore(l), 0);

/** Classic: free play with routes, Ricochet and a multiplier. Daily and Crazy never are. */
export const isClassic = (run: Pick<Run, 'classic'>) => !!run.classic;
