export const OPENING_ROUNDS = 3;
export const OPENING_RUN_HISTORY = 5;

/** Group superficial wording changes without stripping meaningful symbols (e.g. C++). */
export function openingKey(text: string): string {
  return text.replace(/\*/g, '').toLowerCase().trim().replace(/[.!?]+$/, '')
    .replace(/\s+/g, ' ').replace(/^name (?:a |an |one )/, 'name ');
}
