/**
 * Build-time Wikidata import (CC0 public data).
 *
 *   npm run data:wikidata
 *
 * Pulls well-structured facts from the Wikidata SPARQL endpoint and writes a
 * committed snapshot to src/graph/data/wikidata.snapshot.json. The game never
 * calls Wikidata at runtime: the snapshot is merged into the curated graph by
 * src/graph/data/wikidata.ts, where curated facts always take precedence.
 *
 * Imported:
 *  - all chemical elements: symbol (as alias), discoverers, eponyms
 *  - notable moons of the eight planets: parent, discoverers, eponyms
 *  - notable people (Nobel laureates in the sciences and literature, plus
 *    leading composers, painters, philosophers, mathematicians, writers):
 *    birthplace, birthplace country, occupations, prizes
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'DOMINO-graph-builder/0.1 (offline trivia dataset build)';

interface Binding {
  [k: string]: { value: string } | undefined;
}

async function sparql(query: string, attempt = 0): Promise<Binding[]> {
  const res = await fetch(ENDPOINT + '?query=' + encodeURIComponent(query), {
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA },
  });
  if (res.status === 429 || res.status >= 500) {
    if (attempt > 4) throw new Error(`SPARQL ${res.status}`);
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    return sparql(query, attempt + 1);
  }
  if (!res.ok) throw new Error(`SPARQL ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = (await res.json()) as { results: { bindings: Binding[] } };
  return json.results.bindings;
}

const qid = (uri?: string) => (uri ? uri.replace('http://www.wikidata.org/entity/', '') : '');
const v = (b: Binding, k: string) => b[k]?.value ?? '';
const split = (s: string) => (s ? s.split('|').filter(Boolean) : []);

export interface SnapEntity {
  qid: string;
  name: string;
  type: string;
  domain: string;
  links: number;
  aliases: string[];
  tags: string[];
  countries?: string[]; // for places: P17 country qids
}
export interface SnapEdge {
  s: string;
  rel: string;
  o: string;
}

const entities = new Map<string, SnapEntity>();
const bestBirth = new Map<string, { qid: string; links: number }>();
const edges: SnapEdge[] = [];
const edgeKeys = new Set<string>();
const addEdge = (s: string, rel: string, o: string) => {
  const k = `${s}|${rel}|${o}`;
  if (!s || !o || s === o || edgeKeys.has(k)) return;
  edgeKeys.add(k);
  edges.push({ s, rel, o });
};

const OCCUPATIONS: Record<string, string> = {
  Q169470: 'physicist',
  Q593644: 'chemist',
  Q170790: 'mathematician',
  Q11063: 'astronomer',
  Q864503: 'biologist',
  Q36834: 'composer',
  Q1028181: 'painter',
  Q1281618: 'sculptor',
  Q42973: 'architect',
  Q36180: 'writer',
  Q6625963: 'writer',
  Q49757: 'poet',
  Q214917: 'playwright',
  Q4964182: 'philosopher',
  Q2526255: 'director',
  Q205375: 'inventor',
  Q81096: 'engineer',
  Q11900058: 'explorer',
  Q188094: 'economist',
  Q212980: 'psychologist',
  Q82594: 'programmer',
};
const PRIZES: Record<string, string> = {
  Q38104: 'nobel_physics',
  Q44585: 'nobel_chemistry',
  Q37922: 'nobel_literature',
  Q80061: 'nobel_medicine',
};

const DOMAIN_BY_TAG: Record<string, string> = {
  physicist: 'science',
  chemist: 'science',
  biologist: 'science',
  astronomer: 'space',
  mathematician: 'math',
  composer: 'music',
  painter: 'art',
  sculptor: 'art',
  architect: 'art',
  writer: 'literature',
  poet: 'literature',
  playwright: 'literature',
  philosopher: 'philosophy',
  director: 'film',
  inventor: 'technology',
  engineer: 'technology',
  programmer: 'technology',
  economist: 'philosophy',
  psychologist: 'science',
  explorer: 'history',
};

/* ---------------------------------------------------------------- */

