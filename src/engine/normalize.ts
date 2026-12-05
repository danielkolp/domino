/**
 * Text normalisation for answer matching.
 * "The Treaty of Trianon" / "treaty of trianon" / "Trianon-Treaty" style
 * variance collapses to a stable key; diacritics and transliteration
 * quirks are folded so "Coanda" == "Coandă" and "Dvorak" == "Dvořák".
 */

const ROMAN: Record<string, string> = {
  '1': 'i', '2': 'ii', '3': 'iii', '4': 'iv', '5': 'v', '6': 'vi', '7': 'vii', '8': 'viii',
  '9': 'ix', '10': 'x', '11': 'xi', '12': 'xii', '13': 'xiii', '14': 'xiv', '15': 'xv', '16': 'xvi',
  '17': 'xvii', '18': 'xviii', '19': 'xix', '20': 'xx',
};

/** Letters Unicode decomposition leaves alone. */
const FOLD: Record<string, string> = {
  'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'ł': 'l', 'đ': 'd', 'ð': 'd', 'þ': 'th', 'ı': 'i', 'ħ': 'h', 'ŧ': 't',
  'ŋ': 'n', 'ə': 'e', 'ĸ': 'k', 'ƒ': 'f', 'ɑ': 'a', 'ʻ': '', 'ʼ': '', 'ʿ': '', 'ʾ': '', 'ĳ': 'ij', 'ǆ': 'dz', 'ǉ': 'lj',
  'ǌ': 'nj', 'ƶ': 'z', 'ʒ': 'z', 'ɛ': 'e', 'ɔ': 'o', 'ʃ': 'sh', 'ɡ': 'g', 'ꜱ': 's', 'ᴀ': 'a',
};

/** British ↔ American spellings and common variants, folded to one form. */
const SPELLING: Record<string, string> = {
  aluminium: 'aluminum', grey: 'gray', tyre: 'tire', tyres: 'tires', kerb: 'curb', cheque: 'check', cheques: 'checks',
  plough: 'plow', pyjamas: 'pajamas', sceptic: 'skeptic', whisky: 'whiskey', whiskies: 'whiskeys', mum: 'mom',
  mummy: 'mommy', doughnut: 'donut', doughnuts: 'donuts', programme: 'program', programmes: 'programs',
  defence: 'defense', offence: 'offense', licence: 'license', practise: 'practice', jewellery: 'jewelry',
  catalogue: 'catalog', analyse: 'analyze', paralyse: 'paralyze', cosy: 'cozy', artefact: 'artifact',
  artefacts: 'artifacts', mould: 'mold', moustache: 'mustache', ageing: 'aging', enrol: 'enroll', fulfil: 'fulfill',
  skilful: 'skillful', travelling: 'traveling', traveller: 'traveler', travelled: 'traveled', cancelled: 'canceled',
  labelled: 'labeled', modelling: 'modeling', aeroplane: 'airplane', aeroplanes: 'airplanes', sulphur: 'sulfur',
  caesium: 'cesium', ketchup: 'catsup', 'yoghurt': 'yogurt', yogurt: 'yogurt', 'maths': 'math', mathematics: 'math',
  speciality: 'specialty', draught: 'draft', draughts: 'checkers', 'tv': 'television', 'telly': 'television',
  'movie': 'film', 'movies': 'films', 'ice-hockey': 'ice hockey',
  'courgette': 'zucchini', 'courgettes': 'zucchinis', 'aubergine': 'eggplant', 'aubergines': 'eggplants', 'colour': 'color', 'colours': 'colors',
};

