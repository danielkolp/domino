/**
 * Build the everyday-noun lexicon from WordNet 3.1 and ConceptNet 5.7.
 *
 *   npx tsx scripts/knowledge/build-lexicon.ts <wordnet-dict-dir> <conceptnet-en.tsv>
 *
 * - WordNet gives the taxonomy: members of "Name a type of road vehicle." are
 *   the hyponyms of motor vehicle / wheeled vehicle. Synset mates are synonyms
 *   (accepted as aliases).
 * - ConceptNet adds IsA terms the taxonomy lacks and weights how familiar a term
 *   is (its degree), which together with SemCor counts becomes `fame`.
 *
 * The tsv is the English IsA/Synonym slice of conceptnet-assertions-5.7.0
 * (CC BY-SA 4.0): awk -F'\t' '($2=="/r/IsA"||$2=="/r/Synonym") && ...'.
 * Output: src/knowledge/lexicon.json
 */
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { descendants, loadWordNet, type WordNet } from './wordnet';

interface LexCat {
  id: string;
  /** Question noun phrase: "Name a …". */
  noun: string;
  plural: string;
  domain: string;
  /** Root senses as [lemma, 1-based sense]. */
  roots: [string, number][];
  /** Merge into this Wikidata category hub instead of creating one. */
  into?: string;
  max?: number;
  /** Trust only WordNet (ConceptNet IsA is too noisy for this root). */
  wnOnly?: boolean;
  /** ConceptNet root lemmas to pull IsA terms from (defaults to root lemmas). */
  cn?: string[];
}