async function elements() {
  const rows = await sparql(`
    SELECT ?el ?elLabel ?sym ?links
      (GROUP_CONCAT(DISTINCT ?disc; separator="|") AS ?discs)
      (GROUP_CONCAT(DISTINCT ?named; separator="|") AS ?nameds)
    WHERE {
      ?el wdt:P31 wd:Q11344; wdt:P246 ?sym; wdt:P1086 ?num; wikibase:sitelinks ?links.
      FILTER(?num <= 118)
      OPTIONAL { ?el wdt:P61 ?disc }
      OPTIONAL { ?el wdt:P138 ?named }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } GROUP BY ?el ?elLabel ?sym ?links`);
  for (const r of rows) {
    const id = qid(v(r, 'el'));
    entities.set(id, {
      qid: id,
      name: v(r, 'elLabel'),
      type: 'element',
      domain: 'science',
      links: +v(r, 'links'),
      aliases: [v(r, 'sym')].filter((s) => s.length > 1), // single letters are too collision-prone
      tags: [],
    });
    addEdge(id, 'member_of', 'periodic_table');
    for (const d of split(v(r, 'discs'))) addEdge(id, 'discovered_by', qid(d));
    for (const n of split(v(r, 'nameds'))) addEdge(id, 'named_after', qid(n));
  }
  console.log(`elements: ${rows.length}`);
}

async function moons() {
  const rows = await sparql(`
    SELECT ?m ?mLabel ?p ?links
      (GROUP_CONCAT(DISTINCT ?disc; separator="|") AS ?discs)
      (GROUP_CONCAT(DISTINCT ?named; separator="|") AS ?nameds)
    WHERE {
      VALUES ?p { wd:Q2 wd:Q111 wd:Q319 wd:Q193 wd:Q324 wd:Q332 }
      ?m wdt:P397 ?p; wdt:P31/wdt:P279* wd:Q2537; wikibase:sitelinks ?links.
      FILTER(?links >= 70)
      OPTIONAL { ?m wdt:P61 ?disc }
      OPTIONAL { ?m wdt:P138 ?named }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } GROUP BY ?m ?mLabel ?p ?links`);
  for (const r of rows) {
    const id = qid(v(r, 'm'));
    entities.set(id, {
      qid: id,
      name: v(r, 'mLabel').replace(/ \(moon\)$/, ''),
      type: 'moon',
      domain: 'space',
      links: +v(r, 'links'),
      aliases: [],
      tags: [],
    });
    addEdge(id, 'orbits', qid(v(r, 'p')));
    for (const d of split(v(r, 'discs'))) addEdge(id, 'discovered_by', qid(d));
    for (const n of split(v(r, 'nameds'))) addEdge(id, 'named_after', qid(n));
  }
  console.log(`moons: ${rows.length}`);
}

const seedTags = new Map<string, Set<string>>();
const tagSeed = (id: string, t: string) => (seedTags.get(id) ?? seedTags.set(id, new Set()).get(id)!).add(t);
const PRIZE_TAG: Record<string, string> = { Q38104: 'physicist', Q44585: 'chemist', Q37922: 'writer', Q80061: 'biologist' };
const prizeTagged = new Map<string, Set<string>>();
const DESC_RE: Record<string, RegExp> = {
  physicist: /physicist/,
  chemist: /chemist/,
  mathematician: /mathematician/,
  astronomer: /astronomer|astrophysicist/,
  biologist: /biologist|physiologist|geneticist|bacteriologist|zoologist|botanist|naturalist|microbiologist|immunologist/,
  composer: /composer/,
  painter: /painter/,
  sculptor: /sculptor/,
  architect: /architect/,
  writer: /writer|novelist|author|essayist/,
  poet: /poet/,
  playwright: /playwright|dramatist/,
  philosopher: /philosopher/,
  director: /film director|filmmaker|director/,
  inventor: /inventor/,
  engineer: /engineer/,
  explorer: /explorer|navigator/,
  economist: /economist/,
  psychologist: /psychologist|psychoanalyst|psychiatrist/,
  programmer: /computer scientist|programmer/,
};

async function peopleSeeds(): Promise<Set<string>> {
  const seeds = new Set<string>();
  const prizeRows = await sparql(`
    SELECT DISTINCT ?p ?prize WHERE {
      VALUES ?prize { ${Object.keys(PRIZES).map((q) => 'wd:' + q).join(' ')} }
      ?p wdt:P166 ?prize; wikibase:sitelinks ?l. FILTER(?l >= 45)
    }`);
  for (const r of prizeRows) {
    const p = qid(v(r, 'p'));
    const t = PRIZE_TAG[qid(v(r, 'prize'))];
    seeds.add(p);
    tagSeed(p, t);
    (prizeTagged.get(p) ?? prizeTagged.set(p, new Set()).get(p)!).add(t);
  }
  console.log(`laureates: ${prizeRows.length}`);
  const occ: Array<[string, number]> = [
    ['Q36834', 90], // composer
    ['Q1028181', 100], // painter
    ['Q4964182', 110], // philosopher
    ['Q170790', 90], // mathematician
    ['Q36180', 170], // writer
    ['Q2526255', 110], // film director
    ['Q169470', 100], // physicist
  ];
  for (const [o, min] of occ) {
    const rows = await sparql(`
      SELECT DISTINCT ?p WHERE {
        ?p wdt:P106 wd:${o}; wdt:P31 wd:Q5; wikibase:sitelinks ?l. FILTER(?l >= ${min})
      }`);
    for (const r of rows) {
      seeds.add(qid(v(r, 'p')));
      tagSeed(qid(v(r, 'p')), OCCUPATIONS[o]);
    }
    console.log(`occupation ${o}: ${rows.length}`);
  }
  return seeds;
}

