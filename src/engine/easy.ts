import type { Graph } from '../graph/build';
import { key } from './normalize';
import type { Question } from './questions';

/**
 * What Easy may ask: clues most people can answer with a bit of thought. Fame alone can't
 * tell (a stadium or a minor footballer can score high), so the shapes are narrow:
 *  - a broad category ("Name a river.", "Name a film directed by Steven Spielberg.")
 *    with plenty of household answers and no second condition stacked on it;
 *  - basic geography about countries nearly everyone has heard of;
 *  - a few everyday kinds of thing from those countries ("Name a French film.").
 */
const HOUSEHOLD = new Set([
  'United States', 'Canada', 'Mexico', 'Brazil', 'Argentina', 'United Kingdom', 'Ireland', 'France', 'Spain', 'Portugal',
  'Italy', 'Germany', 'Switzerland', 'Austria', 'Netherlands', 'Belgium', 'Greece', 'Sweden', 'Norway', 'Russia', 'China',
  'Japan', 'India', 'Australia', 'New Zealand', 'Egypt', 'South Africa', 'Turkey', 'South Korea', 'Thailand',
  'Africa', 'Asia', 'Europe', 'North America', 'South America',
].map(key));

const GEOGRAPHY = new Set(['borders', 'city_in', 'capital', 'in_continent', 'official_language']);

/** Everyday categories whose members are common words rather than famous names. */
const EVERYDAY = new Set([
  'food_coffee_drinks', 'lex_fruit', 'lex_vegetable', 'lex_bird', 'lex_mammal', 'periodic_table', 'solar_system',
  'kg_animal', 'kg_drink', 'kg_sport', 'kg_board_game', 'lex_road_vehicle',
]);

/** Second conditions simple enough to ask about a household country. */
const KINDS = new Set(['actor', 'singer', 'band', 'film', 'television series', 'footballer', 'football club', 'car manufacturer', 'technology company']);

/** Household names an answer list needs before Easy asks it. */
const ENOUGH = { category: 3, named: 5, country: 3 };

function famousAnswers(g: Graph, q: Question, need: number): boolean {
  let famous = 0;
  for (const id of q.answers) if (g.entities.get(id)!.fame === 5 && ++famous >= need) return true;
  return false;
}

/**
 * `topical`: the player picked one topic. The broad rules leave most topics a dozen
 * clues, asked every run, so a famous subject with two household answers also counts
 * ("Name a Japanese car manufacturer.").
 */
export function easyEnough(g: Graph, q: Question, topical = false): boolean {
  if (q.easyVariety) return true;
  if (q.dir === 'edge' || q.dir === 'edgeInv') return false;
  const subject = g.entities.get(q.subject)!;
  const household = HOUSEHOLD.has(key(subject.name));
  if (household && GEOGRAPHY.has(q.rel)) return true;
  if (household && q.text.startsWith('Name ') && (q.group ? KINDS.has(q.group) : q.rel === 'river_country' || q.rel === 'event_place')) {
    return famousAnswers(g, q, ENOUGH.country);
  }
  // Naming a country's continent is fair for any well-known country, and keeps the chain linked.
  if (q.rel === 'in_continent' && q.dir === 'fwd' && subject.type === 'country' && subject.fame >= 4) return true;
  if (topical && (subject.type === 'hub' || subject.fame === 5) && famousAnswers(g, q, 2)) return true;
  if (q.group || !q.text.startsWith('Name ')) return false;
  if (EVERYDAY.has(q.subject)) return true;
  const category = subject.type === 'hub';
  if (!category && subject.fame < 5) return false;
  return famousAnswers(g, q, category ? ENOUGH.category : ENOUGH.named);
}
