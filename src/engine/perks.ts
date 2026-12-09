import { shuffle, type Rng } from './rng';

/**
 * Classic perks: after every fifth round the player takes one of three.
 * The rules live here; engine/game.ts applies them.
 */
export type PerkId = 'life' | 'reload' | 'overtime' | 'letter' | 'hot';

export const PERK_EVERY = 5;
export const MAX_LIVES = 5;
export const OVERTIME_SECONDS = 15;
/** Rounds Overtime and First letter last, and answers Hot hand lasts. */
export const OVERTIME_ROUNDS = 5;
export const LETTER_ROUNDS = 3;
export const HOT_ANSWERS = 3;
/** Hot hand's floor. Below the top multiplier, so a score never beats the database's limit of ×3. */
export const HOT_MULT = 2;

export const PERKS: Record<PerkId, { label: string; detail: string }> = {
  life: { label: 'Extra life', detail: 'One more mistake' },
  reload: { label: 'Reload', detail: 'Ricochet again' },
  overtime: { label: 'Overtime', detail: `+${OVERTIME_SECONDS}s on the next ${OVERTIME_ROUNDS} clues` },
  letter: { label: 'First letter', detail: `A hint on the next ${LETTER_ROUNDS} clues` },
  hot: { label: 'Hot hand', detail: `Next ${HOT_ANSWERS} answers score ×${HOT_MULT} or better` },
};

/** Three perks worth having right now. */
export function offerFor(rng: Rng, state: { lives?: number; ricochetUsed: boolean }): PerkId[] {
  const useful = (Object.keys(PERKS) as PerkId[]).filter((id) =>
    id === 'life' ? (state.lives ?? 1) < MAX_LIVES : id === 'reload' ? state.ricochetUsed : true);
  return shuffle(rng, useful).slice(0, 3);
}
