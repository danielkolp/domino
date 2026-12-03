import { key } from '../../engine/normalize';
import champions from '../../knowledge/lol-champions.json';
import { entities } from '../dsl';
import type { DataModule, Domain, Edge, EType, Entity } from '../schema';

type Entry = [name: string, aliases?: string, knownId?: string, qid?: string];

const laLiga: Entry[] = [
  ['FC Barcelona', 'Barcelona|Barça|FCB', 'soccer_fc_barcelona', 'Q7156'],
  ['Real Madrid', 'Real Madrid CF|Madrid|RMA', 'soccer_real_madrid', 'Q8682'],
  ['Atlético de Madrid', 'Atlético Madrid|Atleti|Atlético|ATM'],
  ['Real Betis', 'Betis|Real Betis Balompié'],
  ['Real Sociedad', 'La Real|Sociedad'],
  ['Sevilla FC', 'Sevilla|Seville FC'],
  ['Racing de Santander', 'Racing Santander|Racing Club de Santander|Real Racing Club'],
  ['Athletic Club', 'Athletic Bilbao|Athletic Club de Bilbao|Bilbao'],
  ['Deportivo Alavés', 'Alavés'],
  ['Villarreal CF', 'Villarreal|Yellow Submarine'],
  ['RCD Espanyol', 'Espanyol|RCD Espanyol de Barcelona|Espanyol de Barcelona'],
  ['CA Osasuna', 'Osasuna'],
  ['Deportivo La Coruña', 'RC Deportivo|Deportivo de La Coruña|Deportivo|Dépor'],
  ['Rayo Vallecano', 'Rayo'],
  ['Celta de Vigo', 'Celta Vigo|Celta|RC Celta'],
  ['Valencia CF', 'Valencia'],
  ['Getafe CF', 'Getafe'],
  ['Levante UD', 'Levante'],
  ['Elche CF', 'Elche'],
  ['Málaga CF', 'Málaga'],
];

const premierLeague: Entry[] = [
  ['AFC Bournemouth', 'Bournemouth|Cherries'], ['Arsenal FC', 'Arsenal|Gunners'],
  ['Aston Villa', 'Villa'], ['Brentford FC', 'Brentford'],
  ['Brighton & Hove Albion', 'Brighton|Brighton and Hove Albion|BHA'], ['Chelsea FC', 'Chelsea'],
  ['Coventry City', 'Coventry'], ['Crystal Palace', 'Palace'], ['Everton FC', 'Everton'],
  ['Fulham FC', 'Fulham'], ['Hull City', 'Hull'], ['Ipswich Town', 'Ipswich'],
  ['Leeds United', 'Leeds'], ['Liverpool FC', 'Liverpool|LFC', 'soccer_liverpool_fc', 'Q1130849'],
  ['Manchester City', 'Man City|ManCity|MCFC|Manchester', undefined, 'Q50602'],
  ['Manchester United', 'Man United|Man Utd|ManU|MUFC|Manchester', 'soccer_manchester_united', 'Q18656'],
  ['Newcastle United', 'Newcastle|NUFC'], ['Nottingham Forest', 'Nottm Forest|Nottingham|Forest|NFFC'],
  ['Sunderland AFC', 'Sunderland'], ['Tottenham Hotspur', 'Tottenham|Spurs|THFC'],
];

const worldsChampions: Entry[] = [
  ['Fnatic', 'FNC', 'lol_fnatic'], ['Taipei Assassins', 'TPA', 'lol_taipei_assassins'],
  ['T1', 'SK Telecom T1|SKT|SKT T1', 'lol_sk_telecom_t1'],
  ['Samsung White', 'SSW', 'lol_samsung_white'], ['Samsung Galaxy', 'SSG', 'lol_samsung_galaxy'],
  ['Invictus Gaming', 'IG', 'lol_invictus_gaming'], ['FunPlus Phoenix', 'FPX', 'lol_funplus_phoenix'],
  ['DAMWON Gaming', 'DWG|DWG KIA|Dplus KIA|DK', 'lol_damwon_gaming'],
  ['EDward Gaming', 'EDG', 'lol_edward_gaming'], ['DRX', 'DragonX', 'lol_drx'],
  ['Bilibili Gaming', 'BLG', 'lol_bilibili_gaming'],
];

const worldsFinalists: Entry[] = [
  ...worldsChampions,
  ['Against All Authority', 'aAa'], ['Azubu Frost', 'Frost'], ['Royal Club', 'Star Horn Royal Club|SHRC|RYL'],
  ['KOO Tigers', 'KOO|ROX Tigers'], ['G2 Esports', 'G2', 'lol_g2_esports'], ['Suning', 'SN'],
  ['Weibo Gaming', 'WBG', 'lol_weibo_gaming'], ['KT Rolster', 'KT', 'lol_kt_rolster'], ['Gen.G', 'GEN|Gen.G Esports'],
];

