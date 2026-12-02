/**
 * Difficulty balancing. Every number that shapes the curve lives here.
 * `target` is the question difficulty (1–6 scale, see engine/selector.ts)
 * the selector aims for at that tier.
 */
export interface Tier {
  index: number;
  roman: string;
  label: string;
  from: number;
  to: number; // inclusive; Infinity for the last tier
  seconds: number;
  target: number;
}

export const TIERS: Tier[] = [
  { index: 0, roman: 'I', label: 'ACCESSIBLE', from: 1, to: 3, seconds: 60, target: 1.3 },
  { index: 1, roman: 'II', label: 'INTERMEDIATE', from: 4, to: 6, seconds: 50, target: 2.3 },
  { index: 2, roman: 'III', label: 'ADVANCED', from: 7, to: 10, seconds: 45, target: 3.1 },
  { index: 3, roman: 'IV', label: 'EXPERT', from: 11, to: 15, seconds: 40, target: 3.9 },
  { index: 4, roman: 'V', label: 'OBSCURE', from: 16, to: 20, seconds: 35, target: 4.6 },
  { index: 5, roman: 'VI', label: 'NIGHTMARE', from: 21, to: Infinity, seconds: 30, target: 5.3 },
];

export function tierFor(questionNumber: number): Tier {
  return TIERS.find((t) => questionNumber >= t.from && questionNumber <= t.to) ?? TIERS[TIERS.length - 1];
}

export const DIFFICULTIES = {
  relaxed: { label: 'Relaxed', timeScale: 1.5, targetShift: -0.65 },
  classic: { label: 'Classic', timeScale: 1, targetShift: 0 },
  expert: { label: 'Expert', timeScale: 0.55, targetShift: 2 },
} as const;

export type Difficulty = keyof typeof DIFFICULTIES;

export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && Object.hasOwn(DIFFICULTIES, value);
}

export function runTier(questionNumber: number, difficulty: Difficulty = 'classic'): Tier {
  const tier = tierFor(questionNumber);
  if (difficulty === 'classic') return tier;
  const profile = DIFFICULTIES[difficulty];
  return {
    ...tier,
    seconds: Math.round(tier.seconds * profile.timeScale),
    target: Math.max(1, Math.min(6, tier.target + profile.targetShift)),
  };
}

/** 0 → 1 visual/aural tension, continuous across the run. */
export function tensionFor(questionNumber: number): number {
  return Math.min(1, Math.max(0, (questionNumber - 1) / 22));
}

/** Question difficulty model (engine/selector.ts → difficultyOf). */
export const DIFFICULTY = {
  /** Per fame point below 5 of the most famous valid answer. */
  answerObscurity: 0.75,
  /** Per fame point below 5 of the subject being asked about. */
  subjectObscurity: 0.45,
  /** Large answer sets are forgiving: −setDiscount·log2(n), capped. */
  setDiscount: 0.32,
  maxSetDiscount: 1.2,
  /** Answer name appears in the question ("Who founded Porsche?"). */
  leakDiscount: 0.9,
};

export const SELECTOR = {
  /** Weight of |difficulty − target|. */
  fit: 1.0,
  /** Extra fit weight by the last tier (linear ramp from tier I). */
  fitRamp: 1.5,
  /** Extra penalty when a question is far easier than the tier wants. */
  tooEasy: 0.6,
  /** Bonus for dragging the player into a new domain. */
  domainShift: 0.7,
  /** Penalty when the domain repeats the last two questions. */
  domainRepeat: 0.9,
  /** Penalty for reusing the previous relation. */
  relRepeat: 1.2,
  /** Penalty per use of the same relation family in the recent window. */
  relFatigue: 1.0,
  /** How many recent questions the fatigue window remembers. */
  fatigueWindow: 16,
  /** Late-tier pull towards answers that are less famous (harder next subjects). */
  descend: 1.2,
  /** Bonus for hand-written, edge-specific questions. */
  curatedBonus: 0.5,
  /** Random jitter amplitude (seeded). */
  jitter: 0.6,
  /** Weighted pick among the top N. */
  topWeights: [0.55, 0.3, 0.15],
};
