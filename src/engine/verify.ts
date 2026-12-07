import type { Graph } from '../graph/build';
import { rejectsBankItem } from '../graph/data/playtest-corrections';
import { classRule, forward, GROUP_RULES, isA, kindOf, typeOf } from '../graph/class-rules';
import { HUB_CLASSES, OCCUPATIONS, resolvedQid } from '../graph/data/qids';
import { COMPANY_NOUNS, PERSON_NOUNS } from '../graph/relations';
import type { Entity, EType } from '../graph/schema';
import { REL_PATHS, TYPE_CLASSES } from '../graph/wikidata-map';
import type { Question } from './questions';
import { coreWords, key, root, words } from './normalize';

/**
 * Live verification against Wikidata, used only when the bundled archive can
 * neither confirm nor refute an answer.
 *
 * 1. Resolve the submitted name using Wikidata labels and aliases. An exact
 *    Wikipedia title or redirect can identify an item the alias search missed.
 * 2. Check the clue's own category or relation using statements or SPARQL.
 *
 * Only the submitted guess and the IDs involved in its proof are sent. If a
 * proof cannot be obtained, return null
 * and the game treats the answer as unverified, exactly as if this layer
 * did not exist.
 */

export interface ExternalAnswer {
  qid: string;
  label: string;
  description?: string;
  /** Known related item IDs when a bundled record carries the facts. */
  linked?: string[];
  /** Wikipedias that cover it, when the query reported them. */
  links?: number;
}

/** Wikidata property behind each relation, stored as `subject property object`. */
export const WD_PROP: Record<string, string> = {
  citizen_of: 'P27', plays_for: 'P54', in_country: 'P17', origin_country: 'P495', has_genre: 'P136', game_developer: 'P178',
  manufacturer: 'P176', home_ground: 'P115', sport_of: 'P641', director: 'P57', starring: 'P161', author: 'P50',
  performed_by: 'P175', born_city: 'P19', hq_city: 'P159', appears_in: 'P1441', mountain_in: 'P17',
  river_country: 'P17', capital: 'P36', band_member: 'P463', studied_at: 'P69', worked_at: 'P108', founded_by: 'P112',
  painted_by: 'P170', composer: 'P86', borders: 'P47', official_language: 'P37', in_continent: 'P30', owned_by: 'P127',
  discovered_by: 'P61', native_to: 'P183|P9714', event_place: 'P276', designed_by: 'P84', city_in: 'P17',
};

export const LIVE_BUDGET_MS = 3000;
const ITEM = /^Q[1-9]\d*$/;
const QUERY_SERVICE = 'https://query.wikidata.org/sparql';
const QUERY_FALLBACK = 'https://qlever.dev/api/wikidata';
const PRIMARY_QUERY_MS = 650;
const API = 'https://www.wikidata.org/w/api.php';
const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php';
const ALLOW_NORMAL_RANK = new Set(['starring', 'director', 'appears_in', 'plays_for']);

type Checks = NonNullable<Entity['wd']>;
const INVERSE_TYPES: Record<string, string[]> = {
  city_in: ['Q515'], director: ['Q11424'], starring: ['Q11424', 'Q5398426'],
  appears_in: ['Q95074'], hq_city: ['Q4830453'],
  // "Name a historical event that took place in Australia": an occurrence (Q1190554), not the economy of Australia.
  event_place: ['Q1190554'],
};
/**
 * Things Wikidata files under a class that the question doesn't mean. Every
 * island country is an island there (the United Kingdom, Indonesia); Cuba or
 * Madagascar the island has an item of its own. A national team (Q1194951) is
 * an association football club (Q476028). An occurrence includes holidays and
 * leagues that recur (Q15275719, Q18608583 as such), holidays (Q1445650) and
 * "economy of Australia" (an aspect of a region, Q74817647).
 */
