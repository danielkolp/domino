import { key } from '../../engine/normalize';
import { LEXICON, REFS, WD, type LexCat, type WdRow } from '../../knowledge';
import { SPEC, type CatSpec, type FacetKind } from '../../knowledge/spec';
import { nearDomain } from '../../config/difficulty';
import classSupplement from '../../knowledge/class-supplement.json';
import olympicMedalists from '../../knowledge/olympic-medalists.json';
import relationshipSupplement from '../../knowledge/relationship-supplement.json';
import speciesSnapshot from '../../knowledge/species.json';
import genreParents from '../../knowledge/wd/genre-parents.json';
import manualQids from './qids.manual.json';
import { resolvedQid } from './qids';
import clueAnswers from '../../knowledge/clue-answers.json';
import { MAX_NEW_ANSWER_FAME, NEW_ANSWER_FAME, newAnswers } from '../../knowledge/approved';
import { REL, cap } from '../relations';
import type { DataModule, Domain, Edge, Entity, EType } from '../schema';
import { EVERYDAY, MEMBERS, SUBSETS } from './everyday';
import { archiveCorrections, rejectsBankItem } from './playtest-corrections';
import { vehicleTypes } from './vehicle-types';

/**
 * Merges the Wikidata + WordNet/ConceptNet knowledge snapshot into the graph.
 *
 *  - Every category becomes a hub ("Name a footballer.") whose members carry
 *    aliases, fame and Wikidata ids.
 *  - Facets become edges (nationality, club, developer, genre …); those edges
 *    are what link one question to the next.
 *  - Curated entities always win: a snapshot row that matches one is merged into
 *    it, and a snapshot fact never overrides a curated closed relation.
 */

const MAP_ONLY = new Set(['country_wd', 'capital_wd']);
const CLASS_SUPPLEMENT = classSupplement as unknown as Record<string, WdRow[]>;
const TAXON_BANKS: Record<string, string> = {
  lex_bird: 'Q5113', lex_mammal: 'Q7377', lex_insect: 'Q1390',
  amphibians: 'Q10908', marsupials: 'Q25336', great_apes: 'Q635162',
};

type SpeciesRow = [scientific: string, common: string, aliases: string[], group?: string];
/** Answers served clues were missing: scripts/knowledge/fetch-clue-answers.ts. */
interface ClueAnswers {
  clues: { id: string; rel: string; dir: string; subject: string; group?: string; answers: string[]; complete: boolean }[];
  entities: Record<string, [label: string, sitelinks: number, aliases: string[]]>;
}
const MANUAL_QIDS = manualQids as Record<string, string>;
const GENRE_PARENTS = genreParents as unknown as Record<string, number[]>;
const SPECIES = speciesSnapshot as unknown as Record<string, SpeciesRow[]>;

/** Banks whose members all answer "Name an animal". */
const ANIMAL_BANKS = new Set([
  'lex_bird', 'lex_mammal', 'lex_fish', 'lex_insect', 'lex_reptile',
  'amphibians', 'marsupials', 'monotremes', 'great_apes', 'big_cats', ...Object.keys(SPECIES),
]);
const BREED_HUBS = new Set(['kg_dog_breed', 'kg_cat_breed', 'kg_horse_breed']);
/** Everyday animal words, added to "Name an animal" when no bank already has them. Name first, then other spellings. */
const EVERYDAY_ANIMALS: string[][] = [
  ['crab'], ['lobster'], ['shrimp', 'prawn'], ['crayfish', 'crawfish', 'crawdad'], ['krill'], ['barnacle'],
  ['octopus'], ['squid'], ['cuttlefish'], ['nautilus'], ['snail'], ['slug'], ['clam'], ['oyster'], ['mussel'], ['scallop'],
  ['worm'], ['earthworm'], ['leech'], ['jellyfish'], ['starfish', 'sea star'], ['sea urchin'], ['sea cucumber'],
  ['sea anemone', 'anemone'], ['coral'], ['sponge', 'sea sponge'], ['spider'], ['tarantula'], ['scorpion'], ['tick'], ['mite'],
  ['centipede'], ['millipede'], ['butterfly'], ['moth'], ['dragonfly'], ['grasshopper'], ['cricket'], ['cockroach', 'roach'],
  ['termite'], ['flea'], ['louse', 'lice'], ['ladybird', 'ladybug'], ['wasp'], ['hornet'], ['mosquito'], ['caterpillar'],
  ['snake'], ['eagle'], ['hawk'], ['falcon'], ['vulture'], ['hamster'], ['gerbil'], ['guinea pig'], ['ferret'],
  ['seal'], ['sea lion'], ['walrus'], ['newt'], ['salamander'], ['frog'], ['toad'], ['tadpole'], ['turtle'], ['tortoise'],
  ['pony'], ['donkey'], ['mule'], ['bull'], ['ox', 'oxen'], ['calf'], ['puppy'], ['kitten'], ['lamb'], ['piglet'], ['foal'],
  ['dinosaur'], ['skunk'], ['lynx'], ['shrew'], ['vole'], ['dormouse'], ['chameleon'], ['cobra'], ['viper'], ['pufferfish', 'puffer fish', 'blowfish'], ['aphid'], ['silkworm'], ['glowworm'], ['tapeworm'], ['opossum', 'possum'], ['porcupine'], ['mongoose'], ['weasel'], ['stoat'], ['mink'], ['chipmunk'], ['shark'], ['whale'], ['lizard'], ['tuna'], ['goldfish'], ['eel'], ['seahorse', 'sea horse'], ['stingray', 'ray'], ['piranha'], ['catfish'],
];

function taxonCheck(bank: string): Entity['wd'] {
  const qid = TAXON_BANKS[bank];
  return qid ? [{ p: 'P171', v: [qid], closure: true }] : undefined;
}

const KIND_TYPE: Record<FacetKind, EType> = {
  country: 'country', team: 'team', company: 'company', genre: 'genre', sport: 'sport', person: 'person',
  venue: 'venue', place: 'place', ref: 'concept',
};

