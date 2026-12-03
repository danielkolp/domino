import type { Graph } from '../graph/build';
import type { Question } from './questions';

const IRREGULAR: Record<string, string> = {
  man: 'men', woman: 'women', person: 'people', child: 'children', foot: 'feet', tooth: 'teeth', mouse: 'mice',
  goose: 'geese', fish: 'fish', sheep: 'sheep', series: 'series', species: 'species', aircraft: 'aircraft',
  spacecraft: 'spacecraft', deer: 'deer', moose: 'moose', wolf: 'wolves', knife: 'knives', life: 'lives', leaf: 'leaves',
  shelf: 'shelves', thief: 'thieves', half: 'halves', loaf: 'loaves', calf: 'calves', hero: 'heroes', potato: 'potatoes',
  tomato: 'tomatoes', volcano: 'volcanoes', tornado: 'tornadoes', echo: 'echoes', phenomenon: 'phenomena', criterion: 'criteria',
  crisis: 'crises', analysis: 'analyses', cactus: 'cacti', fungus: 'fungi', bacterium: 'bacteria', nucleus: 'nuclei',
};
const HARD_CH = /(monarch|patriarch|matriarch|stomach|epoch|eunuch|oligarch|hierarch|tetrarch|anarch)$/;
const NOT_MEN = /(human|german|roman|norman|ottoman|talisman|shaman|cayman|caiman|pullman|herman|oman|woman)$/;

export function pluralWord(w: string): string {
  const lower = w.toLowerCase();
  const apply = (p: string) => (w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? p[0].toUpperCase() + p.slice(1) : p);
  if (IRREGULAR[lower]) return apply(IRREGULAR[lower]);
  if (/person$/.test(lower)) return w.slice(0, -6) + 'people';
  if (/woman$/.test(lower) && lower !== 'woman') return w.slice(0, -5) + 'women';
  if (/man$/.test(lower) && !NOT_MEN.test(lower)) return w.slice(0, -3) + 'men';
  if (HARD_CH.test(lower)) return w + 's';
  if (/(s|x|z|ch|sh)$/.test(lower)) return w + 'es';
  if (/[^aeiou]y$/.test(lower)) return w.slice(0, -1) + 'ies';
  return w + 's';
}

const STOP =
  'born|who|that|which|in|from|by|of|named|founded|headquartered|discovered|designed|associated|with|at|starring|directed|created|credited|inspired|hosted|won|awarded|located|native|formulated|proved|recorded|adapted|used|famously|fought|emerged|carved|signed|took|helped|for|on|made|developed|played|where|under|whose|after|owned|sculpted|painted|written|composed|invented|based|set|released|available';
const PROMPT = new RegExp(`^Name (?:an?|the) (.+?)(\\s+(?:${STOP})\\b.*)?\\.$`, 'i');

/**
 * "Name a Brazilian footballer." → "Name 3 Brazilian footballers."
 * Category hubs carry their own plural; other prompts are rewritten by their head noun.
 */
export function pluralPrompt(g: Graph, q: Question, need: number): string {
  if (q.rel === 'member_of' && q.dir === 'inv') {
    const hub = g.entities.get(q.subject);
    if (hub?.plural) return `Name ${need} ${hub.plural}.`;
  }
  const m = PROMPT.exec(q.text.replace(/\*/g, ''));
  if (!m) return q.text.replace(/^Name (?:an?|the) /i, `Name ${need} `);
  // "film or television series" → both alternatives are pluralised.
  const np = m[1]
    .split(' or ')
    .map((part) => {
      const words = part.split(' ');
      words[words.length - 1] = pluralWord(words[words.length - 1]);
      return words.join(' ');
    })
    .join(' or ');
  return `Name ${need} ${np}${agree(m[2] ?? '')}.`;
}

const VERB_AGREEMENT: Record<string, string> = {
  shares: 'share', flows: 'flow', lies: 'lie', borders: 'border', stands: 'stand', has: 'have', is: 'are', was: 'were', emerges: 'emerge', takes: 'take',
};

/** "that shares a border" → "that share a border" once the noun is plural. */
function agree(rest: string): string {
  return rest.replace(/^(\s+(?:that|which)\s+)(\w+)/i, (all, lead: string, verb: string) => (VERB_AGREEMENT[verb.toLowerCase()] ? lead + VERB_AGREEMENT[verb.toLowerCase()] : all));
}

/** Can this prompt be turned into "Name N …"? Only "Name a/an/the <noun> …" prompts can. */
export function canPluralize(text: string): boolean {
  return PROMPT.test(text.replace(/\*/g, ''));
}