const NOT_A: Record<string, (i: number) => string> = {
  Q23442: () => `MINUS { ?x wdt:P31/wdt:P279* wd:Q6256 . ${forward} }`,
  Q476028: () => `MINUS { ?x wdt:P31/wdt:P279* wd:Q1194951 . ${forward} }`,
  Q1190554: (i) => `MINUS { ?x wdt:P31 ?recurring${i} . VALUES ?recurring${i} { wd:Q15275719 wd:Q18608583 } }
    MINUS { ?x wdt:P31/wdt:P279* ?aside${i} . ${forward} VALUES ?aside${i} { wd:Q1445650 wd:Q74817647 } }`,
};
/** "Name a studio album by ABBA": an album (Q482994) whose form (P7937) is a studio album, not a song or a compilation. */
const INVERSE_SCOPES: Record<string, Checks> = {
  performed_by: [{ p: 'P31', v: ['Q482994'] }, { p: 'P7937', v: ['Q208569'] }],
};

/** Classes an answer of one of these types belongs to, or undefined if any type has none to check. */
function answerClasses(types: readonly EType[]): string[] | undefined {
  const classes: string[] = [];
  for (const t of types) {
    const cs = t === 'person' ? ['Q5'] : TYPE_CLASSES[t];
    if (!cs) return undefined;
    classes.push(...cs);
  }
  return classes.length ? [...new Set(classes)] : undefined;
}

const hubByNoun = new WeakMap<Graph, Map<string, Entity>>();
/** The category behind a question group: a noun ("sports team") or a tag ("automaker", "philosopher"). */
function hubForNoun(g: Graph, group: string): Entity | undefined {
  let m = hubByNoun.get(g);
  if (!m) {
    m = new Map();
    // A live category wins over one that was folded into a bigger bank.
    for (const e of g.entities.values()) {
      if (e.type === 'hub' && e.noun && (!m.has(e.noun) || m.get(e.noun)!.tags.includes('merged'))) m.set(e.noun, e);
    }
    hubByNoun.set(g, m);
  }
  return m.get(nounOf(group));
}
const nounOf = (group: string) => PERSON_NOUNS[group] ?? COMPANY_NOUNS[group] ?? group;

function inverseScope(g: Graph, q: Question): Checks {
  if (q.group) return hubForNoun(g, q.group)?.wd ?? [];
  if (INVERSE_SCOPES[q.rel]) return INVERSE_SCOPES[q.rel];
  // "Name an Asian country": the answer must be a country, not anything else in Asia.
  const types = INVERSE_TYPES[q.rel] ?? answerClasses(q.answerTypes);
  return types ? [{ p: 'P31', v: types }] : [];
}

function conditions(checks: Checks): string[] {
  return checks.map((c, i) => {
    // "Instance of" always follows subclasses: an action RPG is a video game.
    let path = `wdt:${c.p}`;
    if (c.closure && (c.p === 'P279' || c.p === 'P171')) path += '+';
    else if (c.closure || c.p === 'P31') path += '/wdt:P279*';
    // Walk up from the candidate, not down the whole class: 0.5 s on WDQS instead of 40.
    // The group keeps the hint (which QLever doesn't know, and is stripped for it) attached.
    const hint = path === `wdt:${c.p}` ? '' : ` . ${forward}`;
    if (c.v.length === 1) {
      const not = c.p === 'P31' ? NOT_A[c.v[0]] : undefined;
      return `{ ?x ${path} wd:${c.v[0]}${hint} }${not ? ` ${not(i)}` : ''}`;
    }
    return `{ ?x ${path} ?c${i}${hint || " ."} VALUES ?c${i} { ${c.v.map((v) => `wd:${v}`).join(' ')} } }`;
  });
}

const qidOf = (e?: Entity) => e && (e.qid ?? /^wd_(Q\d+)$/.exec(e.id)?.[1] ?? resolvedQid(e.id));
const union = (parts: string[]) => `{ ${parts.join(' } UNION { ')} }`;

/** The answer must be one of these types ("Name a city in France" is not answered by a museum). */
function typePattern(types: readonly EType[]): string {
  if (types.length === 1 && types[0] === 'person') return '?x wdt:P31 wd:Q5 .';
  const classes: string[] = [];
  for (const t of types) {
    const cs = t === 'person' ? ['Q5'] : TYPE_CLASSES[t];
    if (!cs) return ''; // a type we can't check: leave the answer type open
    classes.push(...cs);
  }
  return union([...new Set(classes)].map(isA));
}

