/**
 * What to pull from Wikidata (CC0) for the knowledge snapshot.
 *
 * Every category becomes a hub ("Name a footballer.") whose members carry
 * aliases and facts. `where` binds ?item. `minSl` (Wikipedia language editions
 * an item has) is the notability cut and doubles as the fame signal.
 *
 * Facets are facts about each member (nationality, club, developer …). They
 * become edges, which is what links one question to the next.
 */
import type { Domain, EType } from '../graph/schema';

export type FacetKind = 'country' | 'team' | 'company' | 'genre' | 'sport' | 'person' | 'venue' | 'place' | 'ref';

export interface FacetSpec {
  /** Wikidata property. */
  p: string;
  /** Relation id in src/graph/relations.ts. */
  rel: string;
  kind: FacetKind;
  /** Only keep values with at least this many sitelinks (famous ones). */
  minSl?: number;
  /** Cap values per item. */
  max?: number;
}

export interface CatSpec {
  id: string;
  noun: string;
  plural: string;
  domain: Domain;
  etype: EType;
  where: string;
  minSl: number;
  limit: number;
  facets?: FacetSpec[];
  /** The hub is shown as a question group for its members ("Name a Brazilian footballer."). */
  group?: boolean;
  /** Gender restriction handled by a dedicated hub. */
  tag?: string;
  /** Drop people with more than this many occupation statements (polymaths are listed under everything). */
  maxOcc?: number;
  /** Built from the people already fetched (members whose gender is female) instead of queried. */
  derive?: 'female';
  /** Keep only items that are the object of at least `min` statements with this property (cast, director, performer …). */
  evidence?: { p: string; min: number };
}

const CITIZEN: FacetSpec = { p: 'P27', rel: 'citizen_of', kind: 'country', max: 2 };
const TEAMS: FacetSpec = { p: 'P54', rel: 'plays_for', kind: 'team', minSl: 6, max: 8 };
const COUNTRY_17: FacetSpec = { p: 'P17', rel: 'in_country', kind: 'country', max: 1 };
const ORIGIN: FacetSpec = { p: 'P495', rel: 'origin_country', kind: 'country', max: 2 };
const GENRE: FacetSpec = { p: 'P136', rel: 'has_genre', kind: 'genre', minSl: 10, max: 3 };

interface PersonOpts { occs?: string[]; maxOcc?: number; evidence?: { p: string; min: number }; facets?: FacetSpec[]; extra?: string }
const person = (
  id: string, noun: string, plural: string, domain: Domain, occ: string, minSl: number, limit: number, o: PersonOpts = {},
): CatSpec => ({
  id, noun, plural, domain, etype: 'person', tag: id, group: true,
  where: o.occs
    ? `VALUES ?c { ${[occ, ...o.occs].map((q) => `wd:${q}`).join(' ')} } ?item wdt:P106 ?c; wdt:P31 wd:Q5. ${o.extra ?? ''}`
    : `?item wdt:P31 wd:Q5; wdt:P106 wd:${occ}. ${o.extra ?? ''}`, minSl, limit, facets: o.facets ?? [CITIZEN],
  ...(o.maxOcc && { maxOcc: o.maxOcc }), ...(o.evidence && { evidence: o.evidence }),
});

/**
 * Athletes: an occupation list, but only people with few occupations and (for team sports) a team.
 * Wikidata files people under the narrowest job ("professional golfer", "Formula One driver"), so
 * the occupation is followed down through its subclasses: Tiger Woods is a golfer.
 */
const athlete = (
  id: string, noun: string, plural: string, occ: string, minSl: number, limit: number,
  domain: Domain = 'sports', teams = true, viaSport?: string, closure = true,
): CatSpec => ({
  id, noun, plural, domain, etype: 'person', tag: id, group: true,
  where: (viaSport ? `?item wdt:P31 wd:Q5; wdt:P641 wd:${viaSport}.` : `?item wdt:P31 wd:Q5; wdt:P106${closure ? '/wdt:P279*' : ''} wd:${occ}.`) + (teams ? ' FILTER EXISTS { ?item wdt:P54 [] }' : ''),
  minSl, limit, maxOcc: 9, facets: teams ? [CITIZEN, TEAMS] : [CITIZEN],
});

