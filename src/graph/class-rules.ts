import type { EType } from './schema';

/**
 * How to prove on Wikidata that an item belongs to an answer bank, keyed by the
 * bank's noun ("Name a <noun>."). The live check (engine/verify.ts) uses these so
 * a bank accepts anything real in its class, not only what the bundled archive
 * lists: any woman, any notable landmark, any bird.
 *
 * Patterns bind `?x`. Keys are the whole noun: a broader class must not
 * stand in for a noun with a modifier it can't check ("Olympic", "2026–27").
 */
export interface ClassRule {
  pattern: string;
  type: EType;
  /** Use this even where the bank stores its own Wikidata statements (they are too broad). */
  override?: boolean;
}

/** Walk class paths up from the candidate item, never down from the class (much faster on WDQS). */
export const forward = 'hint:Prior hint:gearing "forward" .';
export const isA = (qid: string) => `?x wdt:P31/wdt:P279* wd:${qid} . ${forward}`;
/** A kind of `qid`, not one particular thing: "window" is an architectural feature, the Eiffel Tower is not. */
export const typeOf = (qid: string) => `?x wdt:P279+ wd:${qid} . ${forward}`;
export const kindOf = (qid: string) => `{ ${isA(qid)} } UNION { ?x wdt:P279+ wd:${qid} . ${forward} }`;
/** A taxon below `qid`, or a common-name item classed under it ("eagle"). */
const taxon = (qid: string) => `{ ?x wdt:P171+ wd:${qid} . ${forward} } UNION { ?x wdt:P279+ wd:${qid} . ${forward} }`;
const notable = (n: number) => `?x wikibase:sitelinks ?sitelinks . FILTER(?sitelinks >= ${n})`;
const job = (qid: string) => `?x wdt:P106 wd:${qid} .`;

const film = { pattern: '?x wdt:P31 wd:Q11424 .', type: 'film' } as const;
const tv = { pattern: isA('Q5398426'), type: 'concept' } as const;
const boardGame = { pattern: kindOf('Q131436'), type: 'concept' } as const;