/** "Name an astronomer born in …", "Name a German car manufacturer": what the question's group requires. */
function groupPattern(g: Graph, group: string): string | undefined {
  const own = GROUP_RULES[group];
  if (own !== undefined) return own;
  const hub = hubForNoun(g, group);
  const conds = conditions(hub?.wd ?? []);
  if (conds.length) return conds.join(' . ') + ' .';
  const rule = classRule(nounOf(group));
  if (rule) return rule.pattern;
  const occupation = OCCUPATIONS[group];
  if (occupation) return `?x wdt:P106/wdt:P279* wd:${occupation} . ${forward}`;
  const classes = (hub && HUB_CLASSES[hub.id]) ?? HUB_CLASSES[`group:${group}`];
  if (classes?.length) return union(classes.map(kindOf));
  const types = TYPE_CLASSES[group as EType];
  return types ? union(types.map(isA)) : undefined;
}

/** A World Cup edition, men's or women's. */
const WORLD_CUP = '?x wdt:P3450 ?cup . VALUES ?cup { wd:Q19317 wd:Q19323 }';

/**
 * Broader checks for questions the direct statements can't settle: a bank's
 * class ("landmark building or monument", "bird"), the characters of a work or
 * its franchise, and any relation with a Wikidata property path, narrowed to
 * the answer's type and the question's group.
 */
/** The question says "a Greek or Roman deity": Greek deity (Q22989102) or Roman deity (Q11688446). */
const GRECO_ROMAN = `{ ${isA('Q22989102')} } UNION { ${isA('Q11688446')} }`;

function broadPattern(g: Graph, q: Question): string | null {
  const subject = g.entities.get(q.subject);
  if (!subject) return null;
  if (q.dir === 'inv' && q.rel === 'member_of') {
    const manual = classRule(subject.noun);
    if (manual) return manual.pattern;
    const classes = HUB_CLASSES[subject.id];
    // "Name a type of aircraft": kinds of aircraft, not one particular plane.
    const of = subject.noun?.startsWith('type of ') ? typeOf : kindOf;
    return classes?.length ? union(classes.map(of)) : null;
  }
  const sq = qidOf(subject);
  if (!sq || !ITEM.test(sq)) return null;
  if (q.dir === 'inv' && q.rel === 'appears_in') {
    // A character of the work, of the work it's based on or part of, or of its franchise
    // (Homer Simpson counts for The Simpsons Movie).
    return `{ ?x wdt:P1441 wd:${sq} } UNION { wd:${sq} wdt:P674 ?x } UNION
      { wd:${sq} wdt:P144|wdt:P179|wdt:P8345|wdt:P361 ?source . { ?x wdt:P1441 ?source } UNION { ?source wdt:P674 ?x } }`;
  }
  const path = REL_PATHS[q.rel];
  if (!path) return null;
  const link = q.dir === 'inv' ? `?x ${path} wd:${sq} .` : `wd:${sq} ${path} ?x .`;
  const group = q.group ? groupPattern(g, q.group) : '';
  if (group === undefined) return null;
  if (q.dir === 'inv' && (q.rel === 'world_cup_winner' || q.rel === 'world_cup_host')) return `${link} ${WORLD_CUP}`;
  if (q.dir === 'inv' && q.rel === 'god_of') return `${link} ${GRECO_ROMAN}`;
  return `${link} ${group} ${typePattern(q.answerTypes)}`;
}

/** The SPARQL group pattern (over ?x) that a correct answer to `q` must satisfy, or null if unknown. */
export function checkPattern(g: Graph, q: Question): string | null {
  if (q.closed || q.dir === 'edge' || q.dir === 'edgeInv') return null;
  if (q.dir === 'inv' && q.rel === 'appears_in') return broadPattern(g, q);
  return directPattern(g, q) ?? broadPattern(g, q);
}

/** A property, or several ("P183|P9714": endemic to, or in the taxon's range) as a path. */
const wdt = (p: string) => (p.includes('|') ? `(${p.split('|').map((x) => `wdt:${x}`).join('|')})` : `wdt:${p}`);