export const SPEC: CatSpec[] = [
  /* ---------- sports people ---------- */
  athlete('footballer', 'footballer', 'footballers', 'Q937857', 26, 9000, 'soccer', true, undefined, false),
  athlete('basketball_player', 'basketball player', 'basketball players', 'Q3665646', 16, 3500, 'sports', true, undefined, false),
  athlete('baseball_player', 'baseball player', 'baseball players', 'Q10871364', 16, 3500),
  athlete('ice_hockey_player', 'ice hockey player', 'ice hockey players', 'Q11774891', 16, 3000, 'sports', true, undefined, false),
  athlete('american_football_player', 'American football player', 'American football players', 'Q19204627', 14, 3000, 'sports', true, undefined, false),
  athlete('rugby_player', 'rugby union player', 'rugby union players', '', 12, 1800, 'sports', true, 'Q5849'),
  athlete('cricketer', 'cricketer', 'cricketers', 'Q12299841', 12, 2200, 'sports', false, undefined, false),
  athlete('tennis_player', 'tennis player', 'tennis players', 'Q10833314', 16, 2400, 'sports', false),
  athlete('golfer', 'golfer', 'golfers', 'Q11303721', 10, 1000, 'sports', false),
  athlete('racing_driver', 'racing driver', 'racing drivers', 'Q378622', 14, 2000, 'sports', false),
  athlete('boxer', 'boxer', 'boxers', 'Q11338576', 12, 1400, 'sports', false),
  athlete('mma_fighter', 'mixed martial artist', 'mixed martial artists', 'Q11607585', 8, 900, 'sports', false),
  athlete('cyclist', 'cyclist', 'cyclists', 'Q2309784', 12, 1400, 'sports', false),
  athlete('swimmer', 'swimmer', 'swimmers', 'Q10843402', 12, 1200, 'sports', false),
  athlete('athlete', 'track and field athlete', 'track and field athletes', 'Q11513337', 16, 3200, 'sports', false),
  athlete('wrestler', 'professional wrestler', 'professional wrestlers', 'Q13474373', 12, 1000, 'sports', false),
  athlete('chess_player', 'chess player', 'chess players', 'Q10873124', 12, 700, 'games', false, undefined, false),

  /* ---------- entertainment people ---------- */
  person('actor', 'actor', 'actors', 'film', 'Q33999', 40, 9000, { evidence: { p: 'P161', min: 4 } }),
  person('film_director', 'film director', 'film directors', 'film', 'Q2526255', 28, 3500, { evidence: { p: 'P57', min: 3 } }),
  person('singer', 'singer', 'singers', 'music', 'Q177220', 40, 7000, { evidence: { p: 'P175', min: 3 } }),
  person('rapper', 'rapper', 'rappers', 'music', 'Q2252262', 22, 1400, { evidence: { p: 'P175', min: 3 } }),
  person('guitarist', 'guitarist', 'guitarists', 'music', 'Q855091', 22, 1200, { evidence: { p: 'P175', min: 3 } }),
  person('musician', 'musician', 'musicians', 'music', 'Q639669', 45, 5000, { evidence: { p: 'P175', min: 3 } }),
  person('composer', 'composer', 'composers', 'music', 'Q36834', 30, 3000, { evidence: { p: 'P86', min: 3 } }),
  person('comedian', 'comedian', 'comedians', 'pop', 'Q245068', 26, 2000, { maxOcc: 10 }),
  person('model', 'model', 'models', 'pop', 'Q4610556', 26, 1400, { maxOcc: 10 }),
  person('tv_presenter', 'television presenter', 'television presenters', 'pop', 'Q947873', 28, 1800, { maxOcc: 10 }),
  person('screenwriter', 'screenwriter', 'screenwriters', 'film', 'Q28389', 30, 1800, { evidence: { p: 'P58', min: 3 } }),
  person('youtuber', 'YouTuber', 'YouTubers', 'pop', 'Q17125263', 12, 500, { maxOcc: 10 }),

  /* ---------- public life, science, letters ---------- */
  person('politician', 'politician', 'politicians', 'history', 'Q82955', 60, 6000, { maxOcc: 12, extra: 'FILTER EXISTS { ?item wdt:P39 [] }' }),
  person('monarch', 'monarch', 'monarchs', 'history', 'Q116', 35, 1400, { maxOcc: 8 }),
  person('military_leader', 'military officer', 'military officers', 'history', 'Q189290', 45, 2400, { maxOcc: 10 }),
  person('scientist', 'scientist', 'scientists', 'science', 'Q901', 40, 2400, { maxOcc: 16 }),
  person('inventor', 'inventor', 'inventors', 'technology', 'Q205375', 30, 1200, { maxOcc: 16 }),
  person('astronaut', 'astronaut', 'astronauts', 'space', 'Q11631', 20, 900, { maxOcc: 10 }),
  person('painter', 'painter', 'painters', 'art', 'Q1028181', 40, 3000, { evidence: { p: 'P170', min: 2 } }),
  person('writer', 'writer', 'writers', 'literature', 'Q36180', 60, 6000, { evidence: { p: 'P50', min: 2 } }),
  person('poet', 'poet', 'poets', 'literature', 'Q49757', 45, 2400, { evidence: { p: 'P50', min: 1 } }),
  // Entrepreneurs, business magnates, executives, industrialists, bankers and investors as well as plain "businessperson".
  person('businessperson', 'businessperson', 'businesspeople', 'technology', 'Q43845', 30, 2400, {
    occs: ['Q131524', 'Q1979607', 'Q2961975', 'Q484876', 'Q6606110', 'Q806798', 'Q557880'], maxOcc: 20,
  }),
  person('fashion_designer', 'fashion designer', 'fashion designers', 'art', 'Q3501317', 22, 700, { maxOcc: 8 }),
  person('photographer', 'photographer', 'photographers', 'art', 'Q33231', 30, 900, { maxOcc: 8 }),
  person('journalist', 'journalist', 'journalists', 'history', 'Q1930187', 40, 1400, { maxOcc: 10 }),
  person('philosopher', 'philosopher', 'philosophers', 'philosophy', 'Q4964182', 40, 1600, { maxOcc: 16 }),
  person('economist', 'economist', 'economists', 'science', 'Q188094', 35, 900, { maxOcc: 12 }),
  person('explorer', 'explorer', 'explorers', 'history', 'Q11900058', 28, 800, { maxOcc: 10 }),
  person('architect', 'architect', 'architects', 'architecture', 'Q42973', 30, 1000, { maxOcc: 10 }),
  person('mathematician', 'mathematician', 'mathematicians', 'math', 'Q170790', 40, 1400, { maxOcc: 16 }),
  person('physicist', 'physicist', 'physicists', 'science', 'Q169470', 40, 1400, { maxOcc: 16 }),
  person('chemist', 'chemist', 'chemists', 'science', 'Q593644', 40, 1000, { maxOcc: 16 }),
  person('biologist', 'biologist', 'biologists', 'science', 'Q864503', 40, 900, { maxOcc: 16 }),

  /* ---------- people by gender: "Name 7 women." ---------- */
  {
    id: 'woman', noun: 'woman', plural: 'women', domain: 'history', etype: 'person', tag: 'woman', group: true,
    where: '?item wdt:P31 wd:Q5; wdt:P21 wd:Q6581072.', minSl: 0, limit: 0, facets: [CITIZEN], derive: 'female',
  },

  /* ---------- works ---------- */
  {
    id: 'film', noun: 'film', plural: 'films', domain: 'film', etype: 'film', group: true,
    where: '?item wdt:P31/wdt:P279* wd:Q11424.', minSl: 15, limit: 12000,
    facets: [
      { p: 'P57', rel: 'director', kind: 'person', minSl: 10, max: 2 },
      { p: 'P161', rel: 'starring', kind: 'person', minSl: 35, max: 6 },
      GENRE, ORIGIN,
    ],
  },
  {
    id: 'tv_series', noun: 'television series', plural: 'television series', domain: 'pop', etype: 'show', group: true,
    where: '?item wdt:P31/wdt:P279* wd:Q5398426.', minSl: 12, limit: 6000,
    facets: [{ p: 'P161', rel: 'starring', kind: 'person', minSl: 35, max: 5 }, GENRE, ORIGIN],
  },
  {
    id: 'video_game', noun: 'video game', plural: 'video games', domain: 'games', etype: 'game', group: true,
    where: '?item wdt:P31/wdt:P279* wd:Q7889.', minSl: 10, limit: 6500,
    facets: [{ p: 'P178', rel: 'game_developer', kind: 'company', minSl: 5, max: 2 }, GENRE],
  },
  {
    id: 'video_game_series', noun: 'video game franchise', plural: 'video game franchises', domain: 'games', etype: 'game',
    where: '?item wdt:P31 wd:Q7058673.', minSl: 8, limit: 400,
  },
  {
    id: 'board_game', noun: 'board game', plural: 'board games', domain: 'games', etype: 'game', group: true,
    where: '?item wdt:P31/wdt:P279* wd:Q131436.', minSl: 6, limit: 600,
  },
  { id: 'card_game', noun: 'card game', plural: 'card games', domain: 'games', etype: 'game', where: '?item wdt:P31/wdt:P279* wd:Q142714.', minSl: 6, limit: 300 },
  {
    id: 'album', noun: 'album', plural: 'albums', domain: 'music', etype: 'album', group: true,
    where: '?item wdt:P31/wdt:P279* wd:Q482994.', minSl: 12, limit: 7000,
    facets: [{ p: 'P175', rel: 'performed_by', kind: 'person', minSl: 18, max: 1 }, GENRE],
  },
  {
    id: 'song', noun: 'song', plural: 'songs', domain: 'music', etype: 'song', group: true,
    // Singles, songs, and the performed musical works most famous songs are now filed as.
    where: '{ ?item wdt:P31/wdt:P279* wd:Q134556. } UNION { ?item wdt:P31/wdt:P279* wd:Q7366. } UNION { ?item wdt:P31 wd:Q105543609; wdt:P175 []. }', minSl: 12, limit: 9000,
    facets: [{ p: 'P175', rel: 'performed_by', kind: 'person', minSl: 18, max: 1 }, GENRE],
  },
  {
    id: 'novel', noun: 'novel', plural: 'novels', domain: 'literature', etype: 'novel', group: true,
    where: '?item wdt:P7937 wd:Q8261.', minSl: 24, limit: 3500,
    facets: [{ p: 'P50', rel: 'author', kind: 'person', minSl: 25, max: 1 }, GENRE],
  },
  {
    id: 'fictional_character', noun: 'fictional character', plural: 'fictional characters', domain: 'pop', etype: 'character', group: true,
    where: '?item wdt:P31/wdt:P279* wd:Q95074.', minSl: 30, limit: 3000,
    facets: [{ p: 'P1441', rel: 'appears_in', kind: 'ref', minSl: 14, max: 2 }],
  },
  {
    id: 'band', noun: 'band', plural: 'bands', domain: 'music', etype: 'band', group: true,
    where: '?item wdt:P31 wd:Q215380.', minSl: 14, limit: 6000,
    facets: [{ p: 'P495', rel: 'origin_country', kind: 'country', max: 1 }, GENRE],
  },
  { id: 'anime', noun: 'anime series', plural: 'anime series', domain: 'pop', etype: 'show', where: '?item wdt:P31/wdt:P279* wd:Q63952888.', minSl: 10, limit: 400 },
  { id: 'comic', noun: 'comic book series', plural: 'comic book series', domain: 'pop', etype: 'book', where: '?item wdt:P31 wd:Q14406742.', minSl: 10, limit: 300 },

  /* ---------- organisations ---------- */
  {
    id: 'company', noun: 'company', plural: 'companies', domain: 'technology', etype: 'company', group: true,
    where: 'VALUES ?c { wd:Q4830453 wd:Q891723 wd:Q6881511 wd:Q18388277 wd:Q1058914 wd:Q161726 wd:Q210167 wd:Q1137109 } ?item wdt:P31 ?c.', minSl: 20, limit: 4500,
    facets: [{ p: 'P17', rel: 'hq_country', kind: 'country', max: 1 }],
  },
  {
    id: 'football_club', noun: 'football club', plural: 'football clubs', domain: 'soccer', etype: 'team', group: true,
    where: '?item wdt:P31 wd:Q476028.', minSl: 22, limit: 2600,
    facets: [{ p: 'P17', rel: 'in_country', kind: 'country', max: 1 }, { p: 'P115', rel: 'home_ground', kind: 'venue', minSl: 4, max: 1 }],
  },
  {
    id: 'sports_team', noun: 'sports team', plural: 'sports teams', domain: 'sports', etype: 'team', group: true,
    where: '?item wdt:P31/wdt:P279* wd:Q12973014. FILTER NOT EXISTS { ?item wdt:P31 wd:Q476028 }', minSl: 14, limit: 2600,
    facets: [{ p: 'P17', rel: 'in_country', kind: 'country', max: 1 }, { p: 'P641', rel: 'sport_of', kind: 'sport', minSl: 4, max: 1 }, { p: 'P115', rel: 'home_ground', kind: 'venue', minSl: 4, max: 1 }],
  },
  {
    id: 'university', noun: 'university', plural: 'universities', domain: 'science', etype: 'university', group: true,
    where: '?item wdt:P31/wdt:P279* wd:Q3918.', minSl: 14, limit: 3000, facets: [COUNTRY_17],
  },
  { id: 'airline', noun: 'airline', plural: 'airlines', domain: 'transport', etype: 'company', where: '?item wdt:P31 wd:Q46970.', minSl: 20, limit: 400, facets: [{ p: 'P17', rel: 'hq_country', kind: 'country', max: 1 }] },
  { id: 'car_maker', noun: 'car manufacturer', plural: 'car manufacturers', domain: 'transport', etype: 'company', where: '?item wdt:P31/wdt:P279* wd:Q786820.', minSl: 18, limit: 450, facets: [{ p: 'P17', rel: 'hq_country', kind: 'country', max: 1 }] },
  { id: 'brand', noun: 'brand', plural: 'brands', domain: 'pop', etype: 'company', where: '?item wdt:P31 wd:Q431289.', minSl: 30, limit: 900 },
  { id: 'record_label', noun: 'record label', plural: 'record labels', domain: 'music', etype: 'company', where: '?item wdt:P31 wd:Q18127.', minSl: 15, limit: 250 },
  { id: 'newspaper', noun: 'newspaper', plural: 'newspapers', domain: 'history', etype: 'company', where: '?item wdt:P31 wd:Q11032.', minSl: 30, limit: 400, facets: [{ p: 'P495', rel: 'origin_country', kind: 'country', max: 1 }] },
  { id: 'museum', noun: 'museum', plural: 'museums', domain: 'art', etype: 'museum', group: true, where: '?item wdt:P31 wd:Q33506.', minSl: 12, limit: 2500, facets: [COUNTRY_17] },
  { id: 'party', noun: 'political party', plural: 'political parties', domain: 'history', etype: 'org', where: '?item wdt:P31 wd:Q7278.', minSl: 30, limit: 400, facets: [COUNTRY_17] },
  { id: 'intl_org', noun: 'international organisation', plural: 'international organisations', domain: 'history', etype: 'org', where: '?item wdt:P31 wd:Q484652.', minSl: 40, limit: 250 },

  /* ---------- places and venues ---------- */
  {
    id: 'sports_venue', noun: 'sports venue', plural: 'sports venues', domain: 'sports', etype: 'venue', group: true,
    where: '?item wdt:P31/wdt:P279* wd:Q1076486.', minSl: 10, limit: 3200,
    facets: [COUNTRY_17, { p: 'P641', rel: 'sport_of', kind: 'sport', minSl: 4, max: 1 }],
  },
  { id: 'attraction', noun: 'tourist attraction', plural: 'tourist attractions', domain: 'geography', etype: 'venue', group: true, where: 'VALUES ?c { wd:Q570116 wd:Q2319498 wd:Q4989906 } ?item wdt:P31 ?c.', minSl: 35, limit: 1500, facets: [COUNTRY_17] },
  { id: 'skyscraper', noun: 'skyscraper', plural: 'skyscrapers', domain: 'architecture', etype: 'venue', group: true, where: '?item wdt:P31 wd:Q11303.', minSl: 20, limit: 500, facets: [COUNTRY_17] },
  { id: 'bridge', noun: 'bridge', plural: 'bridges', domain: 'architecture', etype: 'venue', group: true, where: '?item wdt:P31/wdt:P279* wd:Q12280.', minSl: 22, limit: 500, facets: [COUNTRY_17] },
  { id: 'castle', noun: 'castle', plural: 'castles', domain: 'architecture', etype: 'venue', group: true, where: '?item wdt:P31/wdt:P279* wd:Q23413.', minSl: 28, limit: 600, facets: [COUNTRY_17] },
  { id: 'cathedral', noun: 'cathedral', plural: 'cathedrals', domain: 'architecture', etype: 'venue', group: true, where: '?item wdt:P31/wdt:P279* wd:Q2977.', minSl: 26, limit: 500, facets: [COUNTRY_17] },
  { id: 'national_park', noun: 'national park', plural: 'national parks', domain: 'nature', etype: 'venue', group: true, where: '?item wdt:P31 wd:Q46169.', minSl: 18, limit: 450, facets: [COUNTRY_17] },
  { id: 'island', noun: 'island', plural: 'islands', domain: 'geography', etype: 'place', group: true, where: '?item wdt:P31 wd:Q23442.', minSl: 14, limit: 3000, facets: [COUNTRY_17] },
  { id: 'volcano', noun: 'volcano', plural: 'volcanoes', domain: 'geography', etype: 'place', group: true, where: '?item wdt:P31/wdt:P279* wd:Q8072.', minSl: 22, limit: 300, facets: [COUNTRY_17] },
  { id: 'lake', noun: 'lake', plural: 'lakes', domain: 'geography', etype: 'place', group: true, where: '?item wdt:P31 wd:Q23397.', minSl: 36, limit: 500, facets: [COUNTRY_17] },
  { id: 'desert', noun: 'desert', plural: 'deserts', domain: 'geography', etype: 'place', group: true, where: '?item wdt:P31 wd:Q8514.', minSl: 14, limit: 150, facets: [COUNTRY_17] },
  { id: 'mountain', noun: 'mountain', plural: 'mountains', domain: 'geography', etype: 'mountain', group: true, where: '?item wdt:P31 wd:Q8502.', minSl: 45, limit: 900, facets: [{ p: 'P17', rel: 'mountain_in', kind: 'country', max: 1 }] },
  { id: 'river', noun: 'river', plural: 'rivers', domain: 'geography', etype: 'river', group: true, where: '?item wdt:P31 wd:Q4022.', minSl: 12, limit: 4000, facets: [{ p: 'P17', rel: 'river_country', kind: 'country', max: 4 }] },
  { id: 'airport', noun: 'airport', plural: 'airports', domain: 'transport', etype: 'venue', group: true, where: '?item wdt:P31 wd:Q1248784.', minSl: 12, limit: 3000, facets: [COUNTRY_17] },
  { id: 'heritage_site', noun: 'World Heritage Site', plural: 'World Heritage Sites', domain: 'geography', etype: 'venue', group: true, where: '?item wdt:P1435 wd:Q9259.', minSl: 24, limit: 1100, facets: [COUNTRY_17] },
  { id: 'theme_park', noun: 'theme park', plural: 'theme parks', domain: 'pop', etype: 'venue', where: '?item wdt:P31 wd:Q2416723.', minSl: 12, limit: 150, facets: [COUNTRY_17] },
  { id: 'sea', noun: 'sea', plural: 'seas', domain: 'geography', etype: 'place', where: '?item wdt:P31 wd:Q165.', minSl: 20, limit: 100 },
  { id: 'zoo', noun: 'zoo', plural: 'zoos', domain: 'nature', etype: 'venue', where: '?item wdt:P31 wd:Q43501.', minSl: 18, limit: 150, facets: [COUNTRY_17] },

  /* ---------- everyday things ---------- */
  { id: 'dish', noun: 'dish', plural: 'dishes', domain: 'food', etype: 'dish', group: true, where: '?item wdt:P31/wdt:P279* wd:Q746549.', minSl: 16, limit: 1000, facets: [ORIGIN] },
  { id: 'cheese', noun: 'cheese', plural: 'cheeses', domain: 'food', etype: 'dish', group: true, where: '?item wdt:P31/wdt:P279* wd:Q10943.', minSl: 8, limit: 250, facets: [ORIGIN] },
  { id: 'cocktail', noun: 'cocktail', plural: 'cocktails', domain: 'food', etype: 'dish', where: '?item wdt:P31/wdt:P279* wd:Q134768.', minSl: 8, limit: 200, facets: [ORIGIN] },
  { id: 'drink', noun: 'drink', plural: 'drinks', domain: 'food', etype: 'dish', where: '?item wdt:P31/wdt:P279* wd:Q40050.', minSl: 20, limit: 400, facets: [ORIGIN] },
  { id: 'sport', noun: 'sport', plural: 'sports', domain: 'sports', etype: 'sport', group: true, where: 'VALUES ?c { wd:Q31629 wd:Q349 wd:Q212434 wd:Q13137940 wd:Q18536594 } ?item wdt:P31 ?c.', minSl: 10, limit: 900, facets: [ORIGIN] },
  { id: 'instrument', noun: 'musical instrument', plural: 'musical instruments', domain: 'music', etype: 'instrument', where: '?item wdt:P279+ wd:Q34379.', minSl: 14, limit: 450, facets: [ORIGIN] },
  { id: 'music_genre', noun: 'music genre', plural: 'music genres', domain: 'music', etype: 'genre', where: '?item wdt:P31/wdt:P279* wd:Q188451.', minSl: 18, limit: 500 },
  { id: 'currency', noun: 'currency', plural: 'currencies', domain: 'history', etype: 'concept', where: '?item wdt:P31 wd:Q8142.', minSl: 24, limit: 200 },
  { id: 'religion', noun: 'religion', plural: 'religions', domain: 'history', etype: 'concept', where: '?item wdt:P31 wd:Q9174.', minSl: 22, limit: 150 },
  { id: 'programming_language', noun: 'programming language', plural: 'programming languages', domain: 'technology', etype: 'software', where: '?item wdt:P31/wdt:P279* wd:Q9143.', minSl: 14, limit: 300 },
  { id: 'website', noun: 'website', plural: 'websites', domain: 'technology', etype: 'software', where: '?item wdt:P31 wd:Q35127.', minSl: 40, limit: 400 },
  { id: 'app', noun: 'mobile app', plural: 'mobile apps', domain: 'technology', etype: 'software', where: '?item wdt:P31 wd:Q620615.', minSl: 20, limit: 250 },
  { id: 'car_model', noun: 'car model', plural: 'car models', domain: 'transport', etype: 'vehicle', group: true, where: '?item wdt:P31/wdt:P279* wd:Q3231690.', minSl: 22, limit: 800, facets: [{ p: 'P176', rel: 'manufacturer', kind: 'company', minSl: 10, max: 1 }] },
  { id: 'aircraft', noun: 'aircraft type', plural: 'aircraft types', domain: 'transport', etype: 'vehicle', group: true, where: '?item wdt:P31/wdt:P279* wd:Q15056993.', minSl: 14, limit: 500, facets: [{ p: 'P176', rel: 'manufacturer', kind: 'company', minSl: 8, max: 1 }] },
  { id: 'spacecraft', noun: 'spacecraft', plural: 'spacecraft', domain: 'space', etype: 'vehicle', where: '?item wdt:P31/wdt:P279* wd:Q40218.', minSl: 20, limit: 300, facets: [{ p: 'P176', rel: 'manufacturer', kind: 'company', minSl: 8, max: 1 }] },
  { id: 'ship', noun: 'ship', plural: 'ships', domain: 'transport', etype: 'vehicle', where: '?item wdt:P31/wdt:P279* wd:Q11446.', minSl: 12, limit: 2000, facets: [COUNTRY_17] },
  { id: 'disease', noun: 'disease', plural: 'diseases', domain: 'science', etype: 'concept', where: '?item wdt:P31/wdt:P279* wd:Q12136.', minSl: 40, limit: 600 },
  { id: 'mineral', noun: 'mineral', plural: 'minerals', domain: 'science', etype: 'concept', where: '?item wdt:P31/wdt:P279* wd:Q12089225.', minSl: 16, limit: 300 },
  // Stars of every kind, and the double and multiple stars most bright stars are (Alpha Centauri, Mizar).
  { id: 'star', noun: 'star', plural: 'stars', domain: 'space', etype: 'concept', where: 'VALUES ?c { wd:Q523 wd:Q50053 wd:Q13890 wd:Q878367 wd:Q2088753 } ?item wdt:P31/wdt:P279* ?c.', minSl: 15, limit: 800 },
  { id: 'constellation', noun: 'constellation', plural: 'constellations', domain: 'space', etype: 'concept', where: '?item wdt:P31 wd:Q8928.', minSl: 8, limit: 100 },
  { id: 'battle', noun: 'battle', plural: 'battles', domain: 'history', etype: 'event', group: true, where: '?item wdt:P31/wdt:P279* wd:Q178561.', minSl: 12, limit: 2500, facets: [{ p: 'P17', rel: 'event_place', kind: 'country', max: 1 }] },
  { id: 'war', noun: 'war', plural: 'wars', domain: 'history', etype: 'event', where: '?item wdt:P31/wdt:P279* wd:Q198.', minSl: 40, limit: 400 },
  { id: 'ideology', noun: 'political ideology', plural: 'political ideologies', domain: 'history', etype: 'concept', where: '?item wdt:P31/wdt:P279* wd:Q7257.', minSl: 28, limit: 200 },
  { id: 'dog_breed', noun: 'dog breed', plural: 'dog breeds', domain: 'nature', etype: 'animal', where: '?item wdt:P31 wd:Q39367.', minSl: 8, limit: 400, facets: [ORIGIN] },
  { id: 'cat_breed', noun: 'cat breed', plural: 'cat breeds', domain: 'nature', etype: 'animal', where: '?item wdt:P31 wd:Q43577.', minSl: 6, limit: 120, facets: [ORIGIN] },
  { id: 'horse_breed', noun: 'horse breed', plural: 'horse breeds', domain: 'nature', etype: 'animal', where: '?item wdt:P31 wd:Q1160573.', minSl: 6, limit: 120 },
  {
    id: 'animal', noun: 'animal', plural: 'animals', domain: 'nature', etype: 'animal', group: true,
    // Taxa with a common name whose parent taxa reach Animalia (not roses or oaks).
    where: '?item wdt:P31 wd:Q16521; wdt:P1843 []; wdt:P171+ wd:Q729.', minSl: 30, limit: 2500,
  },
  { id: 'holiday', noun: 'holiday or festival', plural: 'holidays and festivals', domain: 'history', etype: 'event', where: '?item wdt:P31/wdt:P279* wd:Q1197685.', minSl: 18, limit: 300 },
  { id: 'award', noun: 'award', plural: 'awards', domain: 'pop', etype: 'concept', where: '?item wdt:P31 wd:Q618779.', minSl: 12, limit: 2000 },
  { id: 'sports_competition', noun: 'sports competition', plural: 'sports competitions', domain: 'sports', etype: 'event', where: '?item wdt:P31/wdt:P279* wd:Q13406554.', minSl: 24, limit: 500 },
  { id: 'country_wd', noun: 'country', plural: 'countries', domain: 'geography', etype: 'country', where: '?item wdt:P31 wd:Q6256.', minSl: 20, limit: 260 },
  { id: 'capital_wd', noun: 'capital city', plural: 'capital cities', domain: 'geography', etype: 'city', where: '?item wdt:P31/wdt:P279* wd:Q5119.', minSl: 20, limit: 300 },
];