export const CLASS_RULES: Partial<Record<string, ClassRule>> = {
  // people
  'common male first name': { pattern: '?x wdt:P31 wd:Q12308941 .', type: 'concept' },
  'common female first name': { pattern: '?x wdt:P31 wd:Q11879590 .', type: 'concept' },
  woman: { pattern: '?x wdt:P31 wd:Q5 ; wdt:P21 wd:Q6581072 .', type: 'person' },
  man: { pattern: '?x wdt:P31 wd:Q5 ; wdt:P21 wd:Q6581097 .', type: 'person' },
  actor: { pattern: job('Q33999'), type: 'person' },
  singer: { pattern: job('Q177220'), type: 'person' },
  'football player': { pattern: job('Q937857'), type: 'person' },
  'basketball player': { pattern: job('Q3665646'), type: 'person' },
  'tennis player': { pattern: job('Q10833314'), type: 'person' },
  // A person or group (not an album of the same name) whose genre is pop or a kind of pop.
  'pop music artist or group': {
    pattern: `{ ?x wdt:P31 wd:Q5 } UNION { ${isA('Q215380')} } ?x wdt:P136/wdt:P279* wd:Q37073 . ${forward}`,
    type: 'person',
  },
  // screen and music
  film,
  'blockbuster film': { pattern: `${film.pattern} ${notable(40)}`, type: 'film' },
  'animated film': { pattern: isA('Q202866'), type: 'film' },
  'TV series': tv,
  'television series': tv,
  'anime series': { pattern: isA('Q63952888'), type: 'concept' },
  'fictional character': { pattern: isA('Q95074'), type: 'concept' },
  superhero: { pattern: isA('Q188784'), type: 'concept' },
  band: { pattern: '?x wdt:P31 wd:Q215380 .', type: 'band' },
  'musical instrument': { pattern: kindOf('Q34379'), type: 'concept' },
  // games and sport
  'video game': { pattern: isA('Q7889'), type: 'concept' },
  'board game': boardGame,
  'classic board game': boardGame,
  'card game': { pattern: kindOf('Q142714'), type: 'concept' },
  sport: { pattern: kindOf('Q349'), type: 'concept' },
  'winter sport': { pattern: kindOf('Q204686'), type: 'concept' },
  'sports team': { pattern: isA('Q12973014'), type: 'team' },
  'sports venue': { pattern: isA('Q1076486'), type: 'building' },
  'football stadium': { pattern: isA('Q483110'), type: 'building' },
  // places and buildings
  'landmark building or monument': {
    // Any notable built structure, archaeological site, monument or World Heritage Site.
    pattern: `{ ${isA('Q811979')} } UNION { ${isA('Q839954')} } UNION { ${isA('Q4989906')} } UNION { ?x wdt:P1435 wd:Q9259 } ${notable(20)}`,
    type: 'building',
  },
  'train or railway system': {
    // Trains and train types, railway and rapid-transit lines and networks (the Canada Line, the Shinkansen).
    pattern: `{ ${kindOf('Q870')} } UNION { ${isA('Q728937')} } UNION { ${isA('Q22667')} } UNION { ${isA('Q5503')} }`,
    type: 'concept',
  },
  museum: { pattern: isA('Q33506'), type: 'building' },
  university: { pattern: isA('Q3918'), type: 'concept' },
  mountain: { pattern: '?x wdt:P31 wd:Q8502 .', type: 'concept' },
  island: { pattern: '?x wdt:P31 wd:Q23442 .', type: 'concept' },
  'building material': { pattern: kindOf('Q206615'), type: 'concept' },
  // things
  company: { pattern: isA('Q4830453'), type: 'concept' },
  'car manufacturer': { pattern: '?x wdt:P31 wd:Q786820 .', type: 'concept' },
  'car model': { pattern: `{ ${isA('Q3231690')} } UNION { ${kindOf('Q1420')} }`, type: 'concept' },
  'aircraft or type of aircraft': { pattern: `{ ${isA('Q11436')} } UNION { ${isA('Q15056993')} }`, type: 'concept' },
  'programming language': { pattern: isA('Q9143'), type: 'concept' },
  // food
  dish: { pattern: kindOf('Q746549'), type: 'concept' },
  fruit: { pattern: `{ ${kindOf('Q3314483')} } UNION { ${kindOf('Q1364')} }`, type: 'concept' },
  vegetable: { pattern: kindOf('Q11004'), type: 'concept' },
  'bread or pastry': { pattern: `{ ${kindOf('Q7802')} } UNION { ${kindOf('Q477248')} }`, type: 'concept' },
  'coffee drink': { pattern: kindOf('Q37756327'), type: 'concept' },
  // Kinds count as answers: cheddar is filed as a type of cheese, a margarita as a type of cocktail.
  cheese: { pattern: kindOf('Q10943'), type: 'concept' },
  cocktail: { pattern: kindOf('Q134768'), type: 'concept' },
  drink: { pattern: kindOf('Q40050'), type: 'concept' },
  disease: { pattern: kindOf('Q12136'), type: 'concept' },
  mineral: { pattern: kindOf('Q12089225'), type: 'concept' },
  'political ideology': { pattern: kindOf('Q7257'), type: 'concept' },
  // A single, a song, or a performed musical work (how most famous songs are now filed).
  song: { pattern: `{ ${isA('Q134556')} } UNION { ${isA('Q7366')} } UNION { ?x wdt:P31 wd:Q105543609 ; wdt:P175 [] . }`, type: 'song', override: true },
  // animals
  // Anything whose parent taxa (or the kinds it's a subclass of) reach Animalia: "dog", "crab", "worm".
  animal: { pattern: `?x (wdt:P171|wdt:P279)+ wd:Q729 . ${forward}`, type: 'animal', override: true },
  mammal: { pattern: taxon('Q7377'), type: 'animal' },
  bird: { pattern: taxon('Q5113'), type: 'animal' },
  reptile: { pattern: taxon('Q10811'), type: 'animal' },
  amphibian: { pattern: taxon('Q10908'), type: 'animal' },
  marsupial: { pattern: taxon('Q25336'), type: 'animal' },
  'dog breed': { pattern: '?x wdt:P31 wd:Q39367 .', type: 'concept' },
  monotreme: { pattern: taxon('Q21790'), type: 'animal' },
  // Panthera and its species, or the cheetah.
  'big cat (genus Panthera or the cheetah)': { pattern: `{ ?x wdt:P171* wd:Q127960 . ${forward} } UNION { VALUES ?x { wd:Q23907 } }`, type: 'animal' },
  // myth and maths
  // One of the Twelve Olympians, or of the Roman twelve (the Dii Consentes).
  'Olympian god': { pattern: '{ ?x wdt:P361 wd:Q101609 } UNION { ?x wdt:P361 wd:Q1183096 }', type: 'deity' },
  'Millennium Prize Problem': { pattern: '{ ?x wdt:P361 wd:Q727000 } UNION { ?x wdt:P31 wd:Q727000 }', type: 'concept' },
  // sport
  'edition of the men’s FIFA World Cup': { pattern: '?x wdt:P3450 wd:Q19317 .', type: 'concept' },
  'Olympic medalist from 1896 through 2016': {
    pattern: '?x wdt:P31 wd:Q5 ; wdt:P166 ?medal . VALUES ?medal { wd:Q15243387 wd:Q15889641 wd:Q15889643 }',
    type: 'person',
  },
  // Wikidata's class tree has stray links far down (iron ends up an "emotion", the
  // Pope an "award", the euro a "tool"), so these stay close to the class or rule the strays out.
  emotion: { pattern: '?x (wdt:P31|wdt:P279)/wdt:P279?/wdt:P279? wd:Q9415 .', type: 'concept' },
  // Close to "physical tool" (Q39546), or any hand (Q2578402) or power tool (Q1327701); clothing is filed under tools too.
  tool: {
    pattern: `{ ?x wdt:P279/wdt:P279? wd:Q39546 . } UNION { ?x wdt:P279+ ?toolKind . ${forward} VALUES ?toolKind { wd:Q2578402 wd:Q1327701 } }
      MINUS { ?x wdt:P279* wd:Q11460 . }`,
    type: 'concept',
  },
  // Not a title of honour (Pope), academic degree, certification, occupation or profession.
  award: {
    pattern: `${kindOf('Q618779')} MINUS { ?x (wdt:P31|wdt:P279)/wdt:P279* ?notAward . VALUES ?notAward { wd:Q3320743 wd:Q189533 wd:Q374814 wd:Q12737077 wd:Q28640 } }`,
    type: 'concept',
    override: true,
  },
  // everyday words
  // Kinds of things only: "chair", not one museum's chair.
  'item of clothing': { pattern: typeOf('Q11460'), type: 'concept' },
  'piece of furniture': { pattern: typeOf('Q14745'), type: 'concept' },
  'household appliance': { pattern: typeOf('Q212920'), type: 'concept' },
  'room in a house': { pattern: typeOf('Q180516'), type: 'concept' },
  'type of jewellery': { pattern: `{ ${typeOf('Q161439')} } UNION { ${typeOf('Q2142903')} }`, type: 'concept' },
  colour: { pattern: kindOf('Q1075'), type: 'concept' },
  // Human anatomy, or an organ or body part people share with animals ("heart", "head"); never a plant's ("leaf", "apple").
  'part of the human body': {
    pattern: `{ ${kindOf('Q25452965')} } UNION { ${kindOf('Q24060765')} } UNION { ${kindOf('Q17781690')} }
      MINUS { ?x wdt:P279*|wdt:P31/wdt:P279* wd:Q20011319 . }`,
    type: 'concept',
  },
  'weather phenomenon': { pattern: kindOf('Q16332653'), type: 'concept' },
  'family relationship': { pattern: kindOf('Q171318'), type: 'concept' },
  'alcoholic drink': { pattern: kindOf('Q154'), type: 'concept' },
  'weather instrument': { pattern: typeOf('Q3743695'), type: 'concept' },
  'architectural feature': { pattern: typeOf('Q391414'), type: 'concept' },
};