/** Checks from the archive's own Wikidata statements (`wd`) and WD_PROP; also provable from claims. */
function directPattern(g: Graph, q: Question): string | null {
  const subject = g.entities.get(q.rel === 'member_of' ? q.subject : q.subject);
  if (!subject) return null;
  if (q.rel === 'member_of' && q.dir === 'inv') {
    // Some banks' stored statements are too broad; their hand-written rule says so.
    const manual = classRule(subject.noun);
    if (manual?.override) return null;
    const conds = conditions(subject.wd ?? []);
    if (!conds.length) return null;
    // A hand-written rule widens a bank stored as instances only: kinds of cheese count as cheeses.
    const instancesOnly = subject.wd?.length === 1 && subject.wd[0].p === 'P31';
    return manual && instancesOnly ? `{ ${conds.join(' . ')} } UNION { ${manual.pattern} }` : conds.join(' . ');
  }
  const p = WD_PROP[q.rel];
  const sq = qidOf(subject);
  if (!p || !sq || !ITEM.test(sq)) return null;
  if (q.dir === 'fwd') return `wd:${sq} ${wdt(p)} ?x`;
  if (q.dir === 'inv' && q.rel === 'has_genre') {
    // A subgenre counts (grunge is rock), and a rock band's songs count as rock songs.
    const scope = q.group ? groupPattern(g, q.group) : conditions(inverseScope(g, q)).join(' . ');
    if (q.group && !scope) return null;
    const genre = `wdt:P136/wdt:P279* wd:${sq} . ${forward}`;
    return `{ ?x ${genre} } UNION { ?x wdt:P175/${genre} } ${scope ?? ''}`;
  }
  // A group with its own rule ("sports team" takes clubs too) uses it over the bank's stored statements.
  const own = q.group ? GROUP_RULES[q.group] : undefined;
  if (own) return `?x ${wdt(p)} wd:${sq} . ${own}`;
  const scope = conditions(inverseScope(g, q));
  if (q.group && !scope.length) return null;
  return [`?x ${wdt(p)} wd:${sq}`, ...scope].join(' . ');
}

/** Can this question be checked live at all? */
export function canVerify(g: Graph, q: Question): boolean {
  return import.meta.env?.VITE_LIVE_LOOKUP !== 'off' && (checkable(g, q) || listQids(g, q).size > 0);
}

/**
 * A closed list's answers by Wikidata ID. A closed list is complete, so the live
 * check only looks up other names for them ("China PR", "Republic of Turkey"):
 * it never accepts anything that isn't on the list.
 */
function listQids(g: Graph, q: Question): Map<string, string> {
  const out = new Map<string, string>();
  if (!q.closed) return out;
  for (const id of q.answers) {
    const qid = qidOf(g.entities.get(id));
    if (qid && ITEM.test(qid)) out.set(qid, id);
  }
  return out;
}

/** Does Wikidata hold everything that answers `q`, so a live check could confirm any of it? */
export function checkable(g: Graph, q: Question): boolean {
  return checkPattern(g, q) !== null;
}

type Fetcher = typeof fetch;

interface Candidate {
  id: string;
  label?: string;
  description?: string;
  match?: { text?: string };
  aliases?: string[];
}

/** The question's own words, as roots: an answer needn't repeat them. */
function askedWords(q: Question): Set<string> {
  return new Set(words(q.text.replace(/\*/g, '')).map(root));
}

/**
 * Wikipedia's full-text search, for a name typed differently from every title
 * and alias ("2006 men's FIFA world cup"). A page counts only if its title says
 * the same as the typed name once the question's own words and filler are set
 * aside; the class check that follows still has to pass.
 */
