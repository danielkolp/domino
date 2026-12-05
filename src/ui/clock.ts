/**
 * The round clock as data, apart from React. A clue's time starts when it is
 * shown: nothing runs while the next clue is being chosen or a route is picked,
 * and a live lookup can push the deadline back.
 */
export interface Clock {
  qid: string;
  duration: number;
  /** Time handed back for live lookups on this clue. */
  held: number;
  startedAt: number;
}

/**
 * The clock for the clue on screen. The same clue keeps its clock (partial list
 * answers don't restart it); a new one starts now; no clue, no clock.
 */
export function showClue(clock: Clock | null, qid: string | null, duration: number, now: number): Clock | null {
  if (qid === null) return null;
  if (clock?.qid === qid && clock.duration === duration) return clock;
  return { qid, duration, held: 0, startedAt: now };
}

export const holdClock = (clock: Clock | null, qid: string, ms: number): Clock | null =>
  clock?.qid === qid ? { ...clock, held: clock.held + Math.max(0, ms) } : clock;

export const deadlineOf = (clock: Clock) => clock.startedAt + clock.duration + clock.held;

/** Time the player has used on this clue: lookups don't count. */
export const elapsedOn = (clock: Clock, now: number) => Math.max(0, Math.min(clock.duration, now - clock.startedAt - clock.held));
