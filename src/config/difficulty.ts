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
  /** How far below and above `target` a question may sit when the node offers one that fits. */
  band?: readonly [below: number, above: number];
  /** Hop to a neighbour when every question here is too easy (otherwise only when too hard). */
  climb?: boolean;
}

export const TIERS: Tier[] = [
  { index: 0, roman: 'I', label: 'ACCESSIBLE', from: 1, to: 3, seconds: 60, target: 1.3 },
  { index: 1, roman: 'II', label: 'INTERMEDIATE', from: 4, to: 6, seconds: 50, target: 2.2 },
  { index: 2, roman: 'III', label: 'ADVANCED', from: 7, to: 10, seconds: 45, target: 2.9 },
  { index: 3, roman: 'IV', label: 'EXPERT', from: 11, to: 15, seconds: 40, target: 3.4 },
  { index: 4, roman: 'V', label: 'OBSCURE', from: 16, to: 20, seconds: 35, target: 3.8 },
  { index: 5, roman: 'VI', label: 'NIGHTMARE', from: 21, to: Infinity, seconds: 30, target: 4.1 },
];

export function tierFor(questionNumber: number): Tier {
  return TIERS.find((t) => questionNumber >= t.from && questionNumber <= t.to) ?? TIERS[TIERS.length - 1];
}

/**
 * Difficulty modes choose *which questions* a run asks, never how long the
 * player has: every mode uses the same clock (`TIERS[].seconds`). Each mode has
 * its own target per tier, so Easy stays on broad prompts ("Name a woman.")
 * while Hard moves quickly to questions with one or two answers.
 */
export const DIFFICULTIES = {
  relaxed: {
    label: 'Easy',
    blurb: 'Broad prompts with many answers',
    targets: [1, 1, 1.2, 1.5, 1.8, 2.1],
    band: [9, 0.9],
  },
  classic: {
    label: 'Medium',
    blurb: 'Starts broad, gets specific',
    targets: TIERS.map((t) => t.target),
    band: [1.4, 1.4],
  },
  expert: {
    label: 'Hard',
    blurb: 'Specific facts from the start',
    targets: [2.6, 3.1, 3.5, 3.9, 4.2, 4.4],
    band: [1, 9],
    climb: true,
  },
} as const satisfies Record<string, { label: string; blurb: string; targets: readonly number[]; band: readonly [number, number]; climb?: boolean }>;

export type Difficulty = keyof typeof DIFFICULTIES;

export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && Object.hasOwn(DIFFICULTIES, value);
}

/** The tier for question `n` with the mode's question target. The clock is the same in every mode. */
export function runTier(questionNumber: number, difficulty: Difficulty = 'classic'): Tier {
  const tier = tierFor(questionNumber);
  const mode = DIFFICULTIES[difficulty];
  return {
    ...tier,
    target: mode.targets[tier.index] ?? tier.target,
    band: mode.band,
    ...('climb' in mode && { climb: mode.climb }),
  };
}

/**
 * Crowd answers ("Name 20 women."): every question asks for many different
 * answers at once. How many grows with the chain (the last value repeats) and
 * with the difficulty mode; the clock is a base plus a fixed time per answer.
 */
export const CROWD = {
  needs: {
    relaxed: [5, 8, 10, 12, 15, 20],
    classic: [10, 12, 15, 20, 25, 30, 40, 50],
    expert: [20, 25, 30, 40, 50],
  } satisfies Record<Difficulty, number[]>,
  baseSeconds: 20,
  secondsPerAnswer: 6,
};

export function crowdNeed(questionNumber: number, difficulty: Difficulty = 'classic'): number {
  const needs = CROWD.needs[difficulty];
  return needs[Math.min(Math.max(0, questionNumber - 1), needs.length - 1)];
}

/** 0 → 1 visual/aural tension, continuous across the run. */
export function tensionFor(questionNumber: number): number {
  return Math.min(1, Math.max(0, (questionNumber - 1) / 22));
}

/**
 * Question difficulty model (engine/selector.ts → difficultyOf).
 *
 * Difficulty is about recall: how hard is it for an ordinary player to come up
 * with *any* correct answer? "Name a woman" has hundreds of famous answers and
 * is trivial; "Name an astronomer born in Germany" combines two conditions and
 * has one or two well-known answers, so it is not, even though Kepler is famous.
 */
export const DIFFICULTY = {
  /** Per fame point below 5 of the most famous valid answer. */
  answerObscurity: 0.75,
  /** Per fame point below 5 of the subject being asked about. */
  subjectObscurity: 0.45,
  /** Per fame point below 5 when the subject is a category ("Name a monotreme"). */
  categoryObscurity: 0.9,
  /** How much each answer adds to the pool a player can draw on, by fame 0–5. */
  fameWeight: [0, 0.005, 0.02, 0.15, 0.45, 1],
  /** Discount per doubling of the recallable pool beyond the best-known answer. */
  breadth: 0.35,
  maxBreadth: 2.5,
  /** Two conditions at once ("an astronomer" + "born in Germany"). */
  conjunction: 0.8,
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
  /**
   * Pull towards answers whose own questions can hit the target: per point of
   * distance between the target and the closest question at the likely answers.
   */
  lookFit: 1.0,
  /**
   * Penalty for "In which city was X born?"-style lookups: recall of a single
   * record, not brainstorming. Half as much for "Name a chemist born in Moscow".
   */
  birthLookup: 0.8,
  /** Bonus for hand-written, edge-specific questions. */
  curatedBonus: 0.5,
  /** Random jitter amplitude (seeded). */
  jitter: 0.6,
  /** Weighted pick among the top N. */
  topWeights: [0.55, 0.3, 0.15],
  /** Penalty when the answers sit next to topics already visited (chess → knight → pawn → chess). */
  loopBack: 2.6,
  /** Penalty when nobody could plausibly name an answer (no well-known entry). */
  noFamous: 2.8,
  /** Smaller penalty when only one well-known answer exists. */
  fewFamous: 0.8,
  /** Tiers I–II: penalty for single-answer questions (hard to guess, easy to miss). */
  singleAnswerEarly: 1.4,
  /** Bonus per well-known answer (up to four). */
  brainstorm: 0.25,
  /** Penalty for a question the player met in a recent run. */
  seenBefore: 2.4,
  /** Crowd answers: penalty when a bank has fewer well-known answers than asked for (scaled 0–1). */
  crowdShort: 3,
};
