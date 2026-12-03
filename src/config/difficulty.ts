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
  { index: 0, roman: 'I', label: 'ACCESSIBLE', from: 1, to: 3, seconds: 60, target: 1.2 },
  { index: 1, roman: 'II', label: 'INTERMEDIATE', from: 4, to: 6, seconds: 55, target: 1.8 },
  { index: 2, roman: 'III', label: 'ADVANCED', from: 7, to: 10, seconds: 50, target: 2.3 },
  { index: 3, roman: 'IV', label: 'EXPERT', from: 11, to: 15, seconds: 45, target: 2.8 },
  { index: 4, roman: 'V', label: 'OBSCURE', from: 16, to: 20, seconds: 40, target: 3.2 },
  { index: 5, roman: 'VI', label: 'NIGHTMARE', from: 21, to: Infinity, seconds: 35, target: 3.6 },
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
  // The original keys keep saved preferences and personal bests usable.
  relaxed: { label: 'Easy', detail: 'Broad, familiar clues', targetShift: [-0.65, -1.9], openingSample: 10, openingFit: 3, openingBreadth: 1.6, clueFit: 2, linkTolerance: 0.3 },
  classic: { label: 'Medium', detail: 'Everyday trivia', targetShift: [0, 0], openingSample: 8, openingFit: 1, openingBreadth: 1.2, clueFit: 1, linkTolerance: Infinity },
  hard: { label: 'Hard', detail: 'More specific clues', targetShift: [0.6, 0.6], openingSample: 10, openingFit: 1.15, openingBreadth: 0.95, clueFit: 2, linkTolerance: 0.45 },
  expert: { label: 'Expert', detail: 'Deep cuts', targetShift: [1.2, 1.2], openingSample: 12, openingFit: 1.25, openingBreadth: 0.75, clueFit: 2.5, linkTolerance: 0.4 },
  deathwish: { label: 'Deathwish', detail: 'The toughest clues', targetShift: [2, 2], openingSample: 18, openingFit: 1.45, openingBreadth: 0.45, clueFit: 3, linkTolerance: 0.35 },
} as const;

export type Difficulty = keyof typeof DIFFICULTIES;

export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && Object.hasOwn(DIFFICULTIES, value);
}

/** The tier for question `n` with the mode's question target. The clock is the same in every mode. */
export function runTier(questionNumber: number, difficulty: Difficulty = 'classic'): Tier {
  const tier = tierFor(questionNumber);
  if (difficulty === 'classic') return tier;
  const profile = DIFFICULTIES[difficulty];
  const [first, last] = profile.targetShift;
  const shift = first + (last - first) * (tier.index / (TIERS.length - 1));
  return {
    ...tier,
    target: Math.max(1, Math.min(6, tier.target + shift)),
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
    hard: [15, 20, 25, 30, 40, 50],
    expert: [20, 25, 30, 40, 50],
    deathwish: [25, 30, 40, 50],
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
  conjunction: 1.3,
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
  /** Bonus for moving to a *neighbouring* domain (never a random one). */
  domainShift: 0.5,
  /** Penalty for jumping to an unrelated domain. */
  domainJump: 1.6,
  /** Penalty when the domain repeats the last two questions. */
  domainRepeat: 0.9,
  /** Penalty per earlier question in the same domain within the last `domainWindow`, beyond the first. */
  domainFatigue: 0.85,
  domainWindow: 6,
  /** After this many questions in one domain, a linked subject from another domain is no longer "off topic". */
  domainStreak: 3,
  /** Penalty for reusing the previous relation. */
  relRepeat: 1.2,
  /** Penalty per use of the same relation family in the recent window. */
  relFatigue: 1.3,
  /** How many recent questions the fatigue window remembers. */
  fatigueWindow: 16,
  /** Late-tier pull towards answers that are less famous (harder next subjects). */
  descend: 1.2,
  /** Bonus for hand-written, edge-specific questions. */
  curatedBonus: 0.1,
  /** Random jitter amplitude (seeded). */
  jitter: 1.1,
  /** Weighted pick among the top N. */
  topWeights: [0.34, 0.24, 0.18, 0.13, 0.11],
};

/**
 * Question quality floors by tier index. A question is only asked when somebody
 * who knows the subject can brainstorm an answer: its best-known valid answer
 * must be at least this famous (1–5), and the subject at least `subjectFame`.
 */
export const QUALITY = {
  answerFame: [3, 3, 3, 2, 2, 2],
  subjectFame: [3, 3, 2, 2, 2, 2],
  /** A single-answer question must be this easy before tier IV. */
  singleAnswerFame: 4,
  /** Preferred minimum size of an open answer set for "Name …" questions. */
  minChoices: 3,
  /** Penalty for questions with a single valid answer. */
  singlePenalty: 1.9,
  /** Penalty per recent visit to the same topic hub. */
  hubRepeat: 0.9,
  /** A sibling/pivot question whose topic differs from the answer's own topic. */
  offTopic: 2.4,
  /** Penalty per recent question about the same type of subject (countries, treaties …). */
  subjectTypeRepeat: 0.55,
  /** Relation families that are overused by the archive's shape. */
  familyBias: { born: -0.9, died: -0.9, borders: -0.4 } as Record<string, number>,
};

/** Domains that sit next to each other: pivots and domain shifts stay within these. */
export const DOMAIN_NEIGHBOURS: Record<string, string[]> = {
  geography: ['history', 'language', 'nature', 'transport', 'architecture', 'weather', 'food', 'sports'],
  history: ['geography', 'philosophy', 'myth', 'language', 'literature', 'architecture', 'sports', 'pop', 'science'],
  science: ['math', 'space', 'technology', 'nature', 'philosophy', 'weather'],
  space: ['science', 'technology', 'math'],
  math: ['science', 'philosophy', 'technology', 'games'],
  literature: ['language', 'film', 'philosophy', 'history', 'myth', 'pop', 'art'],
  music: ['film', 'pop', 'art', 'language', 'literature'],
  film: ['music', 'pop', 'literature', 'art', 'games'],
  philosophy: ['history', 'science', 'literature', 'myth', 'math'],
  language: ['literature', 'geography', 'history'],
  technology: ['science', 'games', 'transport', 'space', 'math'],
  nature: ['science', 'geography', 'food', 'weather'],
  art: ['architecture', 'music', 'film', 'history', 'literature', 'pop'],
  myth: ['history', 'literature', 'art', 'philosophy'],
  sports: ['soccer', 'games', 'pop', 'history', 'geography'],
  food: ['nature', 'geography', 'history'],
  games: ['technology', 'film', 'pop', 'sports', 'math', 'lol'],
  transport: ['technology', 'geography', 'architecture'],
  weather: ['geography', 'nature', 'science'],
  architecture: ['art', 'history', 'geography', 'transport'],
  soccer: ['sports', 'geography', 'pop', 'history'],
  lol: ['games', 'pop', 'technology'],
  pop: ['film', 'music', 'games', 'sports', 'soccer', 'art', 'lol'],
};

export function nearDomain(a: string, b: string): boolean {
  return a === b || (DOMAIN_NEIGHBOURS[a]?.includes(b) ?? false);
}