async function wikipediaSearch(f: Fetcher, init: RequestInit, text: string, asked: ReadonlySet<string>): Promise<Candidate[]> {
  const typed = coreWords(text, asked);
  if (!typed) return [];
  const url = new URL(WIKIPEDIA);
  url.search = new URLSearchParams({
    action: 'query', generator: 'search', gsrsearch: text, gsrlimit: '8', gsrnamespace: '0',
    prop: 'pageprops', ppprop: 'wikibase_item|disambiguation', format: 'json', formatversion: '2', origin: '*',
  }).toString();
  const response = await f(url, init);
  if (!response.ok) return [];
  const { query } = await response.json() as { query?: {
    pages?: { title: string; ns?: number; pageprops?: { wikibase_item?: string; disambiguation?: string } }[];
  } };
  return (query?.pages ?? [])
    .filter((p) => p.ns === 0 && p.pageprops?.disambiguation === undefined && ITEM.test(p.pageprops?.wikibase_item ?? ''))
    .filter((p) => coreWords(p.title, asked) === typed)
    .map((p) => ({ id: p.pageprops!.wikibase_item!, label: p.title }));
}

async function wikipediaTitle(f: Fetcher, init: RequestInit, text: string): Promise<Candidate | undefined> {
  const url = new URL(WIKIPEDIA);
  url.search = new URLSearchParams({
    action: 'query', prop: 'pageprops', ppprop: 'wikibase_item|disambiguation',
    titles: text, redirects: '1', format: 'json', formatversion: '2', origin: '*',
  }).toString();
  const response = await f(url, init);
  if (!response.ok) return undefined;
  const { query } = await response.json() as { query?: {
    redirects?: { from: string; to: string; tofragment?: string }[];
    pages?: { title: string; ns?: number; pageprops?: { wikibase_item?: string; disambiguation?: string } }[];
  } };
  const pages = query?.pages;
  if (pages?.length !== 1) return undefined;
  const [page] = pages;
  const id = page.pageprops?.wikibase_item;
  if (!id || !ITEM.test(id) || page.ns !== 0 || page.pageprops?.disambiguation !== undefined) return undefined;
  const exactTitle = key(page.title) === key(text);
  if (exactTitle) return { id, label: page.title };
  const redirects = query?.redirects ?? [];
  if (redirects.some((item) => item.tofragment)) return undefined;
  const redirect = redirects.find((item) => key(item.from) === key(text));
  return redirect ? { id, label: redirect.from } : undefined;
}

interface Statement {
  rank?: string;
  mainsnak?: { datavalue?: { value?: { id?: string } } };
}

type Claims = Record<string, Statement[]>;

async function fetchClaims(fetcher: Fetcher, init: RequestInit, id: string): Promise<Claims> {
  const url = new URL(API);
  url.search = new URLSearchParams({ action: 'wbgetentities', ids: id, props: 'claims', format: 'json', origin: '*' }).toString();
  const response = await fetcher(url, init);
  if (!response.ok) throw new Error('Wikidata statements unavailable');
  const body = await response.json() as { entities?: Record<string, { claims?: Claims }> };
  return body.entities?.[id]?.claims ?? {};
}

function claimValues(claims: Claims, property: string, includeNormal: boolean): string[] {
  const rows = claims[property] ?? [];
  const best = rows.some((row) => row.rank === 'preferred') ? 'preferred' : 'normal';
  return rows
    .filter((row) => row.rank === best || (includeNormal && row.rank === 'normal'))
    .map((row) => row.mainsnak?.datavalue?.value?.id ?? '');
}

async function byClaims(
  g: Graph, q: Question, f: Fetcher, init: RequestInit, candidates: string[],
): Promise<string> {
  const subject = g.entities.get(q.rel === 'member_of' ? q.subject : q.subject)!;
  const property = WD_PROP[q.rel];
  const includeNormal = ALLOW_NORMAL_RANK.has(q.rel);
  const sq = qidOf(subject);
  if (q.dir === 'fwd' && sq && property) {
    const claims = await fetchClaims(f, init, sq);
    const values = property.split('|').flatMap((p) => claimValues(claims, p, includeNormal));
    const matches = candidates.filter((id) => values.includes(id));
    if (matches.length === 1) return matches[0];
  }
  if (q.dir === 'inv' && candidates.length === 1) {
    const id = candidates[0];
    const relation = q.rel === 'member_of' ? [] : [{ p: property, v: [sq!] }];
    const scope = q.rel === 'member_of' ? subject.wd ?? [] : inverseScope(g, q);
    const claims = await fetchClaims(f, init, id);
    const matches = (checks: Checks, normal = false) =>
      checks.every(({ p, v }) => p.split('|').flatMap((one) => claimValues(claims, one, normal)).some((value) => v.includes(value)));
    if (matches(relation, includeNormal) && matches(scope)) return id;
  }
  throw new Error('No unique direct match');
}