/** Hubs that sit next to each other in a chain. A pivot walks these, never an arbitrary neighbour. */
const ADJACENT: [string, string][] = [
  ['footballer', 'football_club'], ['football_club', 'sports_venue'], ['footballer', 'woman'], ['basketball_player', 'sports_team'],
  ['baseball_player', 'sports_team'], ['ice_hockey_player', 'sports_team'], ['american_football_player', 'sports_team'],
  ['tennis_player', 'sport'], ['golfer', 'sport'], ['racing_driver', 'car_maker'], ['boxer', 'sport'], ['cricketer', 'sports_team'],
  ['actor', 'film'], ['film', 'film_director'], ['film', 'tv_series'], ['actor', 'tv_series'], ['film', 'screenwriter'], ['actor', 'comedian'],
  ['singer', 'album'], ['singer', 'song'], ['band', 'album'], ['band', 'song'], ['band', 'music_genre'], ['singer', 'band'], ['rapper', 'singer'],
  ['guitarist', 'band'], ['composer', 'instrument'], ['instrument', 'music_genre'],
  ['video_game', 'video_game_series'], ['video_game', 'console'], ['video_game', 'company'], ['video_game', 'board_game'], ['board_game', 'card_game'],
  ['novel', 'writer'], ['writer', 'poet'], ['novel', 'fictional_character'], ['fictional_character', 'superhero'], ['fictional_character', 'film'],
  ['comic', 'superhero'], ['anime', 'fictional_character'], ['tv_series', 'fictional_character'],
  ['company', 'businessperson'], ['company', 'brand'], ['company', 'car_maker'], ['car_maker', 'car_model'], ['airline', 'aircraft'], ['airline', 'airport'],
  ['car_model', 'road_vehicle'], ['aircraft', 'spacecraft'], ['ship', 'watercraft'], ['aircraft', 'aircraft_lex'],
  ['politician', 'party'], ['politician', 'monarch'], ['monarch', 'military_leader'], ['military_leader', 'battle'], ['battle', 'war'], ['war', 'ideology'],
  ['scientist', 'physicist'], ['physicist', 'mathematician'], ['chemist', 'physicist'], ['biologist', 'chemist'], ['scientist', 'inventor'], ['inventor', 'company'],
  ['astronaut', 'spacecraft'], ['astronaut', 'star'], ['star', 'constellation'],
  ['painter', 'museum'], ['painter', 'photographer'], ['architect', 'skyscraper'], ['skyscraper', 'bridge'], ['castle', 'cathedral'], ['castle', 'heritage_site'],
  ['attraction', 'heritage_site'], ['attraction', 'national_park'], ['national_park', 'animal'], ['island', 'volcano'], ['lake', 'river'], ['river', 'mountain'], ['mountain', 'volcano'],
  ['desert', 'island'], ['sea', 'island'], ['airport', 'attraction'],
  ['dish', 'cheese'], ['dish', 'drink'], ['drink', 'cocktail'], ['dish', 'chef'], ['dessert', 'dish'], ['fruit', 'vegetable'], ['vegetable', 'dish'], ['bread', 'dish'],
  ['animal', 'dog_breed'], ['animal', 'plant'], ['dog_breed', 'cat_breed'], ['cat_breed', 'horse_breed'], ['plant', 'flower'], ['plant', 'tree'], ['animal', 'bird'], ['animal', 'fish'],
  ['sport', 'sports_competition'], ['sport', 'sports_venue'], ['sports_competition', 'sports_team'], ['athlete', 'sport'], ['swimmer', 'athlete'], ['cyclist', 'athlete'], ['wrestler', 'mma_fighter'], ['mma_fighter', 'boxer'],
  ['programming_language', 'website'], ['website', 'app'], ['app', 'company'], ['university', 'scientist'], ['university', 'economist'],
  ['religion', 'holiday'], ['holiday', 'dish'], ['currency', 'country_group'], ['disease', 'medication'], ['medication', 'chemist'], ['mineral', 'gemstone'], ['metal', 'mineral'],
  ['philosopher', 'ideology'], ['philosopher', 'religion'], ['economist', 'currency'], ['journalist', 'newspaper'], ['newspaper', 'politician'],
  ['award', 'actor'], ['award', 'film'], ['award', 'scientist'], ['chess_player', 'board_game'], ['explorer', 'island'], ['explorer', 'ship'],
];

const conventionalNames: Record<string, string[]> = {
  Q179687: ['Cross country'],
  Q697302: ['Chutes and Ladders', 'Snakes & Ladders'],
  Q612227: ['BC Place Stadium', 'B.C. Place Stadium'],
  Q23648408: ['GTA VI', 'GTA 6', 'Grand Theft Auto 6'],
  Q28967995: ['Haaland'],
  Q785760: ['Phillip Island'], // The well-known Victoria island, not its Norfolk Island namesake.
};

const sportProfessional = new Set([
  'footballer', 'basketball_player', 'baseball_player', 'ice_hockey_player', 'american_football_player',
  'rugby_player', 'cricketer', 'tennis_player', 'golfer', 'racing_driver', 'boxer', 'mma_fighter',
  'cyclist', 'swimmer', 'athlete', 'wrestler',
]);

function fameBands(n: number, i: number): number {
  const p = i / Math.max(1, n);
  return p < 0.06 ? 5 : p < 0.2 ? 4 : p < 0.45 ? 3 : p < 0.75 ? 2 : 1;
}
function refFame(sl: number): number {
  return sl >= 150 ? 5 : sl >= 80 ? 4 : sl >= 40 ? 3 : sl >= 15 ? 2 : 1;
}

/** Hand-written topic-pack hubs whose members now live in a much larger, data-driven category. */
const MERGED_HUBS: Record<string, string | null> = {
  // Their members are specific models, not types: the category question is replaced, the members are not carried over.
  transport_road_vehicles: null, transport_aircraft_and_flight: null,
  sports_sports_venues: 'kg_sports_venue', soccer_football_grounds: 'kg_sports_venue',
  sports_winter_sports: 'kg_sport', sports_court_and_field_sports: 'kg_sport', sports_individual_sports: 'kg_sport',
  games_video_games: 'kg_video_game', games_card_games: 'kg_card_game', games_classic_board_games: 'kg_board_game',
  food_dishes_around_the_world: 'kg_dish', food_bread_and_pastries: 'lex_bread',
  soccer_football_greats: 'kg_footballer', pop_blockbuster_films: 'kg_film', pop_animated_films: 'kg_film',
  pop_television_favorites: 'kg_tv_series', pop_pop_music_artists: 'kg_band',
  mammals: 'lex_mammal', birds: 'lex_bird', reptiles: 'lex_reptile', weather_storms_and_precipitation: 'lex_weather',
  architecture_landmark_buildings_and_monuments: 'kg_attraction',
};

function parseChecks(where: string): Entity['wd'] {
  // The compact format represents property tests only. Keep more complex
  // category conditions offline rather than verifying an easier question.
  if (/\b(?:UNION|OPTIONAL|MINUS|FILTER\s+NOT|BIND)\b/i.test(where)) return undefined;
  const out: NonNullable<Entity['wd']> = [];
  const values = /VALUES \?c \{([^}]*)\}\s*\?item wdt:(P\d+)(\/wdt:P279\*)? \?c/.exec(where);
  if (values) return [{ p: values[2], v: [...values[1].matchAll(/wd:(Q\d+)/g)].map((m) => m[1]), closure: !!values[3] }];
  for (const m of where.matchAll(/wdt:(P\d+)(\/wdt:P279\*|\+)?\s+wd:(Q\d+)/g)) out.push({ p: m[1], v: [m[3]], closure: !!m[2] });
  return out.length ? out : undefined;
}