const OUR = ['colour', 'favour', 'honour', 'humour', 'labour', 'neighbour', 'rumour', 'savour', 'flavour', 'harbour', 'behaviour', 'armour', 'vapour', 'tumour', 'odour', 'endeavour', 'parlour', 'rigour', 'saviour', 'splendour', 'candour', 'clamour', 'ardour', 'fervour', 'vigour', 'valour', 'demeanour', 'glamour', 'succour', 'tumour', 'centre', 'theatre', 'metre', 'litre', 'fibre', 'calibre', 'sombre', 'spectre', 'lustre', 'meagre', 'manoeuvre', 'sabre', 'mitre', 'kilometre', 'centimetre', 'millimetre', 'theatres', 'centres', 'metres', 'litres'];
const OUR_MAP = new Map<string, string>();
for (const w of OUR) {
  let a = w;
  if (/our/.test(w)) a = w.replace('our', 'or');
  else if (/tre$/.test(w)) a = w.replace(/tre$/, 'ter');
  else if (/tres$/.test(w)) a = w.replace(/tres$/, 'ters');
  else if (/bre$/.test(w)) a = w.replace(/bre$/, 'ber');
  else if (/cre$/.test(w)) a = w.replace(/cre$/, 'cer');
  else if (/ibre$/.test(w)) a = w.replace(/ibre$/, 'iber');
  else if (/(ctre|stre)$/.test(w)) a = w.replace(/re$/, 'er');
  else if (/gre$/.test(w)) a = w.replace(/gre$/, 'ger');
  else if (/uvre$/.test(w)) a = w.replace(/vre$/, 'ver');
  OUR_MAP.set(w, a);
}
const IZE_STEMS = /^(organ|real|recogn|civil|special|memor|summar|critic|author|modern|national|capital|character|colon|energ|final|human|legal|local|material|minim|maxim|normal|optim|popular|priorit|public|random|standard|symbol|synchron|util|visual|vocal|general|global|harmon|industrial|mobil|neutral|social|stabil|tranquil|urban|crystal|apolog|emphas|equal|fertil|fossil|hospital|hypothes|immun|jeopard|legit|magnet|mechan|metabol|monopol|pasteur|patron|plagiar|polar|sanit|sympath|terror|vandal|western|itemi|computer|categor|commercial|custom|digit|familiar|formal|individual|initial|memori|mineral|natural|personal|pressur|privat|sensit|steril|subsid|fantas|baptis|botan|cannibal|carbon|centr|characteri|colonial|criticis|demobil|deodor|dramat|economi|epitom|evangel|fraternis|galvan|gentrif|hypnot|idealis|ioni|jeopardi|lionis|macadam|mesmer|nasal|nationali|oxid|paraly|pulveri|rational|revolution|scandal|solemn|specific|stigmat|theor|tyrann|unioni|vaporis|vulgar|womani)(is|iz)(e|ed|es|ing|er|ers|ation|ations)$/;

/** One normalisation of a single lower-case word. */
function foldWord(w: string): string {
  if (Object.hasOwn(SPELLING, w)) return SPELLING[w];
  const our = OUR_MAP.get(w);
  if (our) return our;
  if (w.length > 5) {
    const m = IZE_STEMS.exec(w.replace(/isation/, 'isate'));
    if (m || /isation$/.test(w)) return w.replace(/is(ation|ations|ed|es|ing|er|ers|e)$/, 'iz$1');
  }
  if (w === 'st') return 'saint';
  if (w === 'mt') return 'mount';
  return Object.hasOwn(ROMAN, w) ? ROMAN[w] : w;
}

const ASCII = /^[\x20-\x7e]*$/;