const animatedWinners: Entry[] = [
  ['Shrek'], ['Spirited Away', 'Sen to Chihiro no Kamikakushi'], ['Finding Nemo'], ['The Incredibles'],
  ['Wallace & Gromit: The Curse of the Were-Rabbit', 'Curse of the Were-Rabbit|The Curse of the Were-Rabbit'],
  ['Happy Feet'], ['Ratatouille'], ['WALL-E', 'WALL·E|WALL E'], ['Up'], ['Toy Story 3', 'Toy Story III'],
  ['Rango'], ['Brave'], ['Frozen'], ['Big Hero 6', 'Big Hero Six'], ['Inside Out'], ['Zootopia', 'Zootropolis'],
  ['Coco'], ['Spider-Man: Into the Spider-Verse', 'Into the Spider-Verse|Spider-Man Into the Spider Verse'],
  ['Toy Story 4', 'Toy Story IV'], ['Soul'], ['Encanto'], ['Guillermo del Toro’s Pinocchio', 'Pinocchio|Pinocchio 2022|GDT Pinocchio'],
  ['The Boy and the Heron', 'Boy and the Heron|Kimitachi wa Dō Ikiru ka'], ['Flow', 'Straume'], ['KPop Demon Hunters'],
];

const coffee: Entry[] = [
  ['Flat white', undefined, 'food_flat_white', 'Q62449'],
  ['Irish coffee', undefined, 'food_irish_coffee', 'Q622954'],
  ['Iced coffee', 'Cold coffee'], ['Café au lait', 'Cafe au lait'], ['Café con leche', 'Cafe con leche'], ['Café cubano', 'Cuban coffee|Cafecito'],
  ['Café bombón', 'Cafe bombon|Bombon'], ['Doppio', 'Double espresso'], ['Lungo', 'Long espresso'],
  ['Red eye', 'Red-eye coffee'], ['Espresso con panna', 'Con panna'],
  ['Espresso tonic', 'Coffee tonic'], ['Nitro cold brew', 'Nitro coffee'], ['Vietnamese iced coffee', 'Ca phe sua da'],
  ['Greek frappé', 'Greek frappe|Frappé|Frappe'], ['Dalgona coffee', 'Whipped coffee'], ['Yuenyeung', 'Yin yeung|Yuanyang'],
];

const academy = 'https://awardsdatabase.oscars.org/';
const worlds = 'https://lolesports.com/en-US/tournament/115660540725177488/stage/115660540725570707';