const CATS: LexCat[] = [
  { id: 'road_vehicle', noun: 'type of road vehicle', plural: 'types of road vehicle', domain: 'transport', roots: [['motor vehicle', 1], ['wheeled vehicle', 1]], cn: ['motor vehicle', 'road vehicle', 'wheeled vehicle', 'car', 'truck'] },
  { id: 'aircraft', noun: 'type of aircraft', plural: 'types of aircraft', domain: 'transport', roots: [['aircraft', 1]], cn: ['aircraft', 'airplane'] },
  { id: 'watercraft', noun: 'type of boat or ship', plural: 'types of boat or ship', domain: 'transport', roots: [['boat', 1], ['ship', 1]], cn: ['boat', 'ship', 'watercraft'] },
  { id: 'fruit', noun: 'fruit', plural: 'fruits', domain: 'food', roots: [['edible fruit', 1]], cn: ['fruit', 'edible fruit'] },
  { id: 'vegetable', noun: 'vegetable', plural: 'vegetables', domain: 'food', roots: [['vegetable', 1]], cn: ['vegetable'] },
  { id: 'dessert', noun: 'dessert', plural: 'desserts', domain: 'food', roots: [['dessert', 1], ['cake', 3], ['candy', 1]], cn: ['dessert', 'sweet', 'cake', 'candy', 'pastry'] },
  { id: 'bread', noun: 'type of bread', plural: 'types of bread', domain: 'food', roots: [['bread', 1]], cn: ['bread'] },
  { id: 'pasta', noun: 'type of pasta', plural: 'types of pasta', domain: 'food', roots: [['pasta', 2]], cn: ['pasta'] },
  { id: 'soup', noun: 'soup', plural: 'soups', domain: 'food', roots: [['soup', 1]], cn: ['soup'] },
  { id: 'tool', noun: 'tool', plural: 'tools', domain: 'technology', roots: [['tool', 1]], cn: ['tool', 'hand tool', 'power tool'], wnOnly: true },
  { id: 'clothing', noun: 'item of clothing', plural: 'items of clothing', domain: 'art', roots: [['clothing', 1]], cn: ['clothing', 'garment', 'clothes'] },
  { id: 'footwear', noun: 'type of footwear', plural: 'types of footwear', domain: 'art', roots: [['footwear', 1]], cn: ['footwear', 'shoe'] },
  { id: 'furniture', noun: 'piece of furniture', plural: 'pieces of furniture', domain: 'architecture', roots: [['furniture', 1]], cn: ['furniture'] },
  { id: 'weapon', noun: 'weapon', plural: 'weapons', domain: 'history', roots: [['weapon', 1]], cn: ['weapon'] },
  { id: 'toy', noun: 'toy', plural: 'toys', domain: 'games', roots: [['toy', 1]], cn: ['toy'] },
  { id: 'appliance', noun: 'household appliance', plural: 'household appliances', domain: 'technology', roots: [['appliance', 1]], cn: ['appliance', 'household appliance'] },
  { id: 'container', noun: 'type of container', plural: 'types of container', domain: 'technology', roots: [['container', 1]], cn: ['container'], wnOnly: true },
  { id: 'building_type', noun: 'type of building', plural: 'types of building', domain: 'architecture', roots: [['building', 1]], cn: ['building'] },
  { id: 'room', noun: 'room in a house', plural: 'rooms in a house', domain: 'architecture', roots: [['room', 1]], cn: ['room'] },
  { id: 'writing_implement', noun: 'writing implement', plural: 'writing implements', domain: 'technology', roots: [['writing implement', 1]], cn: ['writing implement'] },
  { id: 'jewelry', noun: 'type of jewellery', plural: 'types of jewellery', domain: 'art', roots: [['jewelry', 1]], cn: ['jewelry', 'jewellery'] },
  { id: 'headgear', noun: 'type of hat', plural: 'types of hat', domain: 'art', roots: [['headdress', 1]], cn: ['hat', 'headdress'] },
  { id: 'bird', noun: 'bird', plural: 'birds', domain: 'nature', roots: [['bird', 1]], cn: ['bird'] },
  { id: 'mammal', noun: 'mammal', plural: 'mammals', domain: 'nature', roots: [['mammal', 1]], cn: ['mammal'] },
  { id: 'fish', noun: 'fish', plural: 'fish', domain: 'nature', roots: [['fish', 1]], cn: ['fish'] },
  { id: 'insect', noun: 'insect', plural: 'insects', domain: 'nature', roots: [['insect', 1]], cn: ['insect', 'bug'] },
  { id: 'reptile', noun: 'reptile', plural: 'reptiles', domain: 'nature', roots: [['reptile', 1]], cn: ['reptile'] },
  { id: 'flower', noun: 'flower', plural: 'flowers', domain: 'nature', roots: [['flower', 1]], cn: ['flower'] },
  { id: 'tree', noun: 'tree', plural: 'trees', domain: 'nature', roots: [['tree', 1]], cn: ['tree'] },
  { id: 'color', noun: 'colour', plural: 'colours', domain: 'art', roots: [['color', 1]], cn: ['color', 'colour'] },
  { id: 'gemstone', noun: 'gemstone', plural: 'gemstones', domain: 'science', roots: [['gem', 2]], cn: ['gemstone', 'gem', 'precious stone'] },
  { id: 'metal', noun: 'metal', plural: 'metals', domain: 'science', roots: [['metal', 1]], cn: ['metal', 'alloy'] },
  { id: 'emotion', noun: 'emotion', plural: 'emotions', domain: 'philosophy', roots: [['emotion', 1]], cn: ['emotion', 'feeling'] },
  { id: 'body_part', noun: 'part of the human body', plural: 'parts of the human body', domain: 'science', roots: [['body part', 1]], cn: ['body part'] },
  { id: 'weather', noun: 'weather phenomenon', plural: 'weather phenomena', domain: 'weather', roots: [['atmospheric phenomenon', 1]], cn: ['weather', 'weather phenomenon'] },
  { id: 'landform', noun: 'landform', plural: 'landforms', domain: 'geography', roots: [['geological formation', 1]], cn: ['landform', 'geological formation'] },
  { id: 'water_body', noun: 'body of water', plural: 'bodies of water', domain: 'geography', roots: [['body of water', 1]], cn: ['body of water'] },
  { id: 'relative', noun: 'family relationship', plural: 'family relationships', domain: 'language', roots: [['relative', 1]], cn: ['relative', 'family member'] },
  { id: 'alcohol', noun: 'alcoholic drink', plural: 'alcoholic drinks', domain: 'food', roots: [['alcohol', 1]], cn: ['alcoholic beverage', 'alcohol', 'liquor'] },
  { id: 'musical_term', noun: 'musical term', plural: 'musical terms', domain: 'music', roots: [['musical notation', 1]], cn: ['musical notation'] },
  { id: 'board_game_lex', noun: 'board game', plural: 'board games', domain: 'games', roots: [['board game', 1]], cn: ['board game'], into: 'board_game' },
];

