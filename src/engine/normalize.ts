/**
 * Text normalisation for answer matching.
 * "The Treaty of Trianon" / "treaty of trianon" / "Trianon-Treaty" style
 * variance collapses to a stable key; diacritics and transliteration
 * quirks are folded so "Coanda" == "Coandă" and "Dvorak" == "Dvořák".
 */

const ROMAN: Record<string, string> = {
  '1': 'i', '2': 'ii', '3': 'iii', '4': 'iv', '5': 'v', '6': 'vi', '7': 'vii', '8': 'viii',
  '9': 'ix', '10': 'x', '11': 'xi', '12': 'xii', '13': 'xiii', '14': 'xiv', '15': 'xv', '16': 'xvi',
};

export function words(input: string): string[] {
  let s = input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .replace(/ə/g, 'e')
    .replace(/ħ/g, 'h')
    .replace(/ŋ/g, 'n')
    .replace(/đ/g, 'd')
    .replace(/ð/g, 'd')
    .replace(/þ/g, 'th')
    .replace(/ı/g, 'i')
    .replace(/\b(?:[a-z]\.){2,}/g, (m) => m.replace(/\./g, '')) // F.C. -> fc, U.S.A. -> usa
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  s = s.replace(/^(the|a|an) /, '');
  return s
    .split(' ')
    .filter(Boolean)
    .map((w) => (w === 'st' ? 'saint' : w === 'mt' ? 'mount' : w === 'junior' ? 'jr' : w === 'senior' ? 'sr' : ROMAN[w] ?? w));
}

/** Compact key: lowercase ASCII letters/digits, no spaces. */
export function key(input: string): string {
  return words(input).join('');
}

/** Optimal-string-alignment Damerau–Levenshtein distance with early exit. */
export function distance(a: string, b: string, max = 99): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const n = a.length;
  const m = b.length;
  let prev2 = new Array<number>(m + 1).fill(0);
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  let cur = new Array<number>(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    [prev2, prev, cur] = [prev, cur, prev2];
  }
  return prev[m];
}

/** Conservative typo allowance by key length. */
export function tolerance(len: number): number {
  if (len <= 4) return 0;
  if (len <= 7) return 1;
  if (len <= 13) return 2;
  return 3;
}

/**
 * Corporate / club boilerplate that people leave off: "Apple" for "Apple Inc.",
 * "Arsenal" for "Arsenal F.C.", "Real Madrid" for "Real Madrid CF".
 */
const GENERIC = new Set(['jr', 'sr', 'fc', 'afc', 'cf', 'sc', 'ac', 'fk', 'sk', 'inc', 'ltd', 'llc', 'corp', 'corporation', 'company', 'co', 'plc', 'ag', 'gmbh', 'sa', 'nv', 'bv', 'ab']);

/** Word list with boilerplate tokens removed from both ends ("fc barcelona" → "barcelona"). */
export function coreWords(input: string): string[] {
  const w = words(input);
  let a = 0;
  let b = w.length;
  while (b - a > 1 && GENERIC.has(w[b - 1])) b--;
  while (b - a > 1 && GENERIC.has(w[a])) a++;
  return w.slice(a, b);
}

/** Every compact key an answer can be typed as: the full name and the boilerplate-free name. */
export function keyVariants(name: string): string[] {
  const full = key(name);
  const core = coreWords(name).join('');
  return core && core !== full && core.length >= 3 ? [full, core] : [full];
}

/**
 * Does the typed text name the start of this answer, word for word?
 * "cross country" → "Cross-country skiing", "apple" → "Apple Inc.".
 */
export function isWordPrefix(typed: string[], name: string[]): boolean {
  if (!typed.length || typed.length >= name.length) return false;
  if (typed.length === 1 && typed[0].length < 4) return false;
  return typed.every((t, i) => t === name[i]);
}
