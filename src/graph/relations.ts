import type { Domain, Entity, EType } from './schema';

/* ------------------------------------------------------------------ */
/* Text helpers                                                        */
/* ------------------------------------------------------------------ */

/** Entity name as it appears mid-sentence. Titles are wrapped in *…* (rendered italic). */
export function nm(e: Entity): string {
  let core = e.title ? `*${e.name}*` : e.name;
  // Common nouns read as nouns mid-sentence: "the kangaroo", "the periodic table".
  if (e.common) core = core.charAt(0).toLowerCase() + core.slice(1);
  return e.the ? `the ${core}` : core;
}

export function cap(s: string): string {
  if (s.startsWith('*')) return '*' + s.charAt(1).toUpperCase() + s.slice(2);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Final punctuation clean-up: "Washington, D.C.." → "Washington, D.C.", "D.C.?" stays. */
export function tidy(s: string): string {
  return s
    .replace(/\.\.$/, '.')
    .replace(/\.\*\.$/, '.*')
    .replace(/([?!])(\*?)\.$/, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

const A_EXCEPTIONS = /^(eu|ur|uni|use|one|uk)/i;
export function a(word: string): string {
  const w = word.replace(/^\*/, '');
  const vowel = /^[aeiou]/i.test(w) && !A_EXCEPTIONS.test(w);
  return `${vowel ? 'an' : 'a'} ${word}`;
}

/** Possessive: "Hungary's", "Wales'" */
export function poss(e: Entity): string {
  const n = nm(e);
  return n.endsWith('s') || n.endsWith('s*') ? `${n}'` : `${n}'s`;
}

/* ------------------------------------------------------------------ */
/* Group nouns — used to split broad inverse questions into fair ones  */
/* ------------------------------------------------------------------ */

export const PERSON_NOUNS: Record<string, string> = {
  physicist: 'physicist',
  chemist: 'chemist',
  mathematician: 'mathematician',
  astronomer: 'astronomer',
  biologist: 'biologist',
  composer: 'composer',
  painter: 'painter',
  sculptor: 'sculptor',
  architect: 'architect',
  writer: 'writer',
  poet: 'poet',
  playwright: 'playwright',
  philosopher: 'philosopher',
  director: 'film director',
  actor: 'actor',
  musician: 'musician',
  inventor: 'inventor',
  engineer: 'engineer',
  explorer: 'explorer',
  economist: 'economist',
  psychologist: 'psychologist',
  ruler: 'ruler',
  entrepreneur: 'entrepreneur',
  programmer: 'computer scientist',
};

export const COMPANY_NOUNS: Record<string, string> = {
  automaker: 'car manufacturer',
  tech: 'technology company',
  electronics: 'electronics company',
  games: 'video game company',
  aerospace: 'aerospace company',
  fashion: 'fashion house',
  studio: 'film studio',
  retail: 'retailer',
  media: 'media company',
  telecom: 'telecommunications company',
  food: 'food or drink company',
  social: 'social media platform',
};

export const TYPE_NOUNS: Partial<Record<EType, string>> = {
  country: 'country',
  state: 'historical state',
  city: 'city',
  river: 'river',
  mountain: 'mountain',
  org: 'organisation',
  person: 'person',
  deity: 'deity',
  company: 'company',
  element: 'chemical element',
  planet: 'planet',
  moon: 'moon',
  event: 'event',
  treaty: 'treaty',
  language: 'language',
  script: 'writing system',
  novel: 'novel',
  play: 'play',
  poem: 'poem',
  book: 'book',
  opera: 'opera',
  composition: 'composition',
  album: 'album',
  band: 'band',
  film: 'film',
  painting: 'painting',
  sculpture: 'sculpture',
  building: 'building',
  museum: 'museum',
  university: 'university',
  movement: 'movement',
  concept: 'concept',
  theorem: 'theorem',
  law: 'scientific law',
  invention: 'invention',
  software: 'programming language or software project',
  animal: 'animal',
  instrument: 'instrument',
};

/** Kinds that also belong to a broader one: a football club is a sports team. */
const BROADER: Record<string, string> = { 'football club': 'sports team' };
/** Nouns an imported entity can be grouped under ("footballer", "stadium"). */
const kindGroup = (x: Entity) => {
  const kinds = x.kinds ?? [];
  const broader = kinds.flatMap((k) => (BROADER[k] && !kinds.includes(BROADER[k]) ? [BROADER[k]] : []));
  return broader.length ? [...kinds, ...new Set(broader)] : kinds;
};
/** "Name a Brazilian footballer." / "Name a stadium in Chad." */
const demNoun = (o: Entity, g?: string) =>
  o.dem ? (g && g.toLowerCase().startsWith(`${o.dem.toLowerCase()} `) ? a(g) : a(`${o.dem} ${g ?? 'person'}`)) : null;
/** Team sports: a player is grouped by the team sport they play, not by every other occupation they had. */
const TEAM_KINDS = new Set(['footballer', 'basketball player', 'baseball player', 'ice hockey player', 'American football player', 'rugby union player', 'woman', 'man']);
/** Genre label that reads naturally before a noun ("jazz" + "album", "horror film" + "film"). */
function genreNoun(genre: Entity, g?: string): string {
  const base = genre.name.replace(/\s+(film|movie|music|video game|game|television series|series|novel|literature)$/i, '');
  return `${base} ${g ?? ''}`.trim();
}

const personGroups = (x: Entity) => x.tags.filter((t) => t in PERSON_NOUNS);
const companyGroups = (x: Entity) => x.tags.filter((t) => t in COMPANY_NOUNS);
/** Tag-level refinements of a type noun (the Academy is not a "university"). */
const TAG_NOUNS: Record<string, string> = { school: 'school of philosophy' };
const typeGroup = (x: Entity) => {
  const tag = x.tags.find((t) => t in TAG_NOUNS);
  if (tag) return [tag];
  return TYPE_NOUNS[x.type] ? [x.type] : [];
};
const typeNoun = (g?: string) => TAG_NOUNS[g ?? ''] ?? TYPE_NOUNS[g as EType] ?? 'thing';
const personNoun = (g?: string) => PERSON_NOUNS[g ?? ''] ?? 'person';

/* ------------------------------------------------------------------ */
/* Relation catalogue                                                  */
/* ------------------------------------------------------------------ */

export interface RelationDef {
  id: string;
  /** Short label shown in the HUD and the route diagram. */
  label: string;
  subj: EType[];
  obj: EType[];
  /** Domain this relation tends to drag the player into (fallback: answer's domain). */
  domain?: Domain;
  fwd?: { text: (s: Entity) => string; base: number };
  inv?: {
    text: (o: Entity, group?: string) => string;
    base: number;
    group?: (x: Entity) => string[];
  };
  /** Every subject's object list is complete → a missing object is definitively wrong. */
  fwdClosed?: boolean;
  /** Every object's subject list is complete. */
  invClosed?: boolean | ((o: Entity) => boolean);
  symmetric?: boolean;
  explain: (s: Entity, o: Entity) => string;
}

const R = (d: RelationDef) => d;

export const RELATIONS: RelationDef[] = [
  /* ---------- geography ---------- */
  R({
    id: 'in_continent',
    label: 'CONTINENT',
    subj: ['country'],
    obj: ['continent'],
    fwd: { text: (s) => `On which continent is ${nm(s)}?`, base: 0.4 },
    inv: { text: (o) => `Name ${a(o.dem ?? o.name)} country.`, base: 0.2 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} lies in ${nm(o)}.`,
  }),
  R({
    id: 'capital',
    label: 'CAPITAL',
    subj: ['country'],
    obj: ['city'],
    fwd: { text: (s) => `What is the capital of ${nm(s)}?`, base: 0.6 },
    inv: { text: (o) => `${cap(nm(o))} is the capital of which country?`, base: 0.8 },
    fwdClosed: true,
    invClosed: true,
    explain: (s, o) => `${cap(nm(o))} is the capital of ${nm(s)}.`,
  }),
  R({
    id: 'city_in',
    label: 'LOCATED IN',
    subj: ['city'],
    obj: ['country'],
    fwd: { text: (s) => `In which country is the city of ${nm(s)}?`, base: 0.8 },
    inv: { text: (o) => `Name a city in ${nm(o)}.`, base: 0.6 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is in ${nm(o)}.`,
  }),
  R({
    id: 'borders',
    label: 'BORDERS',
    subj: ['country'],
    obj: ['country'],
    symmetric: true,
    fwd: { text: (s) => `Name a country that shares a land border with ${nm(s)}.`, base: 1.0 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} shares a land border with ${nm(o)}.`,
  }),
  R({
    id: 'river_country',
    label: 'FLOWS THROUGH',
    subj: ['river'],
    obj: ['country'],
    fwd: { text: (s) => `Name a country that ${nm(s)} flows through.`, base: 1.2 },
    inv: { text: (o) => `Name a major river that flows through ${nm(o)}.`, base: 1.4 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} flows through ${nm(o)}.`,
  }),
  R({
    id: 'on_river',
    label: 'ON THE RIVER',
    subj: ['city'],
    obj: ['river'],
    fwd: { text: (s) => `Which river flows through ${nm(s)}?`, base: 1.3 },
    inv: { text: (o) => `Name a city on ${nm(o)}.`, base: 1.3 },
    explain: (s, o) => `${cap(nm(s))} stands on ${nm(o)}.`,
  }),
  R({
    id: 'highest_peak',
    label: 'HIGHEST PEAK',
    subj: ['country'],
    obj: ['mountain'],
    fwd: { text: (s) => `What is the highest mountain in ${nm(s)}?`, base: 1.8 },
    inv: { text: (o) => `${cap(nm(o))} is the highest peak of which country?`, base: 1.6 },
    fwdClosed: true,
    invClosed: true,
    explain: (s, o) => `${cap(nm(o))} is the highest point of ${nm(s)}.`,
  }),
  R({
    id: 'mountain_in',
    label: 'RANGE',
    subj: ['mountain'],
    obj: ['country'],
    fwd: { text: (s) => `In which country is ${nm(s)}?`, base: 1.2 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is in ${nm(o)}.`,
  }),
  R({
    id: 'official_language',
    label: 'LANGUAGE',
    subj: ['country'],
    obj: ['language'],
    domain: 'language',
    fwd: { text: (s) => `Name an official language of ${nm(s)}.`, base: 0.8 },
    inv: { text: (o) => `In which country is ${nm(o)} an official language?`, base: 1.0 },
    fwdClosed: true,
    invClosed: true,
    explain: (s, o) => `${cap(nm(o))} is an official language of ${nm(s)}.`,
  }),
  R({
    id: 'member_state',
    label: 'MEMBER STATE',
    subj: ['country'],
    obj: ['org'],
    inv: { text: (o) => `Name a member state of ${nm(o)}.`, base: 0.9 },
    invClosed: true,
    explain: (s, o) => `${cap(nm(s))} is a member of ${nm(o)}.`,
  }),

  /* ---------- people & places ---------- */
  R({
    id: 'born_city',
    label: 'BORN IN',
    subj: ['person'],
    obj: ['city'],
    fwd: { text: (s) => `In which city was ${nm(s)} born?`, base: 2.0 },
    inv: {
      text: (o, g) => `Name ${a(personNoun(g))} born in ${nm(o)}.`,
      base: 2.0,
      group: personGroups,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was born in ${nm(o)}.`,
  }),
  R({
    id: 'born_country',
    label: 'BORN IN',
    subj: ['person'],
    obj: ['country'],
    fwd: { text: (s) => `In which present-day country was ${nm(s)} born?`, base: 1.4 },
    inv: {
      text: (o, g) => `Name ${a(personNoun(g))} born in what is now ${nm(o)}.`,
      base: 1.2,
      group: personGroups,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was born in what is now ${nm(o)}.`,
  }),
  R({
    id: 'born_state',
    label: 'BORN UNDER',
    subj: ['person'],
    obj: ['state'],
    domain: 'history',
    fwd: { text: (s) => `${cap(nm(s))} was born in which empire or historical state?`, base: 2.2 },
    inv: {
      text: (o, g) => `Name ${a(personNoun(g))} born in ${nm(o)}.`,
      base: 2.2,
      group: personGroups,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was born in ${nm(o)}.`,
  }),
  R({
    id: 'died_city',
    label: 'DIED IN',
    subj: ['person'],
    obj: ['city'],
    fwd: { text: (s) => `In which city did ${nm(s)} die?`, base: 2.6 },
    inv: {
      text: (o, g) => `Name ${a(personNoun(g))} who died in ${nm(o)}.`,
      base: 2.4,
      group: personGroups,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} died in ${nm(o)}.`,
  }),
  R({
    id: 'studied_at',
    label: 'STUDIED AT',
    subj: ['person'],
    obj: ['university'],
    fwd: { text: (s) => `Name a university where ${nm(s)} studied.`, base: 2.4 },
    inv: {
      text: (o, g) => `Name ${a(personNoun(g))} who studied at ${nm(o)}.`,
      base: 2.0,
      group: personGroups,
    },
    explain: (s, o) => `${cap(nm(s))} studied at ${nm(o)}.`,
  }),
  R({
    id: 'worked_at',
    label: 'WORKED AT',
    subj: ['person'],
    obj: ['university', 'org', 'company'],
    fwd: { text: (s) => `Name an institution where ${nm(s)} worked.`, base: 2.6 },
    inv: {
      text: (o, g) => `Name ${a(personNoun(g))} who worked at ${nm(o)}.`,
      base: 2.2,
      group: personGroups,
    },
    explain: (s, o) => `${cap(nm(s))} worked at ${nm(o)}.`,
  }),
  R({
    id: 'located_in',
    label: 'LOCATED IN',
    subj: ['building', 'museum', 'university', 'org', 'sculpture'],
    obj: ['city'],
    fwd: { text: (s) => `In which city is ${nm(s)}?`, base: 1.0 },
    inv: {
      text: (o, g) => `Name ${a(g === 'building' ? 'landmark' : typeNoun(g))} in ${nm(o)}.`,
      base: 1.2,
      group: typeGroup,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is in ${nm(o)}.`,
  }),
  R({
    id: 'designed_by',
    label: 'DESIGNED BY',
    subj: ['building', 'invention', 'sculpture', 'company', 'museum'],
    obj: ['person'],
    fwd: { text: (s) => `Who designed ${nm(s)}?`, base: 1.8 },
    inv: {
      text: (o, g) => `Name ${a(g === 'building' ? 'building' : typeNoun(g))} designed by ${nm(o)}.`,
      base: 2.2,
      group: typeGroup,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was designed by ${nm(o)}.`,
  }),

  /* ---------- history ---------- */
  R({
    id: 'ruled',
    label: 'RULED',
    subj: ['person'],
    obj: ['state', 'country'],
    domain: 'history',
    fwd: { text: (s) => `Which empire or state did ${nm(s)} rule?`, base: 1.8 },
    inv: { text: (o) => `Name a ruler of ${nm(o)}.`, base: 1.8 },
    explain: (s, o) => `${cap(nm(s))} ruled ${nm(o)}.`,
  }),
  R({
    id: 'capital_hist',
    label: 'SEAT OF POWER',
    subj: ['state'],
    obj: ['city'],
    domain: 'history',
    fwd: { text: (s) => `What was the capital of ${nm(s)}?`, base: 1.8 },
    inv: { text: (o) => `${cap(nm(o))} was the capital of which empire or historical state?`, base: 2.2 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(o))} was the capital of ${nm(s)}.`,
  }),
  R({
    id: 'succeeded_by',
    label: 'BROKE UP INTO',
    subj: ['state'],
    obj: ['country', 'state'],
    domain: 'history',
    fwd: { text: (s) => `Name a state that emerged from the dissolution of ${nm(s)}.`, base: 2.0 },
    inv: { text: (o) => `${cap(nm(o))} emerged from the dissolution of which state?`, base: 2.4 },
    explain: (s, o) => `${cap(nm(o))} emerged from the dissolution of ${nm(s)}.`,
  }),
  R({
    id: 'partitioned_by',
    label: 'PARTITIONED BY',
    subj: ['state'],
    obj: ['treaty'],
    domain: 'history',
    fwd: { text: (s) => `Name a post-war treaty that carved up the territory of ${nm(s)}.`, base: 2.6 },
    inv: { text: (o) => `${cap(nm(o))} carved up the territory of which empire?`, base: 2.6 },
    fwdClosed: true,
    invClosed: true,
    explain: (s, o) => `${cap(nm(o))} carved up the territory of ${nm(s)}.`,
  }),
  R({
    id: 'signed_by',
    label: 'SIGNED BY',
    subj: ['treaty'],
    obj: ['country', 'state'],
    domain: 'history',
    fwd: { text: (s) => `Which defeated power signed ${nm(s)}?`, base: 2.6 },
    inv: { text: (o) => `Name a treaty that ${nm(o)} signed after a war.`, base: 2.8 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was signed by ${nm(o)}.`,
  }),
  R({
    id: 'gained_under',
    label: 'GAINED LAND',
    subj: ['treaty'],
    obj: ['country', 'state'],
    domain: 'history',
    fwd: { text: (s) => `Name a country that gained territory under ${nm(s)}.`, base: 2.8 },
    inv: { text: (o) => `Name a treaty under which ${nm(o)} gained territory.`, base: 3.0 },
    explain: (s, o) => `${cap(nm(o))} gained territory under ${nm(s)}.`,
  }),
  R({
    id: 'participant',
    label: 'FOUGHT IN',
    subj: ['country', 'state'],
    obj: ['event'],
    domain: 'history',
    inv: { text: (o) => `Name a state that fought in ${nm(o)}.`, base: 1.4 },
    explain: (s, o) => `${cap(nm(s))} fought in ${nm(o)}.`,
  }),
  R({
    id: 'event_place',
    label: 'TOOK PLACE IN',
    subj: ['event'],
    obj: ['city', 'country'],
    domain: 'history',
    fwd: { text: (s) => `Where did ${nm(s)} take place?`, base: 2.0 },
    inv: { text: (o) => `Name a historical event that took place in ${nm(o)}.`, base: 2.4 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} took place in ${nm(o)}.`,
  }),
  R({
    id: 'triggered',
    label: 'TRIGGERED',
    subj: ['event'],
    obj: ['event'],
    domain: 'history',
    fwd: { text: (s) => `Which larger conflict did ${nm(s)} help trigger?`, base: 2.2 },
    inv: { text: (o) => `Name an event that helped trigger ${nm(o)}.`, base: 2.4 },
    explain: (s, o) => `${cap(nm(s))} helped trigger ${nm(o)}.`,
  }),
  R({
    id: 'ended_by',
    label: 'ENDED BY',
    subj: ['event'],
    obj: ['treaty'],
    domain: 'history',
    fwd: { text: (s) => `Name a treaty that formally ended ${nm(s)}.`, base: 2.4 },
    inv: { text: (o) => `Which war did ${nm(o)} help bring to a close?`, base: 2.2 },
    explain: (s, o) => `${cap(nm(o))} formally ended ${nm(s)}.`,
  }),

  /* ---------- founders, companies ---------- */
  R({
    id: 'founded_by',
    label: 'FOUNDED BY',
    subj: ['company', 'org', 'city', 'state', 'country', 'band', 'university', 'museum', 'movement', 'hub'],
    obj: ['person'],
    fwd: { text: (s) => `Who founded ${nm(s)}?`, base: 1.4 },
    inv: {
      text: (o, g) => `Name ${a(typeNoun(g))} founded or co-founded by ${nm(o)}.`,
      base: 1.6,
      group: typeGroup,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was founded by ${nm(o)}.`,
  }),
  R({
    id: 'hq_city',
    label: 'BASED IN',
    subj: ['company', 'org'],
    obj: ['city'],
    domain: 'technology',
    fwd: { text: (s) => `In which city is ${nm(s)} headquartered?`, base: 1.8 },
    inv: { text: (o) => `Name a company headquartered in ${nm(o)}.`, base: 1.8 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is headquartered in ${nm(o)}.`,
  }),
  R({
    id: 'hq_country',
    label: 'BASED IN',
    subj: ['company'],
    obj: ['country'],
    domain: 'technology',
    fwd: { text: (s) => `In which country is ${nm(s)} headquartered?`, base: 0.9 },
    inv: {
      text: (o, g) => `Name ${a(`${o.dem ?? o.name} ${COMPANY_NOUNS[g ?? ''] ?? 'company'}`)}.`,
      base: 0.9,
      group: companyGroups,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is headquartered in ${nm(o)}.`,
  }),
  R({
    id: 'owned_by',
    label: 'OWNED BY',
    subj: ['company'],
    obj: ['company'],
    domain: 'technology',
    fwd: { text: (s) => `Which company owns ${nm(s)}?`, base: 2.0 },
    inv: { text: (o) => `Name a company or brand owned by ${nm(o)}.`, base: 1.8 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is owned by ${nm(o)}.`,
  }),
  R({
    id: 'product_of',
    label: 'MADE BY',
    subj: ['invention', 'software'],
    obj: ['company'],
    domain: 'technology',
    fwd: { text: (s) => `Which company created ${nm(s)}?`, base: 1.4 },
    inv: { text: (o) => `Name a product created by ${nm(o)}.`, base: 1.4 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was created by ${nm(o)}.`,
  }),

  /* ---------- science, maths ---------- */
  R({
    id: 'discovered_by',
    label: 'DISCOVERED BY',
    subj: ['element', 'planet', 'moon', 'concept', 'law', 'animal'],
    obj: ['person'],
    fwd: { text: (s) => `Who discovered ${nm(s)}?`, base: 2.0 },
    inv: {
      text: (o, g) => `Name ${a(typeNoun(g))} discovered by ${nm(o)}.`,
      base: 2.0,
      group: typeGroup,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was discovered by ${nm(o)}.`,
  }),
  R({
    id: 'invented_by',
    label: 'INVENTED BY',
    subj: ['invention', 'instrument', 'concept', 'script'],
    obj: ['person'],
    domain: 'technology',
    fwd: { text: (s) => `Who invented ${nm(s)}?`, base: 1.6 },
    inv: { text: (o) => `Name an invention credited to ${nm(o)}.`, base: 1.8 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is credited to ${nm(o)}.`,
  }),
  R({
    id: 'formulated_by',
    label: 'FORMULATED BY',
    subj: ['law', 'concept', 'theorem'],
    obj: ['person'],
    fwd: { text: (s) => `Who formulated ${nm(s)}?`, base: 2.0 },
    inv: {
      text: (o, g) => `Name ${a(typeNoun(g))} formulated by ${nm(o)}.`,
      base: 2.2,
      group: typeGroup,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was formulated by ${nm(o)}.`,
  }),
  R({
    id: 'proved_by',
    label: 'PROVED BY',
    subj: ['theorem'],
    obj: ['person'],
    domain: 'math',
    fwd: { text: (s) => `Who proved ${nm(s)}?`, base: 2.6 },
    inv: { text: (o) => `Name a theorem or conjecture proved by ${nm(o)}.`, base: 2.6 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was proved by ${nm(o)}.`,
  }),
  R({
    id: 'developed_by',
    label: 'CREATED BY',
    subj: ['software', 'concept', 'hub', 'language'],
    obj: ['person'],
    domain: 'technology',
    fwd: { text: (s) => `Who created ${nm(s)}?`, base: 1.8 },
    inv: { text: (o) => `Name something created by ${nm(o)}.`, base: 2.0 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was created by ${nm(o)}.`,
  }),
  R({
    id: 'named_after',
    label: 'NAMED AFTER',
    subj: [
      'element',
      'planet',
      'moon',
      'company',
      'city',
      'country',
      'continent',
      'concept',
      'law',
      'theorem',
      'software',
      'university',
      'script',
      'band',
      'invention',
      'mountain',
      'river',
      'animal',
      'movement',
      'museum',
    ],
    obj: ['person', 'deity', 'country', 'continent', 'city', 'planet', 'band', 'concept', 'state', 'book', 'novel', 'painting', 'poem', 'play'],
    fwd: { text: (s) => `Who or what is ${nm(s)} named after?`, base: 2.0 },
    inv: {
      text: (o, g) => `Name ${a(typeNoun(g))} named after ${nm(o)}.`,
      base: 2.0,
      group: typeGroup,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is named after ${nm(o)}.`,
  }),
  R({
    id: 'archive_fact',
    label: 'CONNECTION',
    subj: ['concept', 'software', 'team', 'dish', 'game', 'sport', 'venue', 'building', 'city', 'country', 'person', 'invention', 'company', 'planet', 'animal', 'film', 'band', 'album'],
    obj: ['concept', 'team', 'dish', 'game', 'sport', 'venue', 'building', 'city', 'country', 'person', 'invention', 'company', 'planet', 'animal', 'film', 'band', 'album', 'novel'],
    explain: (s, o) => `${cap(nm(s))} connects to ${nm(o)}.`,
  }),
  R({
    id: 'member_of',
    label: 'MEMBER',
    subj: [
      'element', 'planet', 'animal', 'deity', 'country', 'person', 'composition', 'building', 'theorem', 'concept', 'film', 'band',
      'continent', 'state', 'city', 'river', 'mountain', 'org', 'company', 'moon', 'event', 'treaty', 'language', 'family', 'script',
      'novel', 'play', 'poem', 'book', 'opera', 'album', 'painting', 'sculpture', 'museum', 'university', 'movement', 'law',
      'invention', 'software', 'instrument', 'game', 'show', 'song', 'team', 'venue', 'place', 'vehicle', 'dish', 'plant', 'genre',
      'character', 'sport', 'thing',
    ],
    obj: ['hub'],
    inv: { text: (o) => `Name ${a(o.noun ?? 'member of ' + nm(o))}.`, base: 0.4 },
    invClosed: (o) => !!o.complete,
    explain: (s, o) => `${cap(nm(s))} is ${a(o.noun ?? 'member of ' + nm(o))}.`,
  }),
  R({
    id: 'orbits',
    label: 'ORBITS',
    subj: ['moon'],
    obj: ['planet'],
    domain: 'space',
    fwd: { text: (s) => `Which planet does ${nm(s)} orbit?`, base: 1.4 },
    inv: { text: (o) => `Name a moon of ${nm(o)}.`, base: 1.4 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} orbits ${nm(o)}.`,
  }),
  R({
    id: 'world_cup_host',
    label: 'WORLD CUP HOST',
    subj: ['concept'],
    obj: ['country', 'concept', 'state'],
    domain: 'soccer',
    fwd: { text: (s) => `Name a country that hosted the ${nm(s)}.`, base: 1.3 },
    inv: { text: (o) => `Name a men's or women's FIFA World Cup hosted by ${nm(o)}.`, base: 1.8 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(o))} hosted the ${nm(s)}.`,
  }),
  R({
    id: 'world_cup_winner',
    label: 'WORLD CUP WINNER',
    subj: ['concept'],
    obj: ['country', 'concept', 'state'],
    domain: 'soccer',
    fwd: { text: (s) => `Who won the ${nm(s)}?`, base: 1.5 },
    inv: { text: (o) => `Name a men's or women's FIFA World Cup won by ${nm(o)}.`, base: 1.8 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(o))} won the ${nm(s)}.`,
  }),
  R({
    id: 'started_at',
    label: 'WORLD CUP APPEARANCE',
    subj: ['person', 'concept'],
    obj: ['concept'],
    domain: 'soccer',
    fwd: { text: (s) => `Name a men's FIFA World Cup where ${nm(s)} started a match.`, base: 2.1 },
    inv: { text: (o) => `Name a player who started a match at the ${nm(o)}.`, base: 3.2 },
    explain: (s, o) => `${cap(nm(s))} started a match at the ${nm(o)}.`,
  }),
  R({
    id: 'scored_at',
    label: 'WORLD CUP GOAL',
    subj: ['person', 'concept'],
    obj: ['concept'],
    domain: 'soccer',
    fwd: { text: (s) => `Name a men's FIFA World Cup where ${nm(s)} scored.`, base: 2.1 },
    inv: { text: (o) => `Name a player who scored at the ${nm(o)}.`, base: 3.2 },
    explain: (s, o) => `${cap(nm(s))} scored at the ${nm(o)}.`,
  }),
  R({
    id: 'won',
    label: 'LAUREATE',
    subj: ['person', 'org'],
    obj: ['hub'],
    fwd: { text: (s) => `Name a major prize awarded to ${nm(s)}.`, base: 2.4 },
    inv: { text: (o) => `Name a winner of ${nm(o)}.`, base: 1.6 },
    explain: (s, o) => `${cap(nm(s))} won ${nm(o)}.`,
  }),

  /* ---------- language ---------- */
  R({
    id: 'language_family',
    label: 'FAMILY',
    subj: ['language'],
    obj: ['family'],
    domain: 'language',
    fwd: { text: (s) => `To which language family does ${nm(s)} belong?`, base: 1.8 },
    inv: { text: (o) => `Name ${a(o.dem ?? o.name)} language.`, base: 1.6 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} belongs to the ${o.name}.`,
  }),
  R({
    id: 'script',
    label: 'WRITTEN IN',
    subj: ['language'],
    obj: ['script'],
    domain: 'language',
    fwd: { text: (s) => `Which writing system is used for ${nm(s)}?`, base: 1.6 },
    inv: { text: (o) => `Name a language written in ${nm(o)}.`, base: 1.4 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is written in ${nm(o)}.`,
  }),

  /* ---------- arts ---------- */
  R({
    id: 'author',
    label: 'WRITTEN BY',
    subj: ['novel', 'play', 'poem', 'book'],
    obj: ['person'],
    domain: 'literature',
    fwd: { text: (s) => `Who wrote ${nm(s)}?`, base: 1.2 },
    inv: {
      text: (o, g) => `Name ${a(typeNoun(g))} by ${nm(o)}.`,
      base: 1.4,
      group: typeGroup,
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was written by ${nm(o)}.`,
  }),
  R({
    id: 'composer',
    label: 'COMPOSED BY',
    subj: ['opera', 'composition'],
    obj: ['person'],
    domain: 'music',
    fwd: { text: (s) => `Who composed ${nm(s)}?`, base: 1.6 },
    inv: {
      text: (o, g) => `Name ${a(g === 'opera' ? 'opera' : 'work')} by ${nm(o)}.`,
      base: 1.8,
      group: (x) => [x.type === 'opera' ? 'opera' : 'composition'],
    },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was composed by ${nm(o)}.`,
  }),
  R({
    id: 'performed_by',
    label: 'RECORDED BY',
    subj: ['album', 'song'],
    obj: ['band', 'person'],
    domain: 'music',
    fwd: { text: (s) => `Who recorded the album ${nm(s)}?`, base: 1.6 },
    inv: { text: (o) => `Name a studio album by ${nm(o)}.`, base: 1.8 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is an album by ${nm(o)}.`,
  }),
  R({
    id: 'band_member',
    label: 'MEMBER OF',
    subj: ['person'],
    obj: ['band'],
    domain: 'music',
    fwd: { text: (s) => `Which band was ${nm(s)} a member of?`, base: 1.4 },
    inv: { text: (o) => `Name a member of ${nm(o)}.`, base: 1.2 },
    explain: (s, o) => `${cap(nm(s))} was a member of ${nm(o)}.`,
  }),
  R({
    id: 'director',
    label: 'DIRECTED BY',
    subj: ['film'],
    obj: ['person'],
    domain: 'film',
    fwd: { text: (s) => `Who directed ${nm(s)}?`, base: 1.4 },
    inv: { text: (o) => `Name a film directed by ${nm(o)}.`, base: 1.4 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was directed by ${nm(o)}.`,
  }),
  R({
    id: 'starring',
    label: 'STARRING',
    subj: ['film', 'show'],
    obj: ['person'],
    domain: 'film',
    fwd: { text: (s) => `Name an actor who appeared in ${nm(s)}.`, base: 1.8 },
    inv: { text: (o) => `Name a film or television series with ${nm(o)} in the cast.`, base: 1.4 },
    explain: (s, o) => `${cap(nm(o))} appeared in ${nm(s)}.`,
  }),
  R({
    id: 'adapted_from',
    label: 'ADAPTED FROM',
    subj: ['film', 'opera', 'composition'],
    obj: ['novel', 'play', 'book', 'poem'],
    fwd: { text: (s) => `${cap(nm(s))} is adapted from which literary work?`, base: 2.0 },
    inv: { text: (o) => `Name a film, opera or composition adapted from ${nm(o)}.`, base: 2.2 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is adapted from ${nm(o)}.`,
  }),
  R({
    id: 'features_music',
    label: 'SCORED WITH',
    subj: ['film'],
    obj: ['composition', 'opera'],
    fwd: { text: (s) => `Name a piece of classical music famously used in ${nm(s)}.`, base: 2.8 },
    inv: { text: (o) => `Which film famously uses ${nm(o)}?`, base: 2.6 },
    explain: (s, o) => `${cap(nm(s))} famously uses ${nm(o)}.`,
  }),
  R({
    id: 'painted_by',
    label: 'PAINTED BY',
    subj: ['painting'],
    obj: ['person'],
    domain: 'art',
    fwd: { text: (s) => `Who painted ${nm(s)}?`, base: 1.2 },
    inv: { text: (o) => `Name a painting by ${nm(o)}.`, base: 1.6 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was painted by ${nm(o)}.`,
  }),
  R({
    id: 'sculpted_by',
    label: 'SCULPTED BY',
    subj: ['sculpture'],
    obj: ['person'],
    domain: 'art',
    fwd: { text: (s) => `Who sculpted ${nm(s)}?`, base: 1.8 },
    inv: { text: (o) => `Name a sculpture by ${nm(o)}.`, base: 2.0 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was sculpted by ${nm(o)}.`,
  }),
  R({
    id: 'held_in',
    label: 'HELD IN',
    subj: ['painting', 'sculpture'],
    obj: ['museum'],
    domain: 'art',
    fwd: { text: (s) => `In which museum is ${nm(s)} held?`, base: 2.0 },
    inv: { text: (o) => `Name a work of art held in ${nm(o)}.`, base: 2.0 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} is held in ${nm(o)}.`,
  }),
  R({
    id: 'movement',
    label: 'MOVEMENT',
    subj: ['person'],
    obj: ['movement'],
    fwd: { text: (s) => `Name an artistic or intellectual movement that ${nm(s)} is associated with.`, base: 2.0 },
    inv: {
      text: (o, g) => `Name ${a(personNoun(g))} associated with ${nm(o)}.`,
      base: 1.8,
      group: personGroups,
    },
    explain: (s, o) => `${cap(nm(s))} is associated with ${nm(o)}.`,
  }),
  R({
    id: 'student_of',
    label: 'STUDENT OF',
    subj: ['person'],
    obj: ['person'],
    fwd: { text: (s) => `Who was a teacher of ${nm(s)}?`, base: 2.4 },
    inv: { text: (o) => `Name a student of ${nm(o)}.`, base: 2.2 },
    explain: (s, o) => `${cap(nm(s))} studied under ${nm(o)}.`,
  }),
  R({
    id: 'based_on',
    label: 'BASED ON',
    subj: ['composition', 'opera', 'novel', 'play', 'film', 'painting'],
    obj: ['book', 'novel', 'play', 'poem', 'composition', 'person', 'event', 'deity'],
    fwd: { text: (s) => `${cap(nm(s))} was inspired by which work, figure or event?`, base: 2.6 },
    inv: { text: (o) => `Name a work inspired by ${nm(o)}.`, base: 2.6 },
    fwdClosed: true,
    explain: (s, o) => `${cap(nm(s))} was inspired by ${nm(o)}.`,
  }),

  /* ---------- myth ---------- */
  R({
    id: 'child_of',
    label: 'CHILD OF',
    subj: ['deity', 'person'],
    obj: ['deity', 'person'],
    domain: 'myth',
    fwd: { text: (s) => `Name a parent of ${nm(s)}.`, base: 1.8 },
    inv: { text: (o) => `Name a child of ${nm(o)}.`, base: 1.8 },
    explain: (s, o) => `${cap(nm(s))} is a child of ${nm(o)}.`,
  }),
  R({
    id: 'roman_equiv',
    label: 'ROMAN NAME',
    subj: ['deity'],
    obj: ['deity'],
    domain: 'myth',
    fwd: { text: (s) => `What is the Roman counterpart of the Greek deity ${nm(s)}?`, base: 1.6 },
    inv: { text: (o) => `Which Greek deity corresponds to the Roman ${nm(o)}?`, base: 1.8 },
    fwdClosed: true,
    invClosed: true,
    explain: (s, o) => `${cap(nm(o))} is the Roman counterpart of ${nm(s)}.`,
  }),
  R({
    id: 'god_of',
    label: 'DOMAIN',
    subj: ['deity'],
    obj: ['concept', 'planet'],
    domain: 'myth',
    fwd: { text: (s) => `${cap(nm(s))} was the deity of what?`, base: 1.8 },
    inv: { text: (o) => `Name a Greek or Roman deity of ${nm(o)}.`, base: 1.6 },
    explain: (s, o) => `${cap(nm(s))} was a deity of ${nm(o)}.`,
  }),

  /* ---------- nature ---------- */
  R({
    id: 'native_to',
    label: 'NATIVE TO',
    subj: ['animal'],
    obj: ['country', 'continent'],
    domain: 'nature',
    fwd: { text: (s) => `Name a country or continent where ${nm(s)} is native.`, base: 1.4 },
    inv: { text: (o) => `Name an animal native to ${nm(o)}.`, base: 1.6 },
    explain: (s, o) => `${cap(nm(s))} is native to ${nm(o)}.`,
  }),
  R({
    id: 'studied_species',
    label: 'STUDIED',
    subj: ['person'],
    obj: ['animal', 'concept'],
    domain: 'nature',
    fwd: { text: (s) => `Name a species or phenomenon that ${nm(s)} is famous for studying.`, base: 2.6 },
    inv: { text: (o) => `Which scientist is famous for studying ${nm(o)}?`, base: 2.4 },
    explain: (s, o) => `${cap(nm(s))} is famous for studying ${nm(o)}.`,
  }),
  /* ---------- imported knowledge (Wikidata facets) ---------- */
  R({
    id: 'citizen_of',
    label: 'FROM',
    subj: ['person'],
    obj: ['country', 'state'],
    fwd: { text: (s) => `Which country is ${nm(s)} from?`, base: 0.9 },
    inv: {
      text: (o, g) => (g ? (demNoun(o, g) ? `Name ${demNoun(o, g)}.` : `Name ${a(g)} from ${nm(o)}.`) : `Name a person from ${nm(o)}.`),
      base: 1.1,
      group: kindGroup,
    },
    explain: (s, o) => `${cap(nm(s))} is from ${nm(o)}.`,
  }),
  R({
    id: 'plays_for',
    label: 'PLAYED FOR',
    subj: ['person'],
    obj: ['team'],
    fwd: { text: (s) => `Name a team that ${nm(s)} played for.`, base: 1.7 },
    inv: { text: (o, g) => `Name ${a(g ?? 'player')} who played for ${nm(o)}.`, base: 1.7, group: (x) => kindGroup(x).filter((k) => TEAM_KINDS.has(k)) },
    explain: (s, o) => `${cap(nm(s))} played for ${nm(o)}.`,
  }),
  R({
    id: 'home_ground',
    label: 'HOME GROUND',
    subj: ['team'],
    obj: ['venue'],
    domain: 'sports',
    fwd: { text: (s) => `Name a ground where ${nm(s)} have played home matches.`, base: 1.9 },
    inv: { text: (o) => `Name a team that plays home matches at ${nm(o)}.`, base: 2.1 },
    explain: (s, o) => `${cap(nm(s))} play at ${nm(o)}.`,
  }),
  R({
    id: 'in_country',
    label: 'LOCATED IN',
    subj: ['team', 'venue', 'place', 'university', 'museum', 'company', 'org', 'building', 'event', 'vehicle'],
    obj: ['country'],
    fwd: { text: (s) => `In which country is ${nm(s)}?`, base: 0.9 },
    inv: { text: (o, g) => `Name ${a(g ?? 'place')} in ${nm(o)}.`, base: 1.2, group: kindGroup },
    explain: (s, o) => `${cap(nm(s))} is in ${nm(o)}.`,
  }),
  R({
    id: 'origin_country',
    label: 'ORIGIN',
    subj: ['dish', 'sport', 'instrument', 'film', 'show', 'band', 'animal', 'vehicle', 'game', 'company', 'novel', 'song', 'album'],
    obj: ['country'],
    inv: {
      text: (o, g) => (g ? (demNoun(o, g) ? `Name ${demNoun(o, g)}.` : `Name ${a(g)} from ${nm(o)}.`) : `Name something from ${nm(o)}.`),
      base: 1.1,
      group: kindGroup,
    },
    explain: (s, o) => `${cap(nm(s))} is associated with ${nm(o)}.`,
  }),
  R({
    id: 'has_genre',
    label: 'GENRE',
    subj: ['film', 'show', 'game', 'album', 'song', 'novel', 'band'],
    obj: ['genre'],
    inv: { text: (o, g) => `Name ${a(genreNoun(o, g))}.`, base: 1.3, group: kindGroup },
    explain: (s, o) => `${cap(nm(s))} is ${a(o.name)}.`.replace(/\*/g, ''),
  }),
  R({
    id: 'game_developer',
    label: 'DEVELOPED BY',
    subj: ['game'],
    obj: ['company'],
    domain: 'games',
    fwd: { text: (s) => `Which company developed ${nm(s)}?`, base: 1.6 },
    inv: { text: (o) => `Name a video game developed by ${nm(o)}.`, base: 1.4 },
    explain: (s, o) => `${cap(nm(s))} was developed by ${nm(o)}.`,
  }),
  R({
    id: 'manufacturer',
    label: 'MADE BY',
    subj: ['vehicle'],
    obj: ['company'],
    domain: 'transport',
    fwd: { text: (s) => `Which company makes ${nm(s)}?`, base: 1.5 },
    inv: { text: (o, g) => `Name ${a(g ?? 'vehicle')} made by ${nm(o)}.`, base: 1.4, group: kindGroup },
    explain: (s, o) => `${cap(nm(s))} is made by ${nm(o)}.`,
  }),
  R({
    id: 'sport_of',
    label: 'SPORT',
    subj: ['team', 'venue', 'person', 'event'],
    obj: ['sport'],
    domain: 'sports',
    fwd: { text: (s) => `Which sport is ${nm(s)} associated with?`, base: 1.2 },
    inv: { text: (o, g) => `Name ${a(g ?? 'team')} associated with ${nm(o)}.`, base: 1.4, group: kindGroup },
    explain: (s, o) => `${cap(nm(s))} is associated with ${nm(o)}.`,
  }),
  R({
    id: 'appears_in',
    label: 'APPEARS IN',
    subj: ['character'],
    obj: ['film', 'show', 'game', 'novel', 'book', 'play', 'concept', 'band'],
    domain: 'pop',
    fwd: { text: (s) => `In which work does ${nm(s)} appear?`, base: 1.6 },
    inv: { text: (o) => `Name a fictional character from ${nm(o)}.`, base: 1.3 },
    explain: (s, o) => `${cap(nm(s))} appears in ${nm(o)}.`,
  }),
  R({
    id: 'related_topic',
    label: 'RELATED',
    subj: ['hub'],
    obj: ['hub'],
    symmetric: true,
    explain: (s, o) => `${cap(nm(s))} relates to ${nm(o)}.`,
  }),
];

export const REL: Record<string, RelationDef> = Object.fromEntries(RELATIONS.map((r) => [r.id, r]));