const wnDir = process.argv[2];
const cnFile = process.argv[3];
if (!wnDir || !cnFile) throw new Error('usage: build-lexicon.ts <wordnet-dict-dir> <conceptnet-en.tsv>');

interface CnEdge { rel: 'IsA' | 'Synonym'; a: string; b: string; w: number }

const term = (uri: string) => {
  const parts = uri.split('/');
  return parts[3].replace(/_/g, ' ').toLowerCase();
};

async function readConceptNet(): Promise<{ isa: CnEdge[]; syn: CnEdge[]; degree: Map<string, number> }> {
  const isa: CnEdge[] = [];
  const syn: CnEdge[] = [];
  const degree = new Map<string, number>();
  const rl = createInterface({ input: createReadStream(cnFile), crlfDelay: Infinity });
  for await (const line of rl) {
    const f = line.split('\t');
    if (f.length < 4) continue;
    const a = term(f[1]);
    const b = term(f[2]);
    if (a === b) continue;
    let w = 1;
    const m = /"weight":\s*([0-9.]+)/.exec(f[3]);
    if (m) w = Number(m[1]);
    degree.set(a, (degree.get(a) ?? 0) + 1);
    degree.set(b, (degree.get(b) ?? 0) + 1);
    (f[0] === '/r/IsA' ? isa : syn).push({ rel: f[0] === '/r/IsA' ? 'IsA' : 'Synonym', a, b, w });
  }
  return { isa, syn, degree };
}

function pick(wn: WordNet, lemma: string, sense: number): string {
  const offs = wn.senses.get(lemma);
  if (!offs || !offs[sense - 1]) throw new Error(`no sense ${lemma}#${sense}`);
  return offs[sense - 1];
}

const BLOCK = new Set(['change', 'center', 'game', 'thing', 'stock', 'bill', 'host', 'stage', 'pirate', 'tender', 'ark', 'extension', 'mod con', 'injector', 'sound', 'drink', 'water', 'back', 'spring', 'bank', 'position', 'worker', 'queen', 'soldier', 'whip', 'puff', 'blue', 'cell', 'court', 'door', 'head', 'stall', 'walker', 'rocket', 'tea', 'salt', 'vegetable', 'legume', 'canna', 'mint', 'drum', 'permit', 'runner', 'jack', 'pink', 'violet', 'square', 'punch', 'file', 'pick', 'plane', 'ear', 'date', 'seed', 'lead', 'mg', 'cm', 'pa', 'slug', 'rest', 'key', 'flat', 'sharp', 'natural', 'measure', 'staff', 'interval', 'scale', 'note', 'sock', 'hose', 'pump', 'top', 'slide', 'swing', 'ball', 'band', 'chain', 'clip', 'pin', 'catch', 'rabbit', 'ice', 'glass', 'powder', 'line', 'solid']);
const NOISE = /(^|\s)(sex|sexual|penis|vagina|fuck|shit|nigger|slut|whore|porn|erotic|genital)/;