/** Details for any referenced entity: people get birthplaces, places get countries. */
async function details(ids: string[]) {
  for (let i = 0; i < ids.length; i += 150) {
    const batch = ids.slice(i, i + 150);
    const rows = await sparql(`
      SELECT ?x ?xLabel ?xDesc ?links ?human ?pol ?coord ?birth ?birthLabel ?blinks
        (GROUP_CONCAT(DISTINCT ?alias; separator="|") AS ?aliases)
        (GROUP_CONCAT(DISTINCT ?occ; separator="|") AS ?occs)
        (GROUP_CONCAT(DISTINCT ?prize; separator="|") AS ?prizes)
        (GROUP_CONCAT(DISTINCT ?ctry; separator="|") AS ?ctrys)
        (GROUP_CONCAT(DISTINCT ?bctry; separator="|") AS ?bctrys)
        (GROUP_CONCAT(DISTINCT ?inst; separator="|") AS ?insts)
      WHERE {
        VALUES ?x { ${batch.map((q) => 'wd:' + q).join(' ')} }
        ?x wikibase:sitelinks ?links.
        OPTIONAL { ?x wdt:P31 ?inst }
        BIND(EXISTS { ?x wdt:P31 wd:Q5 } AS ?human)
        BIND(EXISTS { ?x wdt:P106 wd:Q82955 } AS ?pol)
        OPTIONAL { ?x wdt:P625 ?coord }
        OPTIONAL { ?x schema:description ?xDesc FILTER(LANG(?xDesc) = "en") }
        OPTIONAL { ?x skos:altLabel ?alias FILTER(LANG(?alias) = "en") }
        OPTIONAL { ?x wdt:P106 ?occ }
        OPTIONAL { ?x wdt:P166 ?prize }
        OPTIONAL { ?x wdt:P17 ?ctry }
        OPTIONAL { ?x wdt:P19 ?birth. ?birth wikibase:sitelinks ?blinks. OPTIONAL { ?birth wdt:P17 ?bctry } }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      } GROUP BY ?x ?xLabel ?xDesc ?links ?human ?pol ?coord ?birth ?birthLabel ?blinks`);
    for (const r of rows) {
      const id = qid(v(r, 'x'));
      const human = v(r, 'human') === 'true';
      const name = v(r, 'xLabel');
      if (!name || /^Q\d+$/.test(name)) continue;
      const insts = split(v(r, 'insts')).map(qid);
      if (human) {
        if (v(r, 'pol') === 'true') continue; // politicians are out of scope
        const wdTags = split(v(r, 'occs')).map((o) => OCCUPATIONS[qid(o)]).filter(Boolean);
        // Wikidata lists every occupation a person ever had (a queen who painted is a
        // "painter"). Keep an occupation only when the one-line description names it,
        // which tracks what the person is actually known for. Prize-derived tags stay.
        const desc = v(r, 'xDesc').toLowerCase();
        const prizeTags = [...(prizeTagged.get(id) ?? [])];
        const tags = [
          ...new Set([
            ...prizeTags,
            ...[...(seedTags.get(id) ?? []), ...wdTags].filter((t) => DESC_RE[t]?.test(desc)),
          ]),
        ].slice(0, 3);
        const prizes = split(v(r, 'prizes'))
          .map((p) => PRIZES[qid(p)])
          .filter(Boolean);
        const prev = entities.get(id);
        entities.set(id, {
          qid: id,
          name,
          type: 'person',
          domain: prev?.type === 'person' ? prev.domain : DOMAIN_BY_TAG[tags[0]] ?? 'history',
          links: +v(r, 'links'),
          aliases: split(v(r, 'aliases')).filter((a) => a.length > 3 && a.length < 40).slice(0, 6),
          tags,
        });
        for (const p of prizes) addEdge(id, 'won', p);
        const birth = qid(v(r, 'birth'));
        const blinks = +v(r, 'blinks') || 0;
        const bc = split(v(r, 'bctrys')).map(qid);
        // Present-day birth country straight from the birthplace's P17 (adapter keeps it only if unambiguous).
        for (const c of bc) addEdge(id, 'born_country_wd', c);
        // Only city-scale birthplaces become answerable; districts and parishes would make
        // the obvious answer ("Prague" for Zizkov) look wrong.
        const prevBirth = bestBirth.get(id);
        if (birth && blinks >= 40 && v(r, 'birthLabel') && !/^Q\d+$/.test(v(r, 'birthLabel')) && (!prevBirth || prevBirth.links < blinks)) {
          bestBirth.set(id, { qid: birth, links: blinks });
          if (!entities.has(birth) || entities.get(birth)!.type === 'ref')
            entities.set(birth, {
              qid: birth,
              name: v(r, 'birthLabel'),
              type: 'city',
              domain: 'geography',
              links: blinks,
              aliases: [],
              tags: [],
              countries: bc,
            });
        }
      } else if (!entities.has(id) || entities.get(id)!.type === 'ref') {
        const deity = insts.some((q) => DEITY_CLASSES.has(q));
        const place = !!v(r, 'coord') && split(v(r, 'ctrys')).length > 0;
        entities.set(id, {
          qid: id,
          name: name.replace(/ \((mythology|deity|god|goddess)\)$/, ''),
          type: deity ? 'deity' : place ? 'city' : 'ref',
          domain: deity ? 'myth' : 'geography',
          links: +v(r, 'links'),
          aliases: split(v(r, 'aliases')).filter((a) => a.length > 3 && a.length < 40).slice(0, 4),
          tags: [],
          countries: split(v(r, 'ctrys')).map(qid),
        });
      }
    }
    console.log(`details ${Math.min(i + 150, ids.length)}/${ids.length}`);
  }
}