const cleanLabel = (s: string) => s.replace(/\s*(\.{2,}|…)$/, '').trim() || s;
const slug = (s: string) => key(s).slice(0, 40) || 'x';
const SAME_KIND: [EType, EType][] = [['city', 'place'], ['building', 'venue']];
const WIKI_PAGE = /^(Wikipedia|Wikimedia|WP|Project|Template|Category|Portal|Help|Module|Draft|Commons):/i;

/**
 * Types no answer could be both of: a city is never a company, a person never a museum. A region may
 * still be an island or a heritage site (Jamaica, Venice), and a band may be filed as a person.
 */
const REGIONS = new Set<EType>(['city', 'country', 'state', 'continent']);
const NOT_PLACES = new Set<EType>(['company', 'org', 'software', 'film', 'show', 'game', 'song', 'album', 'novel', 'book', 'band', 'dish', 'vehicle', 'instrument', 'sport']);
const clashes = (a: EType, b: EType) =>
  !compatible(a, b) && ((REGIONS.has(a) && NOT_PLACES.has(b)) || (a === 'person') !== (b === 'person') && !(a === 'person' && b === 'band'));
/** Kinds of entry that may stand for one another: a museum filed as a building, an island as a country. */
const NEAR: EType[][] = [['building', 'venue', 'museum', 'sculpture', 'place'], ['country', 'state', 'city', 'place'], ['company', 'org'], ['person', 'band']];
const near = (a: EType, b: EType) => compatible(a, b) || NEAR.some((g) => g.includes(a) && g.includes(b));
const compatible = (a: EType, b: EType) => a === b || SAME_KIND.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