async function main() {
  const wn = loadWordNet(wnDir);
  const cn = await readConceptNet();
  console.log(`conceptnet: ${cn.isa.length} IsA, ${cn.syn.length} Synonym`);
  const isaByTarget = new Map<string, CnEdge[]>();
  for (const e of cn.isa) (isaByTarget.get(e.b) ?? isaByTarget.set(e.b, []).get(e.b)!).push(e);
  const synByTerm = new Map<string, string[]>();
  for (const e of cn.syn) {
    if (e.w < 2) continue;
    (synByTerm.get(e.a) ?? synByTerm.set(e.a, []).get(e.a)!).push(e.b);
  }

  const isaTo = new Map<string, Set<string>>();
  for (const cat of CATS) {
    for (const r of cat.cn ?? cat.roots.map(([l]) => l))
      for (const e of isaByTarget.get(r) ?? [])
        if (e.w >= 1.5) (isaTo.get(e.a) ?? isaTo.set(e.a, new Set()).get(e.a)!).add(cat.id);
  }

  const out: unknown[] = [];
  for (const cat of CATS) {
    const roots = cat.roots.map(([l, s]) => pick(wn, l, s));
    const synsets = new Map<string, ReturnType<typeof descendants>[number]>();
    for (const r of roots) for (const s of descendants(wn, r)) synsets.set(s.offset, s);
    const rootLemmas = new Set(cat.cn ?? cat.roots.map(([l]) => l));
    type Member = { name: string; score: number; aliases: Set<string> };
    const byName = new Map<string, Member>();
    const add = (name: string, score: number, aliases: string[]) => {
      if (BLOCK.has(name) || /^find |\bfind (inside|outside|downtown|underwater)/.test(name) || NOISE.test(name) || name.length < 2 || name.length > 40 || /[^\p{L}0-9 '\-.&]/u.test(name)) return;
      const have = byName.get(name);
      if (have) {
        have.score = Math.max(have.score, score);
        for (const a of aliases) have.aliases.add(a);
        return;
      }
      byName.set(name, { name, score, aliases: new Set(aliases) });
    };
    const person = new Set(descendants(wn, pick(wn, 'person', 1)).map((x) => x.offset));
    for (const s of synsets.values()) {
      if (person.has(s.offset) && cat.id !== 'occupation') continue;
      const sf = (l: string) => wn.senseFreq.get(`${s.offset}|${l}`) ?? 0;
      const sense = (l: string) => sf(l) * 4 + Math.min(cn.degree.get(l) ?? 0, 12) / 6;
      const ranked = s.lemmas.slice().sort((x, y) => sense(y) - sense(x));
      const name = ranked[0];
      // Keep a synset only when this sense is attested: SemCor-tagged for this exact sense,
      // or a ConceptNet IsA edge into the category roots confirms the lemma.
      const attested = s.lemmas.some((l) => sf(l) > 0 || (!cat.wnOnly && (isaTo.get(l)?.has(cat.id) ?? false)));
      if (!attested) continue;
      add(name, Math.log2(1 + Math.max(...s.lemmas.map(sense))), ranked.slice(1));
    }
    for (const r of cat.wnOnly ? [] : [...rootLemmas]) {
      for (const e of isaByTarget.get(r) ?? []) {
        if (e.w < 1) continue;
        const d = cn.degree.get(e.a) ?? 0;
        if (d < 3) continue;
        add(e.a, Math.log2(1 + d), []);
      }
    }
    for (const m of byName.values()) {
      for (const s of synByTerm.get(m.name) ?? []) if (byName.has(s) === false && (cn.degree.get(s) ?? 0) >= 2 && !NOISE.test(s)) m.aliases.add(s);
    }
    const members = [...byName.values()].sort((x, y) => y.score - x.score).slice(0, cat.max ?? 450);
    if (!members.length) continue;
    const top = members[0].score;
    const tiers = members.map((m, i) => {
      const pct = i / members.length;
      const fame = pct < 0.08 ? 5 : pct < 0.25 ? 4 : pct < 0.55 ? 3 : pct < 0.85 ? 2 : 1;
      return [m.name, fame, [...m.aliases].filter((a) => a !== m.name).slice(0, 6)];
    });
    void top;
    out.push({ id: cat.id, noun: cat.noun, plural: cat.plural, domain: cat.domain, into: cat.into, members: tiers });
    console.log(`${cat.id.padEnd(18)} ${String(members.length).padStart(4)}  ${members.slice(0, 10).map((m) => m.name).join(', ')}`);
  }
  writeFileSync(resolve('src/knowledge/lexicon.json'), JSON.stringify(out));
}

main();