export function answerBanks(curated: DataModule[]): DataModule {
  const archive = new Map(curated.flatMap((m) => m.entities).map((e) => [e.id, e]));
  // These topic-pack entries predate Wikidata IDs. Attach their reviewed identity
  // before imports so one answer works across both databases and counts once.
  const identities = {
    games_minecraft: { qid: 'Q49740' },
    games_scrabble: { qid: 'Q170436' },
    games_chess: { qid: 'Q718' },
    marie_curie: { qid: 'Q7186', tags: ['physicist', 'chemist', 'woman'] },
    pop_beyonce: { qid: 'Q36153', type: 'person', tags: ['musician', 'woman'] },
    games_pac_man: { qid: 'Q173626', preferredAliases: ['Pac-Man'] },
    games_tetris: { qid: 'Q71910', preferredAliases: ['Tetris'] },
    games_among_us: { qid: 'Q96417649' },
    titanic: { qid: 'Q44578', preferredAliases: ['Titanic'], aliases: ['Titanic (1997)', 'Titanic 1997'] },
    soccer_pele: { qid: 'Q12897' },
    soccer_old_trafford: { qid: 'Q83457' },
    sports_camp_nou: { qid: 'Q159848' },
    sports_fenway_park: { qid: 'Q49136' },
    soccer_lionel_messi: { qid: 'Q615', preferredAliases: ['Messi'] },
    soccer_wembley_stadium: { qid: 'Q43279', name: 'Original Wembley Stadium', aliases: ['Wembley', 'Wembley Stadium', 'Wembley Stadium (1923)', 'Empire Stadium'] },
    sports_american_football: { qid: 'Q41323' },
    sports_soccer: { qid: 'Q2736', preferredAliases: ['Football', 'Soccer'] },
    sports_ice_hockey: { qid: 'Q41466' },
    sports_baseball: { qid: 'Q5369' },
    sports_basketball: { qid: 'Q5372' },
  };
  for (const [id, identity] of Object.entries(identities)) {
    const existing = archive.get(id);
    if (!existing) throw new Error(`Unknown reviewed identity: ${id}`);
    Object.assign(existing, identity);
  }
  const added: Entity[] = [];
  const edges: Edge[] = [];

  function bank(id: string, name: string, noun: string, domain: Domain, type: EType, source: string, entries: Entry[], complete = true, plural?: string) {
    const hub = archive.get(id);
    const category = hub ?? entities(domain, [[id, name, 'hub', 5, { noun }]])[0];
    Object.assign(category, { complete, answerSource: source, plural });
    if (!hub) added.push(category);
    for (const [label, aliases, knownId, qid] of entries) {
      const matching = [...archive.values()].filter((e) => e.type === type && key(e.name) === key(label));
      const member = knownId ? archive.get(knownId) : matching.length === 1 ? matching[0] : undefined;
      if (knownId && !member) throw new Error(`Unknown answer bank entity: ${knownId}`);
      const memberId = member?.id ?? `${domain}_bank_${key(label)}`;
      const [entry] = entities(domain, [[memberId, label, type, 4, { a: aliases, qid }]]);
      if (member) {
        member.aliases = [...new Set([...member.aliases, ...entry.aliases])];
        if (qid) member.qid = qid;
        if (type === 'team') member.type = type;
      } else {
        archive.set(memberId, entry);
        added.push(entry);
      }
      edges.push({ s: memberId, rel: 'member_of', o: id, topic: domain });
    }
  }

  bank('soccer_la_liga_2026', '2026–27 La Liga', 'club in the 2026–27 La Liga season', 'soccer', 'team', 'https://www.laliga.com/en-ES/laliga-easports/standing', laLiga);
  bank('soccer_premier_league_2026', '2026–27 Premier League', 'club in the 2026–27 Premier League season', 'soccer', 'team', 'https://www.premierleague.com/en/news/4365156', premierLeague);
  bank('lol_worlds_champions', 'Worlds champions, 2011–2026', 'team that won League of Legends Worlds from 2011 through 2026', 'lol', 'concept', worlds, worldsChampions);
  bank('lol_worlds_finalists', 'Worlds finalists, 2011–2026', 'team that reached a League of Legends Worlds final from 2011 through 2026', 'lol', 'concept', worlds, worldsFinalists);
  bank('pop_animated_oscar_winners', 'Animated Feature Oscar winners, 2002–2026', 'film that won the Oscar for Best Animated Feature from 2002 through 2026', 'pop', 'film', academy, animatedWinners);
  bank('games_chess_pieces_and_rules', 'Chess pieces and rules', 'chess piece or special move', 'games', 'concept', 'https://handbook.fide.com/chapter/E012023', []);
  bank('food_coffee_drinks', 'Coffee drinks', 'coffee drink', 'food', 'concept', 'https://www.ncausa.org/About-Coffee', coffee, false);
  archive.get('food_coffee_drinks')!.wd = [{ p: 'P279', v: ['Q37756327'], closure: true }];

  bank('lol_playable_champions', 'League of Legends champions', 'playable champion in League of Legends', 'lol', 'concept',
    `https://ddragon.leagueoflegends.com/cdn/${champions.version}/data/en_US/champion.json`,
    champions.names.map((name) => [name]), true, 'playable champions in League of Legends');

  const primes = Array.from({ length: 98 }, (_, i) => i + 2).filter(
    (n) => !Array.from({ length: Math.floor(Math.sqrt(n)) - 1 }, (_, i) => i + 2).some((factor) => n % factor === 0),
  );
  bank('math_primes_under_100', 'Primes below 100', 'prime number below 100', 'math', 'concept',
    'https://oeis.org/A000040', primes.map((n) => [String(n)]), true, 'prime numbers below 100');
  bank('math_squares_under_200', 'Square numbers below 200', 'square number below 200', 'math', 'concept',
    'https://oeis.org/A000290', Array.from({ length: 15 }, (_, n) => [String(n * n)]), true, 'square numbers below 200');

  bank('weather_cloud_families', 'Cloud genera', 'cloud genus', 'weather', 'concept', 'https://cloudatlas.wmo.int/en/cloud-genera.html',
    ['Cirrocumulus', 'Altocumulus', 'Altostratus', 'Stratocumulus'].map((name) => [name]), true, 'cloud genera');
  bank('weather_measurements', 'Weather observations', 'quantity measured in a standard weather observation', 'weather', 'concept',
    'https://www.noaa.gov/education/resource-collections/weather-atmosphere/weather-observations',
    [['Temperature', 'Air temperature', 'weather_temperature'], ['Humidity', 'Relative humidity', 'weather_humidity'],
      ['Rainfall', 'Precipitation', 'weather_rainfall'], ['Air pressure', 'Atmospheric pressure', 'weather_air_pressure'],
      ['Wind speed', undefined, 'weather_wind_speed'], ['Wind direction', undefined, 'weather_wind_direction']],
    false, 'quantities measured in a standard weather observation');

  return { entities: added, edges };
}