const DEITY_CLASSES = new Set([
  'Q178885', // deity
  'Q22989102', // Greek deity
  'Q4271324', // mythical character
  'Q205985', // Titan
  'Q3895768', // Greek mythological figure? (class varies)
  'Q15410431',
  'Q22988604', // mythological Greek character
  'Q24334685', // mythical entity
]);

async function main() {
  await elements();
  await moons();
  const seeds = await peopleSeeds();
  // Referenced entities: discoverers, eponyms, seeds.
  const toDetail = new Set<string>(seeds);
  for (const e of edges) if (!entities.has(e.o) && /^Q\d+$/.test(e.o)) toDetail.add(e.o);
  await details([...toDetail]);

  for (const [p, b] of bestBirth) addEdge(p, 'born_city', b.qid);
  // Drop edges to people that were filtered out (politicians) or never resolved.
  const live = edges.filter((e) => entities.has(e.s) && entities.get(e.s)!.type !== 'ref');
  edges.length = 0;
  edges.push(...live);

  // Labels for referenced items that are not imported entities themselves
  // (countries, planets, continents…). The adapter resolves these by name
  // against curated entities and drops anything it cannot match.
  const refIds = new Set<string>();
  for (const e of edges) if (/^Q\d+$/.test(e.o) && (!entities.has(e.o) || entities.get(e.o)!.type === 'ref')) refIds.add(e.o);
  for (const e of entities.values()) for (const c of e.countries ?? []) if (!entities.has(c)) refIds.add(c);
  const refs: Record<string, { name: string; aliases: string[] }> = {};
  const ids = [...refIds];
  for (let i = 0; i < ids.length; i += 200) {
    const rows = await sparql(`
      SELECT ?x ?xLabel (GROUP_CONCAT(DISTINCT ?alias; separator="|") AS ?aliases) WHERE {
        VALUES ?x { ${ids.slice(i, i + 200).map((q) => 'wd:' + q).join(' ')} }
        OPTIONAL { ?x skos:altLabel ?alias FILTER(LANG(?alias) = "en") }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      } GROUP BY ?x ?xLabel`);
    for (const r of rows) refs[qid(v(r, 'x'))] = { name: v(r, 'xLabel'), aliases: split(v(r, 'aliases')).slice(0, 8) };
  }
  console.log(`refs: ${ids.length}`);
  const usedQ = new Set<string>();
  for (const e of edges) {
    usedQ.add(e.s);
    usedQ.add(e.o);
  }
  const out = {
    generated: new Date().toISOString(),
    source: 'Wikidata (CC0), https://www.wikidata.org',
    entities: [...entities.values()].filter((e) => e.type !== 'ref' && usedQ.has(e.qid)),
    edges,
    refs,
  };
  const path = resolve('src/graph/data/wikidata.snapshot.json');
  writeFileSync(path, JSON.stringify(out));
  console.log(`wrote ${out.entities.length} entities, ${out.edges.length} edges → ${path}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