export function words(input: string): string[] {
  // Plain ASCII (most names) needs no Unicode folding.
  const ascii = ASCII.test(input);
  let s = (ascii
    ? input.toLowerCase()
    : input
        .normalize('NFKD')
        .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
        .normalize('NFC')
        .toLowerCase()
        .replace(/[ßæœøłđðþıħŧŋəĸƒɑʻʼʿʾĳǆǉǌƶʒɛɔʃɡꜱᴀ]/g, (c) => FOLD[c] ?? c))
    .replace(/[’‘`´']/g, '')
    .replace(/\.(?=\p{L})|(?<=\b\p{L})\./gu, '')
    .replace(/&/g, ' and ')
    .replace(/\+/g, ' plus ')
    .replace(/#/g, ' sharp ')
    .replace(/@/g, ' at ')
    .replace(/%/g, ' percent ')
    .replace(ascii ? /[^a-z0-9 ]+/g : /[^\p{L}\p{N}\p{M} ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  s = s.replace(/^(the|a|an) /, '');
  return s.split(' ').filter(Boolean).map(foldWord);
}

/** A loose root, to spot an answer word the question already says ("cooled", "cooling" → "cool"). */
export function root(w: string): string {
  const s = singular(w);
  return s.length > 5 ? s.replace(/(ing|ed|er)$/, '') : s;
}

const FILLER = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'on', 'at', 'for']);

/**
 * What a name says beyond the question, in no particular order: "2006 men's
 * FIFA world cup" and "2006 FIFA World Cup" both come to "2006" when asked
 * for an edition of the men's FIFA World Cup. Empty when nothing is left.
 */
export function coreWords(name: string, asked: ReadonlySet<string>): string {
  return words(name.replace(/\s*\([^)]*\)\s*$/, ''))
    .map(singular)
    .filter((w) => !FILLER.has(w) && !asked.has(root(w)))
    .sort()
    .join(' ');
}

/** Compact key: lower-case letters and numbers, preserving non-Latin script. */
export function key(input: string): string {
  return words(input).join('');
}

/** Plural/singular folding for one word ("ladders" → "ladder", "cities" → "city"). */
export function singular(w: string): string {
  if (w.length <= 3 || /(ss|us|is|ics|news)$/.test(w)) return w;
  if (/[^aeiou]ies$/.test(w)) return w.slice(0, -3) + 'y';
  if (/(sses|xes|zes|ches|shes)$/.test(w)) return w.slice(0, -2);
  if (/ves$/.test(w) && w.length > 5) return w.slice(0, -3) + 'f';
  if (/s$/.test(w)) return w.slice(0, -1);
  return w;
}

/** Key that ignores plural endings. */
export function stemKey(input: string): string {
  return words(input).map(singular).join('');
}

const CORPORATE = new Set(['inc', 'incorporated', 'ltd', 'limited', 'llc', 'llp', 'plc', 'corp', 'corporation', 'co', 'company', 'gmbh', 'ag', 'sa', 'nv', 'bv', 'se', 'ab', 'as', 'oy', 'spa', 'srl', 'pty', 'kk', 'lp', 'group', 'holdings', 'international', 'enterprises']);
const CLUB_PREFIX = new Set(['fc', 'afc', 'cf', 'sc', 'ac', 'as', 'ss', 'bv', 'sv', 'tsv', 'vfb', 'vfl', 'rb', 'fk', 'sk', 'cd', 'ud', 'sd', 'rc', 'us', 'cs', 'ssc', 'rsc', 'kv']);
// Nordic clubs end in FK, BK, IL, IF, FF, IK, TF or Fotball: "Molde FK", "Tromsø IL", "Stabæk Fotball".
const CLUB_SUFFIX = new Set(['fc', 'afc', 'cf', 'sc', 'ac', 'club', 'football', 'team', 'fk', 'bk', 'sk', 'il', 'if', 'ff', 'ik', 'tf', 'fotball', 'fotboll']);

/** Words that never identify an entity on their own. */
export const GENERIC_WORDS = new Set([
  'new', 'old', 'north', 'south', 'east', 'west', 'northern', 'southern', 'eastern', 'western', 'great', 'greater', 'little', 'big', 'saint', 'mount',
  'lake', 'river', 'united', 'republic', 'kingdom', 'city', 'island', 'islands', 'sea', 'ocean', 'state', 'states', 'party', 'club', 'football',
  'real', 'royal', 'national', 'international', 'university', 'college', 'school', 'park', 'bridge', 'castle', 'house', 'tower', 'street', 'road',
  'valley', 'mountain', 'mountains', 'bay', 'cape', 'port', 'fort', 'central', 'federal', 'democratic', 'peoples', 'people', 'first', 'second',
  'third', 'last', 'man', 'woman', 'men', 'women', 'boy', 'girl', 'king', 'queen', 'prince', 'princess', 'lord', 'lady', 'sir', 'dark', 'light',
  'black', 'white', 'red', 'blue', 'green', 'golden', 'silver', 'time', 'life', 'love', 'world', 'game', 'games', 'story', 'night', 'day', 'sport',
  'sports', 'music', 'film', 'show', 'series', 'season', 'league', 'cup', 'championship', 'open', 'classic', 'super', 'grand', 'high', 'low',
  'north', 'south', 'inc', 'ltd', 'corp', 'company', 'group', 'the', 'and', 'for', 'with',
]);

/**
 * Other ways to type an entity name: "Apple Inc." → "Apple", "Cross-country
 * skiing" → "cross country", "Mercury (planet)" → "Mercury", "FC Barcelona" →
 * "Barcelona", "Fortnite: Battle Royale" → "Fortnite".
 */
export function autoAliases(name: string, kind?: string): string[] {
  const out = new Set<string>();
  const add = (s: string) => {
    const t = s.trim();
    if (t && t !== name && key(t).length >= 2) out.add(t);
  };
  const paren = name.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  if (paren !== name) add(paren);
  const base = paren || name;
  const toks = base.split(/\s+/);
  // Corporate suffixes: "Apple Inc.", "Toyota Motor Corporation", "Siemens AG".
  const stripped = [...toks];
  while (stripped.length > 1 && CORPORATE.has(key(stripped[stripped.length - 1]))) stripped.pop();
  if (stripped.length !== toks.length) add(stripped.join(' '));
  // Football-club decoration.
  if (toks.length > 1) {
    let t = [...toks];
    if (CLUB_PREFIX.has(key(t[0])) && t.length > 1) t = t.slice(1);
    if (t.length > 1 && CLUB_SUFFIX.has(key(t[t.length - 1]))) t = t.slice(0, -1);
    if (t.length !== toks.length) add(t.join(' '));
  }
  // Subtitles: "Star Wars: A New Hope" → "Star Wars"; "Fortnite: Battle Royale" → "Fortnite".
  const colon = base.split(/\s*[:–—]\s+/);
  if (colon.length > 1 && key(colon[0]).length >= 4) add(colon[0]);
  // ...and the distinctive subtitle: "The Elder Scrolls V: Skyrim" → "Skyrim".
  const tail = colon[colon.length - 1];
  if (colon.length > 1 && key(tail).length >= 5 && tail.split(/\s+/).length <= 3 && !GENERIC_WORDS.has(key(tail))) add(tail);
  // "The Lord of the Rings: …" style leading article is dropped by key() already.
  // Persons with long names: "John Ronald Reuel Tolkien" → "John Tolkien"; "Dr. X" → "X".
  if (kind === 'person') {
    const t = toks.filter((w) => !/^(dr|mr|mrs|ms|sir|dame|prof|professor|saint|st)\.?$/i.test(w));
    if (t.length >= 3) add(`${t[0]} ${t[t.length - 1]}`);
    if (t.length !== toks.length && t.length >= 2) add(t.join(' '));
    // "Robert Downey Jr." is also "Robert Downey Junior" and "Robert Downey".
    const suffix = /^(jr|junior|sr|senior)\.?$/i.exec(t[t.length - 1] ?? '');
    if (suffix && t.length >= 3) {
      const stem = t.slice(0, -1).join(' ').replace(/,$/, '');
      const junior = suffix[1].toLowerCase().startsWith('j');
      add(stem);
      for (const s of junior ? ['Jr', 'Junior'] : ['Sr', 'Senior']) add(`${stem} ${s}`);
    }
  }
  // National teams: "Guatemala men's national association football team" is also
  // "Guatemala national team", "Guatemala men's national team", "Guatemala soccer team" and "Guatemala".
  const nat = /^(.+?)\s+(men['’]s\s+|women['’]s\s+)?national\s+((?:association football|football|soccer|basketball|baseball|softball|ice hockey|field hockey|rugby union|rugby league|rugby sevens|volleyball|beach volleyball|handball|water polo|cricket|futsal|beach soccer|lacrosse)\s+)?team$/i.exec(base);
  if (nat && !/under-?\d|\bU-?\d{2}\b|olympic/i.test(base)) {
    const [, country, genderRaw = '', sportRaw = ''] = nat;
    const gender = genderRaw.trim();
    const sport = sportRaw.trim();
    const sports = /football|soccer/i.test(sport) ? ['football', 'soccer', 'association football'] : sport ? [sport] : [''];
    for (const g of ['', gender]) {
      add(`${country} ${g ? `${g} ` : ''}national team`);
      for (const sp of sports) {
        add(`${country} ${g ? `${g} ` : ''}national ${sp ? `${sp} ` : ''}team`);
        if (!g && sp) add(`${country} ${sp} team`);
      }
    }
    // The bare country name stands for the men's / unqualified side only.
    if (!/^women/i.test(gender)) add(country);
  }
  // Initialisms of titles and names: "Grand Theft Auto V" → "GTA V", "League of Legends" → "LoL".
  if (kind !== 'person') {
    const sig = base.split(/[\s-]+/).filter((w) => /\p{L}/u.test(w) && !/^(of|the|and|a|an|in|on|for|to)$/i.test(w));
    const num = /^(\d+|[IVXLC]+)$/.test(toks[toks.length - 1]) ? toks[toks.length - 1] : '';
    const letters = sig.filter((w) => !/^(\d+|[IVXLC]+)$/.test(w)).map((w) => w[0]);
    if (letters.length >= 3 && letters.length <= 6 && sig.every((w) => /^[A-Z0-9]/.test(w))) add(letters.join('') + (num ? ` ${num}` : ''));
  }
  return [...out];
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
