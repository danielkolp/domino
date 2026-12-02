import type { Graph } from '../graph/build';
import { COMPANY_NOUNS, PERSON_NOUNS, TYPE_NOUNS } from '../graph/relations';
import type { Entity, EType } from '../graph/schema';
import { CLASSES } from '../knowledge/classes';
import type { Question } from './questions';

/**
 * Live verification against Wikidata, used only when the bundled archive can
 * neither confirm nor refute an answer.
 *
 * 1. `wbsearchentities` turns the typed text into candidate items (it searches
 *    labels *and* aliases, so "GTA 5" finds Grand Theft Auto V).
 * 2. One SPARQL query keeps the candidates that satisfy the question's own
 *    machine-checkable condition: a category ("instance of video game"), or a
 *    relation to the subject ("country of citizenship: Brazil").
 *
 * Only the typed answer text is sent. Network trouble or no match returns null
 * and the game treats the answer as unverified, exactly as if this layer
 * did not exist.
 */

export interface ExternalAnswer {
  qid: string;
  label: string;
  description?: string;
}

/**
 * How to walk from a relation's subject to its object in Wikidata (`subject PATH object`).
 * Paths follow the way Wikidata stores each fact: "born in" climbs the place hierarchy,
 * "ruled" reads head of state backwards, and so on. Relations missing here (World Cup
 * lineups, hand-written clues) are checked against the archive only.
 */
export const REL_PATH: Record<string, string> = {
  // geography
  in_continent: 'wdt:P30', capital: 'wdt:P36', city_in: 'wdt:P17', borders: 'wdt:P47', river_country: 'wdt:P17',
  on_river: 'wdt:P206', highest_peak: 'wdt:P610', mountain_in: 'wdt:P17', official_language: 'wdt:P37', member_state: 'wdt:P463',
  // people and places
  born_city: 'wdt:P19/wdt:P131*', born_country: 'wdt:P19/wdt:P17', died_city: 'wdt:P20/wdt:P131*', studied_at: 'wdt:P69',
  worked_at: 'wdt:P108', located_in: 'wdt:P131+', designed_by: '(wdt:P84|wdt:P287)',
  // history
  ruled: '(^wdt:P35|^wdt:P6)', capital_hist: 'wdt:P36', succeeded_by: '(wdt:P156|^wdt:P155)', participant: 'wdt:P1344',
  event_place: '(wdt:P276|wdt:P17|wdt:P131)',
  // organisations, products
  founded_by: 'wdt:P112', hq_city: 'wdt:P159', hq_country: '(wdt:P17|wdt:P159/wdt:P17)', owned_by: 'wdt:P127',
  product_of: '(wdt:P176|wdt:P178)',
  // science, ideas
  discovered_by: 'wdt:P61', invented_by: '(wdt:P61|wdt:P170)', formulated_by: 'wdt:P61', proved_by: 'wdt:P61',
  developed_by: '(wdt:P178|wdt:P170)', named_after: 'wdt:P138', orbits: 'wdt:P397',
  world_cup_host: '(wdt:P17|wdt:P276)', world_cup_winner: 'wdt:P1346', language_family: 'wdt:P279', script: 'wdt:P282',
  // arts
  author: 'wdt:P50', composer: 'wdt:P86', performed_by: '(wdt:P175|wdt:P86)', band_member: '(wdt:P463|^wdt:P527)', director: 'wdt:P57',
  starring: 'wdt:P161', adapted_from: 'wdt:P144', painted_by: 'wdt:P170', sculpted_by: 'wdt:P170', held_in: '(wdt:P276|wdt:P195)',
  movement: 'wdt:P135', student_of: 'wdt:P1066', based_on: 'wdt:P144', child_of: '(wdt:P22|wdt:P25)', roman_equiv: 'wdt:P460',
  native_to: '(wdt:P183|wdt:P495)',
  // imported facets
  citizen_of: 'wdt:P27', plays_for: 'wdt:P54', in_country: 'wdt:P17', origin_country: 'wdt:P495', has_genre: 'wdt:P136',
  game_developer: 'wdt:P178', manufacturer: 'wdt:P176', home_ground: 'wdt:P115', sport_of: 'wdt:P641', appears_in: 'wdt:P1441',
};

/** The Wikidata id of an archive entity, however it got one. */
export function qidOf(e: Entity): string | undefined {
  return e.qid ?? /^(?:wd|kg\d*)_(Q\d+)$/.exec(e.id)?.[1];
}

const ENDPOINT = 'https://query.wikidata.org/sparql';
const API = 'https://www.wikidata.org/w/api.php';

