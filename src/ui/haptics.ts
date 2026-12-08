/**
 * Short vibrations on a phone that supports them (Android browsers; iOS Safari ignores the call).
 * Feedback only: nothing in the game depends on it, and it is off for people who ask for less motion.
 */
const can = () =>
  typeof navigator !== 'undefined' &&
  typeof navigator.vibrate === 'function' &&
  !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

const buzz = (pattern: number | number[]) => {
  if (can()) navigator.vibrate(pattern);
};

export const haptic = {
  /** An answer counted. `big` for a rare or long-chain moment. */
  good: (big = false) => buzz(big ? [14, 40, 22] : 10),
  /** A guess that didn't count. */
  bad: () => buzz([28, 36, 28]),
  /** The chain broke. */
  broke: () => buzz([60, 40, 90]),
  /** A button that matters was armed (tap again to confirm). */
  warn: () => buzz(18),
};