/**
 * What a live check found: the answer, proof that the name isn't an answer
 * ("no-match": Wikidata was asked and said no), or no verdict at all because a
 * source timed out or failed ("unavailable": worth trying again).
 */
export type VerifyResult =
  | { status: 'match'; answer: ExternalAnswer }
  | { status: 'no-match' }
  | { status: 'unavailable' };
const NO_MATCH = { status: 'no-match' } as const;
const UNAVAILABLE = { status: 'unavailable' } as const;

/** verifyAnswer, keeping only a match. */
export async function verifyOnline(
  g: Graph,
  q: Question,
  input: string,
  opts: { fetchFn?: Fetcher; timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<ExternalAnswer | null> {
  const r = await verifyAnswer(g, q, input, opts);
  return r.status === 'match' ? r.answer : null;
}

/** Ask Wikidata (and Wikipedia, to find the item) whether `input` answers `q`. */
export async function verifyAnswer(
  g: Graph,
  q: Question,
  input: string,
  opts: { fetchFn?: Fetcher; timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<VerifyResult> {
  const pattern = checkPattern(g, q);
  const listed = listQids(g, q);
  const text = input.trim();
  if ((!pattern && !listed.size) || !canVerify(g, q) || text.length < 2 || text.length > 80) return NO_MATCH;
  // A source that failed or timed out: no verdict, rather than a wrong answer.
  let failed = false;
  let refuted = false;
  const f = opts.fetchFn ?? fetch;
  const deadline = AbortSignal.timeout(Math.max(1, Math.min(LIVE_BUDGET_MS, Math.ceil(opts.timeoutMs ?? LIVE_BUDGET_MS))));
  const signal = opts.signal ? AbortSignal.any([deadline, opts.signal]) : deadline;
  const init = { signal, credentials: 'omit', referrerPolicy: 'no-referrer' } as const;
  try {
    const search = new URL(API);
    for (const [k, v] of Object.entries({
      action: 'wbsearchentities', search: text, language: 'en', uselang: 'en', type: 'item', limit: '10', format: 'json', origin: '*',
    })) search.searchParams.set(k, v);
    const response = await f(search, init).catch(() => null);
    if (signal.aborted) return UNAVAILABLE;
    if (!response?.ok) failed = true;
    const result = response?.ok ? await response.json() as { search?: Candidate[] } : {};
    const typed = key(text);
    const asked = askedWords(q);
    const core = coreWords(text, asked);
    const names = (h: Candidate) => [h.label, h.match?.text, ...(h.aliases ?? [])].filter((name): name is string => !!name);
    const exact = (result.search ?? []).filter((h) => ITEM.test(h.id) && names(h).some((name) => key(name) === typed));
    // Failing an exact name, the same name with the question's words added or left out.
    const reworded = (result.search ?? []).filter((h) => ITEM.test(h.id) && !!core && names(h).some((name) => coreWords(name, asked) === core));
    const hits = new Map((exact.length ? exact : reworded).map((h) => [h.id, h]));
    if (!hits.size && !signal.aborted && !text.includes('|')) {
      const page = await wikipediaTitle(f, init, text).catch(() => {
        failed = true;
        return undefined;
      });
      if (page) hits.set(page.id, page);
    }
    if (!hits.size && !signal.aborted && !text.includes('|')) {
      const pages = await wikipediaSearch(f, init, text, asked).catch(() => {
        failed = true;
        return [];
      });
      for (const page of pages) hits.set(page.id, page);
    }
    if (signal.aborted) return UNAVAILABLE;
    if (q.rel === 'member_of' && q.dir === 'inv') {
      for (const id of hits.keys()) if (rejectsBankItem(q.subject, id)) hits.delete(id);
    }
    if (!hits.size) return failed ? UNAVAILABLE : NO_MATCH;
    if (!pattern) {
      // A closed list: another name for one of its answers, or nothing.
      const qid = [...hits.keys()].find((id) => listed.has(id));
      if (!qid) return NO_MATCH;
      const hit = hits.get(qid)!;
      return { status: 'match', answer: { qid, label: hit.label ?? text, description: hit.description } };
    }
    const query = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX wikibase: <http://wikiba.se/ontology#>
SELECT DISTINCT ?x ?links WHERE { VALUES ?x { ${[...hits.keys()].map((id) => `wd:${id}`).join(' ')} } ${pattern}
  OPTIONAL { ?x wikibase:sitelinks ?links } }`;
    const proofController = new AbortController();
    const proofInit = { ...init, signal: AbortSignal.any([signal, proofController.signal]) };
    const bindings = async (endpoint: string, signal: AbortSignal) => {
      const sparql = new URL(endpoint);
      // Query hints speed up class paths on WDQS; QLever doesn't know them.
      sparql.searchParams.set('query', endpoint === QUERY_SERVICE ? query : query.replace(/hint:Prior hint:\w+ "[^"]*" \./g, ''));
      const checked = await f(sparql, { ...proofInit, signal, headers: { Accept: 'application/sparql-results+json' } });
      if (!checked.ok) throw new Error('Wikidata query unavailable');
      const result = await checked.json() as { results?: { bindings: { x: { value: string }; links?: { value: string } }[] } };
      if (!Array.isArray(result.results?.bindings)) throw new Error('Invalid query response');
      return result.results.bindings;
    };
    const linksOf = new Map<string, number>();
    const byQuery = async () => {
      // WDQS keeps running; if it is slow, QLever starts as well and the first answer wins.
      // (QLever lacks some property-path forms, so it must not cut WDQS short.)
      const primary = bindings(QUERY_SERVICE, proofInit.signal);
      const slow = new Promise<'slow'>((resolve) => setTimeout(() => resolve('slow'), PRIMARY_QUERY_MS));
      const backup = Promise.race([primary.then(() => 'done' as const, () => 'failed' as const), slow])
        .then((state) => (state === 'done' ? primary : bindings(QUERY_FALLBACK, proofInit.signal)));
      const rows = await Promise.any([primary, backup]);
      // Every item that passes is a correct answer ("solitaire" the game and the genre are
      // both card games). Credit the one the archive knows, else the best-known.
      const known = g.wikidataIds;
      const ok = rows
        .map((r) => ({ id: r.x.value.replace(/^.*\//, ''), links: Number(r.links?.value ?? 0) }))
        .filter((r) => hits.has(r.id))
        .sort((a, b) => Number(known.has(b.id)) - Number(known.has(a.id)) || b.links - a.links);
      if (!ok.length) {
        // The full check ran and none of the names passes: a real "no".
        refuted = true;
        throw new Error('No match');
      }
      const reported = rows.find((r) => r.x.value.endsWith(`/${ok[0].id}`))?.links;
      if (reported) linksOf.set(ok[0].id, Number(reported.value));
      return ok[0].id;
    };
    // Direct statements can prove forward clues and unambiguous inverse names
    // when the query service is slow. Class hierarchies still get the full query.
    const paths = [byQuery()];
    const direct = q.dir !== 'inv' || q.rel !== 'appears_in' ? directPattern(g, q) : null;
    if (direct && (q.dir === 'fwd' || (q.dir === 'inv' && hits.size === 1))) {
      paths.push(byClaims(g, q, f, proofInit, [...hits.keys()]));
    }
    let qid: string;
    try {
      qid = await Promise.any(paths);
    } catch {
      return refuted ? NO_MATCH : UNAVAILABLE;
    } finally {
      proofController.abort();
    }
    if (signal.aborted) return UNAVAILABLE;
    const hit = hits.get(qid)!;
    return {
      status: 'match',
      answer: { qid, label: hit.label ?? text, description: hit.description, ...(linksOf.has(qid) && { links: linksOf.get(qid) }) },
    };
  } catch {
    return refuted ? NO_MATCH : UNAVAILABLE;
  }
}
