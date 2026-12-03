import type { Graph } from '../graph/build';
import { classRule, forward, isA, kindOf, type ClassRule } from '../graph/class-rules';
import { HUB_CLASSES, OCCUPATIONS } from '../graph/data/qids';
import { TYPE_CLASSES } from '../graph/wikidata-map';
import { REL_PATHS } from '../graph/wikidata-map';
import type { Entity, EType } from '../graph/schema';
import { key } from './normalize';
import type { Question } from './questions';

const API = 'https://www.wikidata.org/w/api.php';
const SPARQL = 'https://query.wikidata.org/sparql';
const ITEM = /^Q[1-9]\d*$/;
/** Clock-paused time a question may spend on lookups (a cold Wikidata query can take ~3 s). */
export const LIVE_BUDGET_MS = 4000;
export const LIVE_LOOKUP = import.meta.env?.VITE_LIVE_LOOKUP !== 'off';

type Rule = ClassRule;

const qidOf = (e?: Entity) => e?.wikidataId ?? /^(?:wd|cls)_(Q\d+)$/.exec(e?.id ?? '')?.[1];

/** The answer must be one of these types ("Name a city in France" is not answered by a museum). */
function typePattern(types: readonly EType[]): string {
  if (types.length === 1 && types[0] === 'person') return '?item wdt:P31 wd:Q5 .';
  const classes: string[] = [];
  for (const t of types) {
    if (t === 'person') classes.push('Q5');
    else {
      const cs = TYPE_CLASSES[t];
      if (!cs) return ''; // a type we can't check: leave the answer type open
      classes.push(...cs);
    }
  }
  return `{ ${[...new Set(classes)].map((c) => isA(c)).join(' } UNION { ')} }`;
}

/** "Name an astronomer born in …": the occupation or type behind the question's group. */
function groupPattern(group: string): string | undefined {
  const occupation = OCCUPATIONS[group];
  if (occupation) return `?item wdt:P106/wdt:P279* wd:${occupation} . ${forward}`;
  const classes = TYPE_CLASSES[group as EType];
  if (classes) return `{ ${classes.map((c) => isA(c)).join(' } UNION { ')} }`;
  return undefined;
}

/**
 * How to prove an answer on Wikidata, for any open question the archive can ask:
 * a bank's class, or the relation's property from the subject, narrowed to the
 * answer's type and the question's group. Closed questions are settled by the archive.
 */
function ruleFor(g: Graph, q: Question): Rule | undefined {
  if (q.closed || q.dir === 'edge' || q.dir === 'edgeInv') return undefined;
  const subject = g.entities.get(q.via ?? q.subject);
  if (!subject) return undefined;
  if (q.dir === 'inv' && q.rel === 'member_of') {
    const manual = classRule(subject.noun);
    if (manual) return manual;
    const classes = HUB_CLASSES[subject.id];
    if (!classes?.length) return undefined;
    const types = new Map<EType, number>();
    for (const id of q.answers) {
      const t = g.entities.get(id)?.type;
      if (t) types.set(t, (types.get(t) ?? 0) + 1);
    }
    const type = [...types].sort((x, y) => y[1] - x[1])[0]?.[0] ?? 'concept';
    return { pattern: `{ ${classes.map((c) => kindOf(c)).join(' } UNION { ')} }`, type };
  }
  const sq = qidOf(subject);
  if (!sq || !ITEM.test(sq)) return undefined;
  const type = q.answerTypes[0] ?? 'concept';
  if (q.dir === 'inv' && q.rel === 'appears_in') {
    // A character of the work, of the work it's based on or part of, or of its franchise
    // (Homer Simpson counts for The Simpsons Movie).
    return {
      pattern: `{ ?item wdt:P1441 wd:${sq} } UNION { wd:${sq} wdt:P674 ?item } UNION
        { wd:${sq} wdt:P144|wdt:P179|wdt:P8345|wdt:P361 ?source . { ?item wdt:P1441 ?source } UNION { ?source wdt:P674 ?item } }`,
      type,
    };
  }
  const path = REL_PATHS[q.rel];
  if (!path) return undefined;
  const link = q.dir === 'inv' ? `?item ${path} wd:${sq} .` : `wd:${sq} ${path} ?item .`;
  const group = q.group ? groupPattern(q.group) : '';
  if (group === undefined) return undefined;
  return { pattern: `${link} ${group} ${typePattern(q.answerTypes)}`, type };
}

export function canVerifyLive(g: Graph, question: Question): boolean {
  return LIVE_LOOKUP && !!ruleFor(g, question);
}

async function json<T>(endpoint: string, params: Record<string, string>, signal: AbortSignal): Promise<T | null> {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params).toString();
  try {
    const response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' } });
    return response.ok ? await response.json() as T : null;
  } catch {
    return null;
  }
}

interface SearchHit {
  id: string;
  label: string;
  match?: { text?: string };
  aliases?: string[];
}

/** Accept a typed name once Wikidata proves that an item with that name answers the clue. */
export async function verifyLive(g: Graph, q: Question, input: string, cancel?: AbortSignal, budget = LIVE_BUDGET_MS): Promise<Entity | null> {
  const rule = ruleFor(g, q);
  const typed = input.trim();
  if (!LIVE_LOOKUP || !rule || !key(typed) || typed.length > 120 || budget < 1) return null;
  const deadline = AbortSignal.timeout(Math.min(LIVE_BUDGET_MS, Math.ceil(budget)));
  const signal = cancel ? AbortSignal.any([cancel, deadline]) : deadline;
  const result = await json<{ search?: SearchHit[] }>(API, {
    action: 'wbsearchentities', search: typed, language: 'en', uselang: 'en',
    type: 'item', limit: '10', format: 'json', origin: '*',
  }, signal);
  if (signal.aborted) return null;
  const normalized = key(typed);
  const hits = new Map((result?.search ?? [])
    .filter((hit) => ITEM.test(hit.id) && [hit.label, hit.match?.text, ...(hit.aliases ?? [])].some((n) => n && key(n) === normalized))
    .map((hit) => [hit.id, hit]));
  if (!hits.size) return null;
  const query = `SELECT DISTINCT ?item ?links WHERE {
    VALUES ?item { ${[...hits.keys()].map((id) => `wd:${id}`).join(' ')} }
    ${rule.pattern}
    OPTIONAL { ?item wikibase:sitelinks ?links }
  }`;
  const proof = await json<{ results?: { bindings?: { item: { value: string }; links?: { value: string } }[] } }>(SPARQL, { format: 'json', query }, signal);
  if (signal.aborted) return null;
  // Every item that passes is a correct answer ("solitaire" the game and the genre both
  // are card games). Credit the one the archive knows, else the best-known.
  const matching = (proof?.results?.bindings ?? [])
    .map((r) => ({ id: r.item.value.split('/').at(-1)!, links: Number(r.links?.value ?? 0) }))
    .filter((m) => hits.has(m.id))
    .sort((x, y) => Number(g.wikidataIds.has(y.id)) - Number(g.wikidataIds.has(x.id)) || y.links - x.links);
  if (!matching.length) return null;
  const qid = matching[0].id;
  const known = g.entities.get(g.wikidataIds.get(qid) ?? '');
  if (known) return known;
  const hit = hits.get(qid)!;
  return {
    id: `wd_${qid}`, wikidataId: qid, name: hit.label, type: rule.type,
    domain: q.domain ?? g.entities.get(q.via ?? q.subject)?.domain ?? 'games',
    fame: 1, aliases: [], tags: [],
  };
}