export function knowledgeModule(existing: DataModule[], withRelationships = true): DataModule {
  const ents = existing.flatMap((m) => m.entities);
  const oldEdges = existing.flatMap((m) => m.edges);

  const byKey = new Map<string, Entity[]>();
  const byQid = new Map<string, Entity>();
  /** Hand-made entries matched to Wikidata only by the resolver: they keep the type they were given. */
  const viaResolver = new Set<Entity>();
  const indexEntity = (e: Entity) => {
    for (const n of [e.name, ...e.aliases]) {
      const k = key(n);
      if (!k) continue;
      const arr = byKey.get(k) ?? byKey.set(k, []).get(k)!;
      if (!arr.includes(e)) arr.push(e);
    }
    // A hand-made entry's id may be known only to the resolver's snapshot (London is Q84).
    const own = e.qid ?? (/^wd_Q\d+$/.test(e.id) ? e.id.slice(3) : undefined);
    const q = own ?? resolvedQid(e.id);
    if (!own && q) viaResolver.add(e);
    if (q && !byQid.has(q)) byQid.set(q, e);
  };
  for (const e of ents) indexEntity(e);
  const has = new Set(oldEdges.map((e) => `${e.s}|${e.rel}`));
  const byId = (id: string) => ents.find((e) => e.id === id);

  const entities: Entity[] = [];
  const edges: Edge[] = [];
  const typeOf = new Map<string, EType>();
  for (const e of ents) typeOf.set(e.id, e.type);
  const edgeKeys = new Set<string>();
  const addEdge = (s: string | undefined, rel: string, o: string | undefined, topic?: Domain) => {
    if (!s || !o || s === o) return false;
    const def = REL[rel];
    const st = typeOf.get(s);
    const ot = typeOf.get(o);
    if (!def || !st || !ot || !def.subj.includes(st) || !def.obj.includes(ot)) return false;
    if (def.fwdClosed && has.has(`${s}|${rel}`)) return false; // curated wins
    const k = `${s}|${rel}|${o}`;
    if (edgeKeys.has(k)) return false;
    edgeKeys.add(k);
    edges.push({ s, rel, o, ...(topic && { topic }) });
    return true;
  };
  /** `wd_Q42`, or `kg_Q42` when an older module already used that id for a differently typed entity. */
  const freshId = (qid: string) => {
    let id = `wd_${qid}`;
    for (let i = 1; typeOf.has(id); i++) id = `kg${i}_${qid}`;
    return id;
  };
  const addEntity = (e: Entity) => {
    entities.push(e);
    typeOf.set(e.id, e.type);
    // Only the primary name is indexed: later rows match on names, and aliases would double the work.
    const k = key(e.name);
    if (k) (byKey.get(k) ?? byKey.set(k, []).get(k)!).push(e);
    if (e.qid) byQid.set(e.qid, e);
    return e;
  };

  /* ---------- country resolution ---------- */
  const countryIds = new Map<number, string | null>();
  const countryOf = (qid: number): string | undefined => {
    if (countryIds.has(qid)) return countryIds.get(qid) ?? undefined;
    const hit = byQid.get(`Q${qid}`);
    let id: string | undefined = hit && (hit.type === 'country' || hit.type === 'state') ? hit.id : undefined;
    // Countries are matched by the map-only country category.
    const mapped = idOf.get(qid);
    if (!id && mapped && typeOf.get(mapped) === 'country') id = mapped;
    if (!id) {
      const names = REFS[qid] ? [REFS[qid][0], ...REFS[qid][2]] : [];
      for (const n of names) {
        const c = (byKey.get(key(n)) ?? []).find((e) => e.type === 'country');
        if (c) { id = c.id; break; }
      }
    }
    countryIds.set(qid, id ?? null);
    return id;
  };

  /* ---------- pass 1: members of every category ---------- */
  const idOf = new Map<number, string>();
  const rowsBySpec = new Map<CatSpec, WdRow[]>();
  const memberships: [string, string][] = []; // [entityId, hubId]
  const hubs = new Map<string, Entity>();
  const hubFor = (spec: CatSpec) => `kg_${spec.id}`;

  for (const spec of SPEC) {
    const primary = WD[spec.id] ?? [];
    const primaryIds = new Set(primary.map(([id]) => id));
    const extra = (CLASS_SUPPLEMENT[spec.id] ?? []).filter(([id]) => !primaryIds.has(id));
    const rows = [...primary, ...extra];
    if (!rows.length) continue;
    rowsBySpec.set(spec, rows);
    if (MAP_ONLY.has(spec.id)) {
      for (const r of rows) {
        const qid = `Q${r[0]}`;
        const known = byQid.get(qid);
        const label = key(r[1]);
        const cands = [...new Set([r[1], ...r[3]].flatMap((n) => byKey.get(key(n)) ?? []))]
          .filter((e) => e.type === spec.etype && (!e.qid || e.qid === qid));
        const exact = cands.filter((e) => key(e.name) === label);
        const hit = known?.type === spec.etype ? known : exact.length === 1 ? exact[0] : cands.length === 1 ? cands[0] : undefined;
        if (!hit) continue;
        idOf.set(r[0], hit.id);
        // Only bind an identity to the local archive on an exact, unique label.
        if (exact.length === 1 && exact[0] === hit && !hit.qid) {
          hit.qid = qid;
          byQid.set(qid, hit);
        }
      }
      continue;
    }
    const hub: Entity = {
      id: hubFor(spec), name: cap(spec.plural), type: 'hub', domain: spec.domain, fame: 5, aliases: [], tags: [],
      noun: spec.noun, plural: spec.plural, wd: parseChecks(spec.where),
    };
    hubs.set(hub.id, hub);
    typeOf.set(hub.id, 'hub');
    const sorted = primary.slice().sort((x, y) => y[2] - x[2]);
    const rank = new Map(sorted.map((r, i) => [r[0], i]));
    for (const r of rows) {
      r[1] = cleanLabel(r[1]);
      // Names that reduce to nothing typeable (symbols, other scripts) cannot be answers.
      if (!key(r[1])) continue;
      if (spec.id === 'sport' && / at the \d{4} (?:summer|winter) olympics\b/i.test(r[1])) continue;
      // "Norway at the 2012 Summer Olympics" is a delegation, not a team anyone would name.
      if (spec.id === 'sports_team' && / at the (?:\d{4} )?(?:summer |winter )?(?:olympics|paralympics|olympic games)\b/i.test(r[1])) continue;
      const qid = `Q${r[0]}`;
      if (rejectsBankItem(hub.id, qid)) continue;
      const rankInPrimary = rank.get(r[0]);
      const fame = rankInPrimary === undefined ? refFame(r[2]) : fameBands(primary.length, rankInPrimary);
      let e = byQid.get(qid);
      // A hand-made "concept" becomes what the bank says it is (a stadium is a venue). One matched only by the
      // resolver keeps its type unless the new one still suits the curated connections it has (archive_fact).
      const keepsFacts = REL.archive_fact.subj.includes(spec.etype) && REL.archive_fact.obj.includes(spec.etype);
      if (e && e.type === 'concept' && spec.etype !== 'concept' && (!viaResolver.has(e) || keepsFacts)) {
        e.type = spec.etype;
        typeOf.set(e.id, e.type);
      }
      if (e && !near(e.type, spec.etype)) e = undefined;
      if (!e) {
        // People also match on a full-name alias ("Henri Becquerel" for "Antoine Henri Becquerel").
        const names = spec.etype === 'person' ? [r[1], ...r[3].filter((a) => /\S\s+\S/.test(a))] : [r[1]];
        const cands = names
          .flatMap((n) => byKey.get(key(n)) ?? [])
          // A hand-checked id rules out a namesake (Henry Ford II is not Henry Ford).
          .filter((c) => near(c.type, spec.etype) && [c.qid ?? MANUAL_QIDS[c.id] ?? resolvedQid(c.id)].every((q) => !q || q === qid))
          // One-word names ("Dante", "Pelé") are only the same person when the existing *name* is that word.
          .filter((c) => spec.etype !== 'person' || /\S\s+\S/.test(r[1]) || key(c.name) === key(r[1]))
          // Sócrates the footballer is not Socrates the philosopher.
          .filter((c) => spec.etype !== 'person' || nearDomain(c.domain, spec.domain));
        // A person or work sharing a name with a curated one is the same thing only when the
        // curated entity has no Wikidata id of its own to contradict it.
        const exact = [...new Set(cands.filter((c) => key(c.name) === key(r[1])))];
        const unique = [...new Set(cands)];
        // Of several namesakes, a far better-known one is meant (London, not London, Ontario).
        const famous = (cs: Entity[]) => {
          const s = [...cs].sort((a, b) => b.fame - a.fame);
          return s.length > 1 && s[0].fame - s[1].fame >= 2 && fame >= s[0].fame - 1 ? s[0] : undefined;
        };
        if (exact.length === 1) e = exact[0];
        else if (unique.length === 1) e = unique[0];
        else e = famous(exact) ?? (exact.length ? undefined : famous(unique));
      }
      if (e) {
        e.qid ??= qid;
        e.preferredAliases ??= conventionalNames[qid];
        e.fame = Math.max(e.fame, fame);
        if (spec.group && spec.noun) (e.kinds ??= []).includes(spec.noun) || e.kinds.push(spec.noun);
        const tag = spec.tag;
        if (tag && !e.tags.includes(tag)) e.tags.push(tag);
        // Wikidata's own label is what most people call it ("Xavi" for the curated "Xavi Hernandez").
        if (e.qid === qid && key(r[1]) !== key(e.name) && !e.aliases.includes(r[1])) e.aliases.push(r[1]);
        for (const a of r[3].slice(0, 6)) if (!e.aliases.includes(a) && a !== e.name) e.aliases.push(a);
        idOf.set(r[0], e.id);
        indexEntity(e);
      } else {
        const aliases = r[3].filter((a) => a.length <= 60 && a !== r[1]).slice(0, 10);
        const ne = addEntity({
          id: freshId(qid), name: r[1], type: spec.etype, domain: spec.domain, fame, aliases,
          tags: spec.tag ? [spec.tag] : [], qid, kinds: spec.group ? [spec.noun] : undefined,
          preferredAliases: conventionalNames[qid],
        });
        idOf.set(r[0], ne.id);
      }
      memberships.push([idOf.get(r[0])!, hub.id]);
    }
  }

  /* ---------- pass 2: facets → edges ---------- */
  const refEntity = (qid: number, kind: FacetKind, domain: Domain): string | undefined => {
    const known = idOf.get(qid);
    if (known) return known;
    const ref = REFS[qid];
    if (!ref || !key(ref[0])) return undefined;
    const type = KIND_TYPE[kind];
    const existingHit = byQid.get(`Q${qid}`);
    if (existingHit && compatible(existingHit.type, type)) {
      idOf.set(qid, existingHit.id);
      return existingHit.id;
    }
    const byName = (byKey.get(key(ref[0])) ?? []).find((c) => compatible(c.type, type) && (!c.qid || c.qid === `Q${qid}`));
    if (byName) {
      byName.qid ??= `Q${qid}`;
      idOf.set(qid, byName.id);
      return byName.id;
    }
    const ne = addEntity({
      id: freshId(`Q${qid}`), name: ref[0], type, domain, fame: refFame(ref[1]),
      aliases: ref[2].filter((a) => a.length <= 60 && a !== ref[0]).slice(0, 8),
      tags: [], qid: `Q${qid}`,
    });
    idOf.set(qid, ne.id);
    return ne.id;
  };

  for (const [spec, rows] of rowsBySpec) {
    if (MAP_ONLY.has(spec.id) || !spec.facets) continue;
    for (const r of rows) {
      const s = idOf.get(r[0]);
      if (!s) continue;
      for (const f of spec.facets) {
        const direct = r[4][f.p] ?? [];
        // A grunge song is also an alternative rock song and a rock song.
        const rolled = f.p === 'P136' && spec.domain === 'music' ? direct.flatMap((q) => GENRE_PARENTS[q] ?? []) : [];
        for (const q of new Set([...direct, ...rolled])) {
          const o = f.kind === 'country' ? countryOf(q) : refEntity(q, f.kind, spec.domain);
          if (o && addEdge(s, f.rel, o) && f.rel === 'director') {
            const film = byQid.get(`Q${r[0]}`);
            if (film && !film.tags.includes('open:director')) film.tags.push('open:director');
          }
        }
      }
    }
  }

  // A song takes its performer's genres as well: Queen's songs are rock songs.
  const genresOf = new Map<string, string[]>();
  for (const e of [...oldEdges, ...edges]) {
    if (e.rel === 'has_genre') (genresOf.get(e.s) ?? genresOf.set(e.s, []).get(e.s)!).push(e.o);
  }
  for (const e of [...oldEdges, ...edges]) {
    if (e.rel !== 'performed_by' || typeOf.get(e.s) !== 'song') continue;
    for (const genre of genresOf.get(e.o) ?? []) addEdge(e.s, 'has_genre', genre, 'music');
  }

  // "FC Bayern Munich" is also the club's basketball team. The best-known team
  // keeps the name; a namesake in another sport is labelled with it, so
  // "Which sport is FC Bayern Munich associated with?" isn't a trick question.
  const SPORT_LABEL: Record<string, string> = {
    soccer: 'football', associationfootball: 'football', football: 'football', basketball: 'basketball',
    icehockey: 'ice hockey', baseball: 'baseball', americanfootball: 'American football', handball: 'handball',
    volleyball: 'volleyball', rugbyunion: 'rugby union', rugbyleague: 'rugby league', cricket: 'cricket', futsal: 'futsal',
  };
  const everything = new Map([...ents, ...entities].map((e) => [e.id, e]));
  const sportOf = new Map<string, string>();
  for (const e of [...oldEdges, ...edges]) {
    const label = e.rel === 'sport_of' && SPORT_LABEL[key(everything.get(e.o)?.name ?? '')];
    if (label && !sportOf.has(e.s)) sportOf.set(e.s, label);
  }
  const sportLabel = (team: Entity) => sportOf.get(team.id) ?? (team.kinds?.includes('football club') ? 'football' : undefined);
  const teamsByName = new Map<string, Entity[]>();
  for (const e of everything.values()) {
    if (e.type !== 'team') continue;
    const k = key(e.name);
    (teamsByName.get(k) ?? teamsByName.set(k, []).get(k)!).push(e);
  }
  for (const same of teamsByName.values()) {
    if (same.length < 2) continue;
    const [keeper, ...rest] = same.sort((a, b) => b.fame - a.fame || Number(!!b.kinds?.includes('football club')) - Number(!!a.kinds?.includes('football club')));
    const keeperSport = sportLabel(keeper);
    for (const team of rest) {
      const sport = sportLabel(team);
      if (!sport || !keeperSport || sport === keeperSport) continue;
      const old = team.name;
      team.name = `${old} (${sport})`;
      if (!team.aliases.includes(old)) team.aliases.push(old);
      indexEntity(team);
    }
  }

  if (withRelationships) {
    for (const [relation, pairs] of Object.entries(relationshipSupplement as Record<string, number[][]>)) {
      for (const [subject, object] of pairs) {
        const s = byQid.get(`Q${subject}`);
        const o = byQid.get(`Q${object}`);
        if (s && addEdge(s.id, relation, o?.id) && relation === 'director' && !s.tags.includes('open:director')) {
          s.tags.push('open:director');
        }
      }
    }
  }

  /* ---------- hub membership ---------- */
  const athleteHubId = 'kg_sportsperson';
  const medalistHubId = 'kg_olympic_medalist';
  hubs.set(medalistHubId, {
    id: medalistHubId, name: 'Olympic medalists, 1896–2016', noun: 'Olympic medalist from 1896 through 2016',
    plural: 'Olympic medalists from 1896 through 2016', domain: 'sports', type: 'hub', fame: 5, aliases: [], tags: [],
    answerSource: 'https://github.com/rgriff23/Olympic_history',
  });
  typeOf.set(medalistHubId, 'hub');
  hubs.set(athleteHubId, {
    id: athleteHubId, name: 'Athletes', noun: 'athlete', plural: 'athletes', domain: 'sports',
    type: 'hub', fame: 5, aliases: [], tags: [],
    wd: [{ p: 'P31', v: ['Q5'] }, { p: 'P106', v: [
      'Q2066131', 'Q937857', 'Q3665646', 'Q10871364', 'Q11774891', 'Q19204627', 'Q12299841',
      'Q10833314', 'Q11303721', 'Q378622', 'Q11338576', 'Q11124885', 'Q11607585', 'Q2309784', 'Q10843402', 'Q11513337', 'Q13474373',
      'Q16947675', 'Q13381572', 'Q24037210', 'Q13219587', 'Q10866633', 'Q4144610', 'Q15709642', 'Q17502714',
      'Q17516936', 'Q15117302', 'Q12840545', 'Q13382519', 'Q13141064', 'Q13381863', 'Q6665249', 'Q13381376',
    ] }],
  });
  typeOf.set(athleteHubId, 'hub');
  for (const [id, hub] of memberships) {
    if (sportProfessional.has(hub.slice(3))) addEdge(id, 'member_of', athleteHubId, 'sports');
  }
  for (const e of oldEdges) {
    if ((e.rel !== 'started_at' && e.rel !== 'scored_at') || typeOf.get(e.s) !== 'person') continue;
    addEdge(e.s, 'member_of', 'kg_footballer', 'soccer');
    addEdge(e.s, 'member_of', athleteHubId, 'sports');
  }
  for (const e of ents) {
    if (e.type === 'person' && e.tags.includes('woman')) addEdge(e.id, 'member_of', 'kg_woman', 'pop');
  }

  for (const [e, hub] of memberships) addEdge(e, 'member_of', hub, hubs.get(hub)!.domain);

  // A historical results record supplies membership even when Wikidata omitted the athlete.
  type Medalist = [number, string, boolean, boolean];
  for (const [id, label, woman, football] of olympicMedalists as Medalist[]) {
    const parts = label.split(/\s+/);
    const short = parts.length > 2 && parts[0].length > 1 && parts[parts.length - 1].length > 1
      ? `${parts[0]} ${parts[parts.length - 1]}` : label;
    const keys = [...new Set([key(label), key(short)])];
    const named = [...new Set(keys.flatMap((k) => byKey.get(k) ?? []))].filter((e) => e.type === 'person' && !e.id.startsWith('olympic_athlete_'));
    const sporty = named.filter((e) => e.domain === 'sports' || e.domain === 'soccer');
    // The only person of that exact name is this athlete even when filed elsewhere (Simone Biles).
    const match = sporty.length || named.length !== 1 || key(named[0].name) !== key(short) ? sporty : named;
    const known = match.length === 1 ? match[0] : undefined;
    const e: Entity = known ?? addEntity({
      id: `olympic_athlete_${id}`, name: label, aliases: short === label ? [] : [short],
      type: 'person', domain: football ? 'soccer' : 'sports', fame: 2, tags: [],
    });
    // Findable by the short name too ("Simone Biles" for Simone Arianne Biles), so later sources merge into it.
    if (!known && short !== label) (byKey.get(key(short)) ?? byKey.set(key(short), []).get(key(short))!).push(e);
    if (known && e.name !== label && !e.aliases.includes(label)) e.aliases.push(label);
    addEdge(e.id, 'member_of', athleteHubId, 'sports');
    addEdge(e.id, 'member_of', medalistHubId, 'sports');
    if (football) addEdge(e.id, 'member_of', 'kg_footballer', 'soccer');
    if (woman) addEdge(e.id, 'member_of', 'kg_woman', 'pop');
  }

  /* ---------- lexicon: everyday nouns ---------- */
  const lexHubs = new Map<string, string>();
  for (const cat of LEXICON as LexCat[]) {
    let hubId = cat.into ? `kg_${cat.into}` : '';
    if (!hubId || !hubs.has(hubId)) {
      hubId = `lex_${cat.id}`;
      const h: Entity = {
        id: hubId, name: cap(cat.plural), type: 'hub', domain: cat.domain as Domain, fame: 5, aliases: [], tags: [],
        noun: cat.noun, plural: cat.plural, wd: taxonCheck(hubId),
      };
      hubs.set(hubId, h);
      typeOf.set(hubId, 'hub');
    }
    lexHubs.set(cat.id, hubId);
    const seen = new Set<string>();
    for (const [name, fame, syn] of vehicleTypes[cat.id] ?? cat.members) {
      const k = key(name);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      let e: Entity | undefined;
      if (cat.into) e = (byKey.get(k) ?? []).find((c) => c.type === 'game');
      if (e) {
        for (const a of syn) if (!e.aliases.includes(a)) e.aliases.push(a);
        indexEntity(e);
      } else {
        e = addEntity({
          id: `lx_${cat.id}_${slug(name)}`, name, type: 'thing', domain: cat.domain as Domain, fame,
          aliases: syn.filter((a) => a !== name).slice(0, 8), tags: [],
        });
      }
      addEdge(e.id, 'member_of', hubId, hubs.get(hubId)!.domain);
    }
  }

  /* ---------- fold hand-written hubs into the big ones ---------- */
  for (const [oldId, newId] of Object.entries(MERGED_HUBS)) {
    const old = byId(oldId);
    if (!old) continue;
    if (!old.tags.includes('merged')) old.tags.push('merged');
    if (!newId || !hubs.has(newId)) continue;
    for (const e of oldEdges) {
      if (e.rel !== 'member_of' || e.o !== oldId) continue;
      // "Pop music artists" folds into Bands, but Taylor Swift and Michael Jackson are not bands.
      const member = byId(e.s);
      if (newId === 'kg_band' && member && (member.type === 'person' || (byKey.get(key(member.name)) ?? []).some((c) => c.type === 'person'))) continue;
      addEdge(e.s, 'member_of', newId, hubs.get(newId)!.domain);
    }
  }

  // Keep the coffee-specific clue as well as supplying its drinks to the broad bank.
  for (const e of oldEdges) {
    if (e.rel === 'member_of' && e.o === 'food_coffee_drinks') addEdge(e.s, 'member_of', 'kg_drink', 'food');
  }

  for (const id of ['amphibians', 'marsupials', 'great_apes']) {
    const hub = byId(id);
    if (hub) hub.wd = taxonCheck(id);
  }

  const taxonMembers = new Map<string, Set<string>>();
  for (const edge of [...oldEdges, ...edges]) {
    if (edge.rel !== 'member_of' || !Object.hasOwn(SPECIES, edge.o)) continue;
    const ids = taxonMembers.get(edge.o) ?? taxonMembers.set(edge.o, new Set()).get(edge.o)!;
    ids.add(edge.s);
  }
  const taxonEntities = new Map([...ents, ...entities].map((entity) => [entity.id, entity]));
  const proposedLexiconMerges = new Map<string, { entry: Entity; member: Entity }>();
  for (const [bank, rows] of Object.entries(SPECIES)) {
    const local = new Map<string, Set<Entity>>();
    for (const id of taxonMembers.get(bank) ?? []) {
      const entity = taxonEntities.get(id)!;
      for (const label of [entity.name, ...entity.aliases]) {
        const k = key(label);
        if (k) (local.get(k) ?? local.set(k, new Set()).get(k)!).add(entity);
      }
    }

    const counts = new Map<string, number>();
    for (const [scientific, common, aliases] of rows) {
      for (const k of new Set([scientific, common, ...aliases].map(key))) counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const claimed = new Set<string>();
    for (const [scientific, common, aliases, group] of rows) {
      const labels = [scientific, common, ...aliases];
      const exclusive = labels.filter((label) => counts.get(key(label)) === 1);
      let known: Entity | undefined;
      let identified: Entity | undefined;
      let lexicon: Entity | undefined;
      for (const label of exclusive) {
        const k = key(label);
        const matches = [...(local.get(k) ?? [])].filter((e) => !claimed.has(e.id));
        const curated = matches.filter((e) => e.type === 'animal');
        if (curated.length === 1) {
          known = curated[0];
          break;
        }
        const exact = (byKey.get(k) ?? []).filter((e) =>
          e.qid && e.type === 'animal' && e.domain === 'nature' && !claimed.has(e.id) && key(e.name) === k,
        );
        if (exact.length === 1) identified ??= exact[0];
        if (matches.length === 1) lexicon ??= matches[0];
      }
      known ??= identified ?? lexicon;
      const name = known?.name ?? common;
      const variants = [...new Set(labels)].filter((label) => label !== name && key(label));
      const member = known ?? addEntity({
        id: `species_${bank}_${key(scientific)}`, name, type: 'animal', domain: 'nature', fame: 1,
        aliases: variants, tags: [],
      });
      member.taxon = scientific;
      const colliding = exclusive.filter((label) => (local.get(key(label))?.size ?? 0) > 1);
      member.preferredAliases = [...new Set([...(member.preferredAliases ?? []), scientific, ...colliding])];
      if (known) {
        const redundant = exclusive.flatMap((label) => {
          const k = key(label);
          return [...(local.get(k) ?? [])]
            .filter((entry) => entry.id !== member.id && entry.id.startsWith('lx_') && key(entry.name) === k);
        });
        for (const entry of redundant) proposedLexiconMerges.set(`${entry.id}|${bank}`, { entry, member });
        known.aliases = [...new Set([...known.aliases, ...variants])];
        claimed.add(known.id);
      }
      addEdge(member.id, 'member_of', bank, 'nature');
      if (group) addEdge(member.id, 'member_of', group, 'nature');
    }
  }
  const redundantLexiconEdges = new Set<string>();
  for (const [edge, { entry, member }] of proposedLexiconMerges) {
    if (entry.taxon && entry.taxon !== member.taxon) continue;
    member.aliases = [...new Set([...member.aliases, ...entry.aliases])];
    redundantLexiconEdges.add(edge);
  }

  /* ---------- "Name an animal": every animal the archive knows ---------- */
  if (hubs.has('kg_animal')) {
    const allEdges = [...oldEdges, ...edges];
    const merged = new Set([...redundantLexiconEdges].map((edge) => edge.split('|')[0]));
    // A breed is a kind of dog, not an animal of its own: "Labrador" doesn't answer "Name an animal".
    const breeds = new Set(allEdges.filter((e) => e.rel === 'member_of' && BREED_HUBS.has(e.o)).map((e) => e.s));
    const animals = new Set(allEdges.filter((e) => e.rel === 'member_of' && e.o === 'kg_animal').map((e) => e.s));
    const join = (id: string) => {
      if (animals.has(id) || breeds.has(id) || merged.has(id)) return;
      if (addEdge(id, 'member_of', 'kg_animal', 'nature')) animals.add(id);
    };
    for (const e of allEdges) if (e.rel === 'member_of' && ANIMAL_BANKS.has(e.o)) join(e.s);
    for (const e of [...ents, ...entities]) if (e.type === 'animal') join(e.id);
    for (const [name, ...syn] of EVERYDAY_ANIMALS) {
      const known = [name, ...syn].some((n) => (byKey.get(key(n)) ?? []).some((c) => animals.has(c.id)));
      if (known) continue;
      const e = addEntity({
        id: `lx_animal_${slug(name)}`, name, type: 'thing', domain: 'nature', fame: 5, aliases: syn, tags: [],
      });
      join(e.id);
    }
  }

  /* ---------- answers each served clue was missing (scripts/knowledge/fetch-clue-answers.ts) ---------- */
  {
    const everyone = new Map<string, Entity>([...ents, ...entities, ...hubs.values()].map((e) => [e.id, e]));
    // A new answer takes the type most of the clue's answers already have.
    const typesAt = new Map<string, Map<EType, number>>();
    for (const e of [...oldEdges, ...edges]) {
      const k = `${e.rel}|${e.o}`;
      const t = typeOf.get(e.s);
      if (!t) continue;
      const m = typesAt.get(k) ?? typesAt.set(k, new Map()).get(k)!;
      m.set(t, (m.get(t) ?? 0) + 1);
    }
    const { clues, entities: named } = clueAnswers as unknown as ClueAnswers;
    // Which relations each thing had of its own, before any bundled clue answer.
    const own = new Set([...oldEdges, ...edges].map((e) => `${e.s}|${e.rel}`));
    for (const c of clues) {
      // The upstream fermented-food bank admits unfermented drinks and ingredients.
      if (c.subject === 'food_fermented_foods_and_drinks' && c.rel === 'member_of') continue;
      const subject = everyone.get(c.subject);
      if (!subject) continue;
      const inv = c.dir === 'inv';
      const def = REL[c.rel];
      const counts = inv ? typesAt.get(`${c.rel}|${c.subject}`) : undefined;
      const type = (counts && [...counts].sort((a, b) => b[1] - a[1])[0]?.[0]) ?? (inv ? def?.subj[0] : def?.obj[0]);
      if (!type) continue;
      const domain = subject.domain;
      // Something the archive already files as another kind of thing is not an answer here: Wikidata's
      // class tree has a city as a kind of corporation. Too many of those and the check itself is loose.
      const known = c.answers.map((qid) => byQid.get(qid)).filter((e) => !!e);
      const foreign = new Set(known.filter((e) => clashes(e.type, type)).map((e) => e.qid));
      if (known.length >= 5 && foreign.size > known.length * 0.25) continue;
      for (const qid of c.answers) {
        if (c.rel === 'member_of' && rejectsBankItem(c.subject, qid)) continue;
        const info = named[qid];
        // Wikipedia's own pages ("Wikipedia:Administrators' noticeboard") and projects are not answers.
        if (!info || WIKI_PAGE.test(info[0]) || /^Wiki(media|source|data|quote|species|books|news|versity|voyage)/.test(info[0])) continue;
        if (foreign.has(qid)) continue;
        // The archive's own entry for it, filed under a neighbouring type (the Louvre as a building).
        // In a "type of" bank one of a far type stays out: a car model is not a type of road vehicle.
        let e = byQid.get(qid);
        if (e && !near(e.type, type) && subject.noun?.startsWith('type of ')) continue;
        if (!e) {
          const same = (byKey.get(key(info[0])) ?? []).filter((x) => near(x.type, type) && (!x.qid || x.qid === qid) && !MANUAL_QIDS[x.id]);
          e = same.length === 1 ? same[0] : undefined;
        }
        // The relation can't take the entry as filed (the iMac filed as a company is no product): a fresh one of the clue's type.
        if (e && def && !(inv ? def.subj : def.obj).includes(e.type)) e = undefined;
        if (!e) {
          e = addEntity({
            id: freshId(qid), name: cleanLabel(info[0]), type, domain, fame: refFame(info[1]),
            aliases: info[2].filter((a) => a !== info[0] && !WIKI_PAGE.test(a)), tags: [], qid,
          });
          everyone.set(e.id, e);
        } else {
          e.qid ??= qid;
        }
        if (c.group && !(e.kinds ??= []).includes(c.group)) e.kinds.push(c.group);
        if (inv) {
          // "Name an event that took place in China" answers with World War I: that doesn't make China the
          // only place it happened. A list pieced together from such answers is never complete.
          if (addEdge(e.id, c.rel, subject.id, domain) && def?.fwdClosed && !own.has(`${e.id}|${c.rel}`)) {
            for (const tag of [`open:${c.rel}`, `partial:${c.rel}`]) if (!e.tags.includes(tag)) e.tags.push(tag);
          }
        } else addEdge(subject.id, c.rel, e.id, domain);
      }
      // The bundled answers now cover every well-known answer: playable without a network call.
      if (c.complete) {
        const tag = `complete:${c.rel}|${c.dir}|${c.group ?? ''}`;
        if (!subject.tags.includes(tag)) subject.tags.push(tag);
      }
    }
  }

  /* ---------- sourced corrections to incomplete or incorrect on-screen answers ---------- */
  archiveCorrections({
    find: (id) => byQid.get(id)?.id ?? (typeOf.has(id) ? id : undefined),
    entity: (entry) => {
      const current = (entry.qid ? byQid.get(entry.qid) : undefined) ??
        (byKey.get(key(entry.name)) ?? []).find((e) => e.type === entry.type && key(e.name) === key(entry.name));
      if (!current || current.type !== entry.type) {
        return addEntity({ ...entry, id: entry.qid ? freshId(entry.qid) : entry.id, tags: [] }).id;
      }
      for (const alias of entry.aliases) if (!current.aliases.includes(alias)) current.aliases.push(alias);
      return current.id;
    },
    edge: addEdge,
  });

  /* ---------- true subsets of broad banks, and the everyday words they lack (everyday.ts) ---------- */
  {
    const allEdges = [...oldEdges, ...edges];
    const members = (hub: string) => new Set(allEdges.filter((e) => e.rel === 'member_of' && e.o === hub).map((e) => e.s));
    for (const [child, parent] of SUBSETS) {
      if (!hubs.has(parent)) continue;
      const domain = hubs.get(parent)!.domain;
      for (const id of members(child)) addEdge(id, 'member_of', parent, domain);
    }
    for (const [hubId, words] of Object.entries(EVERYDAY)) {
      const hub = hubs.get(hubId);
      if (!hub) continue;
      const inHub = members(hubId);
      for (const e of edges) if (e.rel === 'member_of' && e.o === hubId) inHub.add(e.s);
      for (const [name, ...syn] of words) {
        const known = [name, ...syn].flatMap((n) => byKey.get(key(n)) ?? []).find((c) => inHub.has(c.id));
        if (known) {
          // Already an answer: its other names ("H2O" for water) count too.
          for (const s of syn) if (!known.aliases.includes(s) && s !== known.name) known.aliases.push(s);
          continue;
        }
        // The same word elsewhere in the archive ("Coca-Cola" the company) is a different thing: a fresh entry.
        const e = addEntity({
          id: `lx_${hubId.replace(/^(kg|lex)_/, '')}_${slug(name)}`, name, type: 'thing', domain: hub.domain, fame: 5, aliases: syn, tags: [],
        });
        if (addEdge(e.id, 'member_of', hubId, hub.domain)) inHub.add(e.id);
      }
    }
  }

  /* ---------- well-known answers the banks' checks miss (everyday.ts MEMBERS) ---------- */
  {
    const allEdges = [...oldEdges, ...edges];
    const everyone = new Map<string, Entity>([...ents, ...entities].map((e) => [e.id, e]));
    for (const [hubId, rows] of Object.entries(MEMBERS)) {
      const hub = hubs.get(hubId) ?? everyone.get(hubId);
      if (!hub || hub.type !== 'hub') continue;
      const inHub = new Set([...allEdges, ...edges].filter((e) => e.rel === 'member_of' && e.o === hubId).map((e) => e.s));
      const counts = new Map<EType, number>();
      for (const id of inHub) {
        const t = typeOf.get(id);
        if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
      }
      const type = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'thing';
      for (const [name, ...syn] of rows) {
        const named = [...new Set([name, ...syn].flatMap((n) => byKey.get(key(n)) ?? []))].map((e) => everyone.get(e.id) ?? e);
        const fits = named.filter((c) => near(c.type, type));
        // The one already in the bank, else the best-known entry of a fitting type.
        let e = fits.find((c) => inHub.has(c.id)) ??
          fits.filter((c) => key(c.name) === key(name) || c.aliases.some((a) => key(a) === key(name)))
            .sort((a, b) => Number(compatible(b.type, type)) - Number(compatible(a.type, type)) || b.fame - a.fame)[0];
        if (!e) {
          if (type === 'person') continue;
          e = addEntity({ id: `lx_${hubId.replace(/^(kg|lex)_/, '')}_${slug(name)}`, name, type: 'thing', domain: hub.domain, fame: 5, aliases: [], tags: [] });
          everyone.set(e.id, e);
        }
        // Hand-checked names: they win over a looser match ("Long Island" here is the cocktail).
        for (const n of [name, ...syn]) {
          if (key(n) === key(e.name)) continue;
          if (!e.aliases.includes(n)) e.aliases.push(n);
          if (!(e.preferredAliases ??= []).includes(n)) e.preferredAliases.push(n);
        }
        if (addEdge(e.id, 'member_of', hubId, hub.domain)) inHub.add(e.id);
      }
    }
  }

  /* ---------- topical adjacency between hubs ---------- */
  const hubKey = (id: string) => (hubs.has(`kg_${id}`) ? `kg_${id}` : hubs.has(`lex_${id}`) ? `lex_${id}` : '');
  for (const [a, b] of ADJACENT) {
    const ha = hubKey(a);
    const hb = hubKey(b);
    if (ha && hb && ha !== hb) addEdge(ha, 'related_topic', hb);
  }
  addEdge('lex_bird', 'related_topic', 'lex_reptile', 'nature');
  addEdge('lex_reptile', 'related_topic', 'amphibians', 'nature');
  for (const bank of ['marsupials', 'monotremes', 'great_apes', 'big_cats']) {
    addEdge('lex_mammal', 'related_topic', bank, 'nature');
  }

  /* ---------- owner-approved new answers (src/knowledge/approved-answers.json) ---------- */
  // No edges: they answer only the clue that approved them (engine/matcher.ts), never join its
  // answer list, and add nothing for other clues beyond being a thing the archive knows by name.
  {
    const taken = new Set([...ents, ...entities, ...hubs.values()].map((e) => e.id));
    for (const a of newAnswers()) {
      if (taken.has(a.id)) throw new Error(`Approved answer ${a.id} clashes with an archive id`);
      const subject = a.clueId.split('|')[0];
      const domain = (hubs.get(subject) ?? byId(subject))?.domain ?? 'pop';
      entities.push({ id: a.id, name: a.name, type: 'thing', domain, fame: Math.min(MAX_NEW_ANSWER_FAME, a.fame ?? NEW_ANSWER_FAME), aliases: [...(a.aliases ?? [])], tags: ['approved'] });
      taken.add(a.id);
    }
  }

  for (const h of hubs.values()) entities.push(h);
  return { entities, edges: edges.filter((edge) => edge.rel !== 'member_of' || !redundantLexiconEdges.has(`${edge.s}|${edge.o}`)) };
}
