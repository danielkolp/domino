/**
 * "Name a footballer who played for Arsenal." → "Name 3 footballers who played for Arsenal."
 * Returns null for wording that does not pluralise cleanly (the question then stays single-answer).
 */

const IRREGULAR: Record<string, string> = {
  person: 'people',
  child: 'children',
  man: 'men',
  woman: 'women',
  mouse: 'mice',
  goose: 'geese',
  foot: 'feet',
  tooth: 'teeth',
  series: 'series',
  species: 'species',
  sheep: 'sheep',
  fish: 'fish',
  deer: 'deer',
  moose: 'moose',
  aircraft: 'aircraft',
};

export function pluralWord(word: string): string {
  const lower = word.toLowerCase();
  const irregular = IRREGULAR[lower];
  if (irregular) return word[0] === word[0].toUpperCase() ? irregular[0].toUpperCase() + irregular.slice(1) : irregular;
  if (/[^aeiou]y$/i.test(word)) return word.slice(0, -1) + 'ies';
  if (/(s|x|z|ch|sh)$/i.test(word)) return word + 'es';
  if (/man$/i.test(word) && word.length > 3) return word.slice(0, -3) + 'men';
  return word + 's';
}

const TAIL = /^(.*?)((?: (?:who|that|which|from|born|of|in|by|with|named|directed|starring|to|on|at|where|whose|after|for)\b).*)?\.$/;

export function multiText(text: string, need: number): string | null {
  // "Name another woman." → "Name 20 other women."
  const m = /^Name (a|an|another) (.+)$/.exec(text);
  if (!m) return null;
  const other = m[1] === 'another' ? 'other ' : '';
  const t = TAIL.exec(m[2]);
  if (!t) return null;
  const noun = t[1];
  if (!noun || /[*,]| or | and /.test(noun)) return null;
  const words = noun.split(' ');
  words[words.length - 1] = pluralWord(words[words.length - 1]);
  return `Name ${need} ${other}${words.join(' ')}${t[2] ?? ''}.`;
}
