import type { EType } from './schema';

/**
 * How the archive's relations and types map onto Wikidata, so the live check
 * can ask Wikidata about *any* question, not only the facts that are bundled.
 *
 * REL_PATHS: a SPARQL property path from a relation's subject to its object.
 * "Name a film starring Brad Pitt" (starring, inverse) checks
 * `?x wdt:P161 wd:<Brad Pitt>`; "Who directed Heat?" (director, forward)
 * checks `wd:<Heat> wdt:P57 ?x`.
 *
 * Relations left out have no clean Wikidata equivalent (treaties carving up
 * empires, mythological equivalents) or are complete in the archive.
 */
export const REL_PATHS: Partial<Record<string, string>> = {
  in_continent: 'wdt:P30',
  capital: 'wdt:P36',
  city_in: 'wdt:P17',
  borders: 'wdt:P47',
  river_country: 'wdt:P17',
  on_river: 'wdt:P206',
  highest_peak: 'wdt:P610',
  mountain_in: 'wdt:P17',
  official_language: 'wdt:P37',
  member_state: 'wdt:P463',
  born_city: 'wdt:P19',
  born_country: 'wdt:P19/wdt:P17',
  died_city: 'wdt:P20',
  studied_at: 'wdt:P69',
  worked_at: 'wdt:P108',
  located_in: '(wdt:P131|wdt:P276)+',
  designed_by: '(wdt:P84|wdt:P287)',
  capital_hist: 'wdt:P36',
  participant: '^wdt:P710',
  event_place: '(wdt:P276|wdt:P17)',
  founded_by: 'wdt:P112',
  hq_city: 'wdt:P159',
  hq_country: '(wdt:P159/wdt:P17|wdt:P17)',
  owned_by: '(wdt:P127|wdt:P749)',
  product_of: '(wdt:P176|wdt:P178)',
  discovered_by: 'wdt:P61',
  invented_by: 'wdt:P61',
  developed_by: '(wdt:P178|wdt:P170|wdt:P943)',
  named_after: 'wdt:P138',
  orbits: 'wdt:P397',
  won: 'wdt:P166',
  script: 'wdt:P282',
  author: 'wdt:P50',
  composer: 'wdt:P86',
  performed_by: 'wdt:P175',
  band_member: 'wdt:P463',
  director: 'wdt:P57',
  starring: 'wdt:P161',
  plays_for: 'wdt:P54',
  adapted_from: 'wdt:P144',
  based_on: 'wdt:P144',
  painted_by: 'wdt:P170',
  sculpted_by: 'wdt:P170',
  held_in: '(wdt:P195|wdt:P276)',
  movement: 'wdt:P135',
  student_of: 'wdt:P1066',
  child_of: '(wdt:P22|wdt:P25)',
  in_country: 'wdt:P17',
  sport_of: 'wdt:P641',
  native_to: '(wdt:P183|wdt:P9714)',
  citizen_of: 'wdt:P27',
  // A World Cup edition's winner is a national team; its country is the subject.
  world_cup_winner: 'wdt:P1346/(wdt:P1532|wdt:P17)',
  world_cup_host: 'wdt:P17',
  succeeded_by: '(wdt:P1366|^wdt:P1365)',
  // A ruler's office applies to the state or to one of its parts (King of Prussia → Kingdom of Prussia → Prussia).
  ruled: '(wdt:P39/wdt:P1001/wdt:P361*|^wdt:P35|^wdt:P6)',
  language_family: 'wdt:P279+',
  manufacturer: 'wdt:P176',
  // Discovered or first described, created, or written down by.
  formulated_by: '(wdt:P61|wdt:P170|wdt:P50)',
  // Its own domain, or that of the god it is said to be (Neptune gets the sea from Poseidon).
  god_of: '(wdt:P2925|wdt:P460/wdt:P2925)',
  proved_by: 'wdt:P1318',
  // A citizen of the state, or born in a place that was in it at the time (any rank: the state is historical).
  born_state: '(wdt:P27|wdt:P19/p:P17/ps:P17)',
};

/**
 * Wikidata classes for each archive type. An answer to a question must be an
 * instance of one of its answer types' classes ("Name a city in France" must
 * not accept a museum in France). Types without an entry are not constrained.
 */
export const TYPE_CLASSES: Partial<Record<EType, string[]>> = {
  continent: ['Q5107'],
  country: ['Q6256', 'Q3624078'],
  state: ['Q3024240', 'Q6256'],
  city: ['Q515', 'Q486972'],
  river: ['Q4022'],
  mountain: ['Q8502'],
  org: ['Q43229'],
  deity: ['Q178885'],
  company: ['Q4830453', 'Q43229'],
  element: ['Q11344'],
  planet: ['Q634'],
  moon: ['Q2537'],
  treaty: ['Q131569'],
  language: ['Q34770'],
  family: ['Q25295'],
  script: ['Q8192'],
  novel: ['Q8261', 'Q7725634'],
  play: ['Q25379', 'Q7725634'],
  poem: ['Q5185279', 'Q7725634'],
  book: ['Q571', 'Q7725634'],
  opera: ['Q1344'],
  composition: ['Q105543609'],
  album: ['Q482994'],
  band: ['Q215380', 'Q2088357'],
  film: ['Q11424'],
  painting: ['Q3305213'],
  sculpture: ['Q860861'],
  building: ['Q811979'],
  museum: ['Q33506'],
  university: ['Q3918', 'Q38723'],
  theorem: ['Q65943'],
  software: ['Q7397'],
  instrument: ['Q34379'],
  animal: ['Q16521'],
};
