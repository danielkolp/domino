import type { Graph } from '../graph/build';
import type { Entity } from '../graph/schema';
import type { Question } from './questions';
import { key } from './normalize';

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

/** Wikidata property behind each relation, stored as `subject property object`. */
export const WD_PROP: Record<string, string> = {
  citizen_of: 'P27', plays_for: 'P54', in_country: 'P17', origin_country: 'P495', has_genre: 'P136', game_developer: 'P178',
  manufacturer: 'P176', home_ground: 'P115', sport_of: 'P641', director: 'P57', starring: 'P161', author: 'P50',
  performed_by: 'P175', born_city: 'P19', hq_city: 'P159', appears_in: 'P1441', mountain_in: 'P17',
  river_country: 'P17', capital: 'P36', band_member: 'P463', studied_at: 'P69', worked_at: 'P108', founded_by: 'P112',
  painted_by: 'P170', composer: 'P86', borders: 'P47', official_language: 'P37', in_continent: 'P30', owned_by: 'P127',
  discovered_by: 'P61', native_to: 'P183', event_place: 'P276', designed_by: 'P84', city_in: 'P17',
};

export const LIVE_BUDGET_MS = 2000;
const ITEM = /^Q[1-9]\d*$/;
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

/** The SPARQL group pattern (over ?x) that a correct answer to `q` must satisfy, or null if unknown. */
export function checkPattern(g: Graph, q: Question): string | null {
  const subject = g.entities.get(q.subject);
  if (!subject || q.closed) return null;
  if (q.dir === 'edge' || q.dir === 'edgeInv') return null;
  if (q.rel === 'member_of' && q.dir === 'inv') {
    const conds = hubConditions(subject);
    return conds.length ? conds.join(' . ') : null;
  }
  const p = WD_PROP[q.rel];
  if (!p || !subject.qid || !ITEM.test(subject.qid)) return null;
  if (q.dir === 'fwd') return `wd:${subject.qid} wdt:${p} ?x`;
  const scope = q.group ? hubConditions(hubForNoun(g, q.group)) : [];
  if (q.group && !scope.length) return null;
  return [`?x wdt:${p} wd:${subject.qid}`, ...scope].join(' . ');
}

/** Can this question be checked live at all? */
export function canVerify(g: Graph, q: Question): boolean {
  return import.meta.env?.VITE_LIVE_LOOKUP !== 'off' && checkPattern(g, q) !== null;
}

type Fetcher = typeof fetch;

type Checks = NonNullable<Entity['wd']>;

function directChecks(g: Graph, q: Question): Checks {
  const subject = g.entities.get(q.subject);
  if (!subject || q.dir !== 'inv') return [];
  if (q.rel === 'member_of') return subject.wd ?? [];
  const property = WD_PROP[q.rel];
  const scope = q.group ? hubForNoun(g, q.group)?.wd ?? [] : [];
  return property && subject.qid ? [{ p: property, v: [subject.qid] }, ...scope] : [];
}

interface Statement {
  rank?: string;
  mainsnak?: { datavalue?: { value?: { id?: string } } };
}

async function hasDirectProof(fetcher: Fetcher, init: RequestInit, id: string, checks: Checks): Promise<boolean> {
  const url = new URL(API);
  url.search = new URLSearchParams({ action: 'wbgetentities', ids: id, props: 'claims', format: 'json', origin: '*' }).toString();
  const response = await fetcher(url, init);
  if (!response.ok) return false;
  const body = await response.json() as { entities?: Record<string, { claims?: Record<string, Statement[]> }> };
  const claims = body.entities?.[id]?.claims;
  if (!claims) return false;
  return checks.every(({ p, v }) => {
    const rows = claims[p] ?? [];
    const rank = rows.some((row) => row.rank === 'preferred') ? 'preferred' : 'normal';
    return rows.some((row) => row.rank === rank && v.includes(row.mainsnak?.datavalue?.value?.id ?? ''));
  });
}

export async function verifyOnline(
  g: Graph,
  q: Question,
  input: string,
  opts: { fetchFn?: Fetcher; timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<ExternalAnswer | null> {
  const pattern = checkPattern(g, q);
  const text = input.trim();
  if (!pattern || !canVerify(g, q) || text.length < 2 || text.length > 80) return null;
  const f = opts.fetchFn ?? fetch;
  const deadline = AbortSignal.timeout(Math.max(1, Math.min(LIVE_BUDGET_MS, Math.ceil(opts.timeoutMs ?? LIVE_BUDGET_MS))));
  const signal = opts.signal ? AbortSignal.any([deadline, opts.signal]) : deadline;
  const init = { signal, credentials: 'omit', referrerPolicy: 'no-referrer' } as const;
  try {
    const search = new URL(API);
    for (const [k, v] of Object.entries({
      action: 'wbsearchentities', search: text, language: 'en', uselang: 'en', type: 'item', limit: '10', format: 'json', origin: '*',
    })) search.searchParams.set(k, v);
    const response = await f(search, init);
    if (!response.ok || signal.aborted) return null;
    const result = await response.json() as {
      search?: { id: string; label?: string; description?: string; match?: { text?: string }; aliases?: string[] }[];
    };
    const typed = key(text);
    const hits = new Map((result.search ?? [])
      .filter((h) => ITEM.test(h.id) && [h.label, h.match?.text, ...(h.aliases ?? [])].some((name) => name && key(name) === typed))
      .map((h) => [h.id, h]));
    if (!hits.size || signal.aborted) return null;
    const sparql = new URL(ENDPOINT);
    sparql.searchParams.set('format', 'json');
    sparql.searchParams.set('query', `SELECT DISTINCT ?x WHERE { VALUES ?x { ${[...hits.keys()].map((id) => `wd:${id}`).join(' ')} } ${pattern} . }`);
    const proofController = new AbortController();
    const proofInit = { ...init, signal: AbortSignal.any([signal, proofController.signal]) };
    const byQuery = async () => {
      const checked = await f(sparql, { ...proofInit, headers: { Accept: 'application/sparql-results+json' } });
      if (!checked.ok) throw new Error('Wikidata query unavailable');
      const rows = (await checked.json() as {
        results?: { bindings: { x: { value: string } }[] };
      }).results?.bindings ?? [];
      const ok = new Set(rows.map((r) => r.x.value.replace(/^.*\//, '')).filter((id) => hits.has(id)));
      if (ok.size !== 1) throw new Error('No unique match');
      return [...ok][0];
    };
    const checks = directChecks(g, q);
    const [candidate] = hits.keys();
    // With one exact name match, direct Wikidata statements can answer faster
    // than the query service. Subclass cases still get the full query.
    const paths = [byQuery()];
    if (hits.size === 1 && checks.length) {
      paths.push(hasDirectProof(f, proofInit, candidate, checks).then((ok) => {
        if (!ok) throw new Error('No direct match');
        return candidate;
      }));
    }
    let qid: string;
    try {
      qid = await Promise.any(paths);
    } finally {
      proofController.abort();
    }
    if (signal.aborted) return null;
    const hit = hits.get(qid)!;
    return { qid, label: hit.label ?? text, description: hit.description };
  } catch {
    return null;
  }
}