const hubByNoun = new WeakMap<Graph, Map<string, Entity>>();
function hubForNoun(g: Graph, noun: string): Entity | undefined {
  let m = hubByNoun.get(g);
  if (!m) {
    m = new Map();
    for (const e of g.entities.values()) if (e.type === 'hub' && e.noun) m.set(e.noun, e);
    hubByNoun.set(g, m);
  }
  return m.get(noun);
}

function hubConditions(hub: Entity | undefined): string[] {
  return (hub?.wd ?? []).map((c, i) => {
    // "Instance of" always follows subclasses: an action RPG is a video game.
    const path = c.p === 'P279' && c.closure ? 'wdt:P279+' : c.closure || c.p === 'P31' ? `wdt:${c.p}/wdt:P279*` : `wdt:${c.p}`;
    if (c.v.length === 1) return `?x ${path} wd:${c.v[0]}`;
    return `?x ${path} ?c${i} . VALUES ?c${i} { ${c.v.map((v) => `wd:${v}`).join(' ')} }`;
  });
}

/** The noun a question group is built around ("physicist", "car manufacturer"). */
function groupNoun(group: string): string {
  return PERSON_NOUNS[group] ?? COMPANY_NOUNS[group] ?? TYPE_NOUNS[group as EType] ?? group;
}

/** The kind of thing every answer must be, when the answer types map to Wikidata classes. */
function typeCondition(types: EType[]): string | null {
  const classes = types.map((t) => CLASSES[t]);
  if (!classes.length || classes.some((c) => !c)) return null;
  const all = [...new Set(classes.flat() as string[])];
  return `?x wdt:P31/wdt:P279* ?kind . VALUES ?kind { ${all.map((c) => `wd:${c}`).join(' ')} }`;
}

/** The SPARQL group pattern (over ?x) that a correct answer to `q` must satisfy, or null if unknown. */
export function checkPattern(g: Graph, q: Question): string | null {
  const subject = g.entities.get(q.subject);
  if (!subject) return null;
  if (q.rel === 'member_of' && q.dir === 'inv') {
    const conds = hubConditions(subject);
    return conds.length ? conds.join(' . ') : null;
  }
  const path = REL_PATH[q.rel];
  const qid = qidOf(subject);
  if (!path || !qid) return null;
  // The subject is the relation's subject for forward questions, and its object for inverse ones.
  const forward = q.dir === 'fwd' || q.dir === 'edge';
  const parts = [forward ? `wd:${qid} ${path} ?x` : `?x ${path} wd:${qid}`];
  if (q.group) {
    // "Name a physicist born in Paris" must also be a physicist: no category, no live check.
    const conds = hubConditions(hubForNoun(g, groupNoun(q.group)));
    if (!conds.length) return null;
    parts.push(...conds);
  } else {
    const kind = typeCondition(q.answerTypes);
    if (kind) parts.push(kind);
  }
  return parts.join(' . ');
}

/** Can this question be checked live at all? */
export function canVerify(g: Graph, q: Question): boolean {
  return checkPattern(g, q) !== null;
}

type Fetcher = typeof fetch;

export async function verifyOnline(
  g: Graph,
  q: Question,
  input: string,
  opts: { fetchFn?: Fetcher; timeoutMs?: number } = {},
): Promise<ExternalAnswer | null> {
  const pattern = checkPattern(g, q);
  const text = input.trim();
  if (!pattern || text.length < 2 || text.length > 80) return null;
  const f = opts.fetchFn ?? fetch;
  const signal = AbortSignal.timeout(opts.timeoutMs ?? 3500);
  try {
    const search = new URL(API);
    for (const [k, v] of Object.entries({
      action: 'wbsearchentities', search: text, language: 'en', uselang: 'en', type: 'item', limit: '10', format: 'json', origin: '*',
    })) search.searchParams.set(k, v);
    const hits = ((await (await f(search, { signal })).json()) as { search?: { id: string; label?: string; description?: string }[] }).search ?? [];
    if (!hits.length) return null;
    const sparql = new URL(ENDPOINT);
    sparql.searchParams.set('format', 'json');
    sparql.searchParams.set('query', `SELECT ?x WHERE { VALUES ?x { ${hits.map((h) => `wd:${h.id}`).join(' ')} } ${pattern} . } LIMIT 10`);
    const rows = ((await (await f(sparql, { signal, headers: { Accept: 'application/sparql-results+json' } })).json()) as {
      results?: { bindings: { x: { value: string } }[] };
    }).results?.bindings ?? [];
    const ok = new Set(rows.map((r) => r.x.value.replace(/^.*\//, '')));
    const hit = hits.find((h) => ok.has(h.id));
    return hit ? { qid: hit.id, label: hit.label ?? text, description: hit.description } : null;
  } catch {
    return null;
  }
}