/**
 * What a question's group requires of an answer, where the group has no bank
 * of its own: "Name a scientific law named after Kepler" (law), "Name a German
 * electronics company" (electronics). An empty pattern leaves the answer's
 * kind open: the relation alone decides ("a concept named after Bohr").
 */
const industry = (...qids: string[]) => `?x wdt:P452/wdt:P279* ?industry . ${forward} VALUES ?industry { ${qids.map((q) => `wd:${q}`).join(' ')} }`;
const anyOf = (...parts: string[]) => `{ ${parts.join(' } UNION { ')} }`;
export const GROUP_RULES: Partial<Record<string, string>> = {
  // Clubs are filed on Wikidata as sports clubs, not sports teams.
  'sports team': anyOf(isA('Q12973014'), isA('Q847017')),
  concept: '',
  invention: '',
  law: anyOf(kindOf('Q408891'), kindOf('Q214070')),
  theorem: kindOf('Q65943'),
  movement: anyOf(kindOf('Q2198855'), kindOf('Q49773'), kindOf('Q968159'), kindOf('Q2915955'), kindOf('Q1387659')),
  school: anyOf(kindOf('Q1387659'), kindOf('Q2915955')),
  'car model': kindOf('Q3231690'),
  electronics: industry('Q5358497', 'Q73768396', 'Q11650', 'Q581105'),
  games: anyOf(industry('Q941594'), isA('Q210167'), isA('Q1137109')),
  food: industry('Q540912'),
  aerospace: industry('Q3477363'),
  social: anyOf(kindOf('Q202833'), kindOf('Q3220391')),
};

export function classRule(noun: string | undefined): ClassRule | undefined {
  if (!noun) return undefined;
  return CLASS_RULES[noun] ?? CLASS_RULES[noun.toLowerCase()];
}
