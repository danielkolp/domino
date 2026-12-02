/**
 * Knowledge graph schema.
 * Nodes are factual entities; edges are factual relationships between them.
 * Questions are never stored — they are generated from edges by the engine.
 */

export type Domain =
  | 'geography'
  | 'history'
  | 'science'
  | 'space'
  | 'math'
  | 'literature'
  | 'music'
  | 'film'
  | 'philosophy'
  | 'language'
  | 'technology'
  | 'nature'
  | 'art'
  | 'myth'
  | 'sports'
  | 'food'
  | 'games'
  | 'transport'
  | 'weather'
  | 'architecture'
  | 'soccer'
  | 'lol'
  | 'pop';

export const DOMAINS: Domain[] = [
  'geography',
  'history',
  'science',
  'space',
  'math',
  'literature',
  'music',
  'film',
  'philosophy',
  'language',
  'technology',
  'nature',
  'art',
  'myth',
  'sports',
  'food',
  'games',
  'transport',
  'weather',
  'architecture',
  'soccer',
  'lol',
  'pop',
];

export type EType =
  | 'continent'
  | 'country'
  | 'state' // historical state / empire
  | 'city'
  | 'river'
  | 'mountain'
  | 'org'
  | 'person'
  | 'deity'
  | 'company'
  | 'element'
  | 'planet'
  | 'moon'
  | 'hub'
  | 'event'
  | 'treaty'
  | 'language'
  | 'family' // language family
  | 'script'
  | 'novel'
  | 'play'
  | 'poem'
  | 'book'
  | 'opera'
  | 'composition'
  | 'album'
  | 'band'
  | 'film'
  | 'painting'
  | 'sculpture'
  | 'building'
  | 'museum'
  | 'university'
  | 'movement'
  | 'concept'
  | 'theorem'
  | 'law'
  | 'invention'
  | 'software'
  | 'animal'
  | 'instrument'
  | 'game' // video, board and card games
  | 'show' // television and anime series
  | 'song'
  | 'team'
  | 'venue' // stadiums, parks, landmarks, airports
  | 'place' // islands, lakes, volcanoes …
  | 'vehicle'
  | 'dish' // food and drink
  | 'plant'
  | 'genre'
  | 'character' // fictional characters
  | 'sport'
  | 'thing'; // everyday common nouns from the lexicon

export interface Entity {
  id: string;
  name: string;
  type: EType;
  domain: Domain;
  /** 1 = deeply obscure … 5 = everyone knows it */
  fame: number;
  aliases: string[];
  /** Reviewed conventional short names that take precedence over imported aliases. */
  preferredAliases?: string[];
  tags: string[];
  /** Adjective form used in generated questions ("German", "European"). */
  dem?: string;
  /** Rendered with a leading "the" inside sentences. */
  the?: boolean;
  /** Title of a work — rendered in italics. */
  title?: boolean;
  /** For hubs: the noun for their members ("chemical element"). */
  noun?: string;
  /** For hubs: membership in the archive is exhaustive. */
  complete?: boolean;
  /** Source for a reviewed answer bank and its stated scope. */
  answerSource?: string;
  /**
   * The name is a common noun ("Periodic table", "Kangaroo"): lower-case its
   * first letter inside a sentence. Derived in buildGraph unless set explicitly.
   */
  common?: boolean;
  /** Wikidata item id ("Q42") when the entity came from, or was matched to, Wikidata. */
  qid?: string;
  /**
   * Nouns this entity can be grouped under in questions ("footballer", "stadium").
   * Assigned from the categories it belongs to.
   */
  kinds?: string[];
  /** For complete hubs: tempting non-members that get a free retry instead of ending the run. */
  near?: string[];
  /** Plural of `noun` for hubs ("Name 3 footballers."). */
  plural?: string;
  /** Wikidata check describing hub membership, for live verification. */
  wd?: { p: string; v: string[]; closure?: boolean }[];
}

export interface Edge {
  s: string;
  rel: string;
  o: string;
  /** Edge-specific forward question; single valid answer = o. */
  q?: string;
  /** Edge-specific inverse question; single valid answer = s. */
  qi?: string;
  /** Short factual explanation shown when a run ends on this edge. */
  note?: string;
  /** Alternate ways to type the object when answering this forward relation. */
  objectAliases?: string[];
  /** Topic of an authored clue that crosses entity domains. */
  topic?: Domain;
  /** Added by the builder (symmetric mirror or derived inference). */
  derived?: boolean;
  /**
   * Imported from Wikidata. Such lists are never treated as complete, so a guess missing from
   * one can't end a run (see `closed` in engine/questions.ts).
   */
  src?: 'wd';
}

export interface DataModule {
  entities: Entity[];
  edges: Edge[];
}
