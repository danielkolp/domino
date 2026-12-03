import { key } from '../../engine/normalize';
import { entities } from '../dsl';
import type { DataModule, Domain, Edge, EType, Entity } from '../schema';

type Entry = [name: string, aliases?: string, knownId?: string, wikidataId?: string];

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
  ['Toy Story 4', 'Toy Story IV'], ['Soul'], ['Encanto'], ['Guillermo del Toro’s Pinocchio', 'Pinocchio 2022|GDT Pinocchio'],
  ['The Boy and the Heron', 'Boy and the Heron|Kimitachi wa Dō Ikiru ka'], ['Flow', 'Straume'], ['KPop Demon Hunters'],
];

const coffee: Entry[] = [
  ['Café au lait', 'Cafe au lait'], ['Café con leche', 'Cafe con leche'], ['Café cubano', 'Cuban coffee|Cafecito'],
  ['Café bombón', 'Cafe bombon|Bombon'], ['Doppio', 'Double espresso'], ['Lungo', 'Long espresso'],
  ['Red eye', 'Red-eye coffee'], ['Espresso con panna', 'Con panna'],
  ['Espresso tonic', 'Coffee tonic'], ['Nitro cold brew', 'Nitro coffee'], ['Vietnamese iced coffee', 'Ca phe sua da'],
  ['Greek frappé', 'Greek frappe|Frappé|Frappe'], ['Dalgona coffee', 'Whipped coffee'], ['Yuenyeung', 'Yin yeung|Yuanyang'],
];

// Famous landmarks, so the archive (and the daily, which never looks things up live)
// knows the obvious answers. The live check accepts any other notable structure.
const landmarks: Entry[] = [
  ['Great Wall of China', 'Great Wall|The Great Wall|Great Wall of China', undefined, 'Q12501'],
  ['CN Tower', 'Canadian National Tower', undefined, 'Q134883'],
  ['Chichen Itza', 'Chichén Itzá|Chichen-Itza', undefined, 'Q5859'],
  ['Machu Picchu'], ['Petra', 'Al-Khazneh|Treasury at Petra'],
  ['Christ the Redeemer', 'Cristo Redentor|Christ the Redeemer statue'],
  ['Leaning Tower of Pisa', 'Tower of Pisa|Leaning Tower|Pisa Tower'],
  ['Burj Khalifa', 'Burj Dubai'], ['Golden Gate Bridge', 'Golden Gate'],
  ['Acropolis of Athens', 'Acropolis'], ['Moscow Kremlin', 'Kremlin|The Kremlin'],
  ['Notre-Dame de Paris', 'Notre Dame|Notre-Dame|Notre Dame Cathedral|Notre-Dame Cathedral'],
  ['Arc de Triomphe', 'Arc de Triomphe de l’Étoile|Arc de Triomphe de l\'Etoile'],
  ['Tower Bridge'], ['Angkor Wat', 'Angkor'], ['Space Needle'],
  ['Neuschwanstein Castle', 'Neuschwanstein|Schloss Neuschwanstein'],
  ['Great Pyramid of Giza', 'Pyramids of Giza|Giza pyramids|Great Pyramid|Pyramid of Khufu|Pyramids|Egyptian pyramids'],
  ['Great Sphinx of Giza', 'Sphinx|Great Sphinx|The Sphinx'],
  ['Petronas Towers', 'Petronas Twin Towers'], ['Tokyo Tower'],
  ['Moai', 'Easter Island statues|Easter Island heads'],
  ['Lincoln Memorial'], ['Washington Monument'], ['White House', 'The White House'],
  ['United States Capitol', 'US Capitol|U.S. Capitol|Capitol Building|Capitol'],
  ['London Eye', 'Millennium Wheel'], ['Gateway Arch', 'St. Louis Arch'], ['Hoover Dam'],
  ['One World Trade Center', 'Freedom Tower|1 WTC|One WTC'], ['Atomium'], ['Taipei 101'],
  ['The Shard', 'Shard|Shard London Bridge'], ['Westminster Abbey'],
  ['Cologne Cathedral', 'Kölner Dom|Koelner Dom|Cologne Dom'],
  ['Saint Basil’s Cathedral', 'St. Basil\'s Cathedral|St Basil\'s Cathedral|Saint Basil\'s Cathedral|St. Basil\'s|Saint Basil\'s'],
  ['Golden Temple', 'Harmandir Sahib'], ['Lotus Temple'], ['Potala Palace'], ['Shwedagon Pagoda'],
  ['Mont-Saint-Michel', 'Mont Saint Michel|Mont St Michel'], ['Charles Bridge'], ['Trevi Fountain'],
  ['Hollywood Sign'], ['Chrysler Building'], ['Willis Tower', 'Sears Tower'],
  ['Gateway of India'], ['Qutb Minar', 'Qutub Minar|Qutab Minar'], ['India Gate'],
  ['Blue Mosque', 'Sultan Ahmed Mosque'], ['Sheikh Zayed Grand Mosque', 'Sheikh Zayed Mosque'],
  ['Abu Simbel', 'Abu Simbel temples'], ['Karnak', 'Karnak Temple|Karnak temple complex'],
  ['Teotihuacan', 'Teotihuacán'], ['Tikal'], ['Berlin Wall'], ['Reichstag building', 'Reichstag'],
  ['Hadrian’s Wall', 'Hadrian\'s Wall|Hadrians Wall'],
  ['Sydney Harbour Bridge', 'Sydney Harbor Bridge'], ['Brooklyn Bridge'],
  ['Milan Cathedral', 'Duomo di Milano|Milan Duomo'],
  ['Florence Cathedral', 'Duomo|Il Duomo|Florence Duomo|Santa Maria del Fiore'],
  ['St Paul’s Cathedral', 'St Paul\'s Cathedral|St. Paul\'s Cathedral|Saint Paul\'s Cathedral'],
  ['Kinkaku-ji', 'Golden Pavilion|Kinkakuji'], ['Himeji Castle'], ['Wat Arun'], ['Prambanan'],
  ['Kaaba', 'Ka\'bah|Kabah'], ['Dome of the Rock'], ['Western Wall', 'Wailing Wall|Kotel'],
  ['Galata Tower'], ['Manneken Pis'], ['Sacré-Cœur', 'Sacre Coeur|Sacré-Cœur Basilica|Sacre-Coeur'],
  ['Winter Palace'], ['Prague Castle'], ['Schönbrunn Palace', 'Schonbrunn Palace|Schoenbrunn Palace|Schönbrunn'],
  ['Rialto Bridge'], ['St Mark’s Basilica', 'St Mark\'s Basilica|St. Mark\'s Basilica|San Marco Basilica'],
  ['Doge’s Palace', 'Doge\'s Palace|Palazzo Ducale'], ['Mosque–Cathedral of Córdoba', 'Mezquita|Great Mosque of Cordoba|Cordoba Mosque'],
  ['Belém Tower', 'Belem Tower|Torre de Belém'], ['The Alamo', 'Alamo|Alamo Mission'], ['Independence Hall'],
  ['Stonehenge', undefined, undefined, 'Q39671'], ['Tower of London', undefined, undefined, 'Q62378'],
  ['Buckingham Palace', undefined, undefined, 'Q42182'], ['Forbidden City', 'Palace Museum', undefined, 'Q80290'],
  ['Mount Rushmore', 'Mount Rushmore National Memorial', undefined, 'Q83497'],
  ['Palace of Versailles', 'Versailles|Château de Versailles|Chateau de Versailles', undefined, 'Q2946'],
  ['Terracotta Army', 'Terracotta Warriors|Terra Cotta Army', undefined, 'Q47672'],
  ['Edinburgh Castle', undefined, undefined, 'Q212065'], ['Windsor Castle', undefined, undefined, 'Q42646'],
  ['Big Ben', 'Elizabeth Tower', undefined, 'Q41225'],
  ['Marina Bay Sands', undefined, undefined, 'Q548679'], ['Burj Al Arab', undefined, undefined, 'Q62939'],
  ['Statue of Liberty', undefined, 'statue_of_liberty'], ['Empire State Building', undefined, 'empire_state'],
  ['Brandenburg Gate', undefined, 'brandenburg_gate'], ['St. Peter’s Basilica', undefined, 'st_peters'],
];

// Common first names (US Social Security and UK ONS top lists, plus common short forms).
// The live check accepts any other given name Wikidata records for the sex.
const maleNames: Entry[] = [
  ['Mohammed', 'Muhammad|Mohammad|Mohamed'], ['José', 'Jose'],
  ['James'], ['John'], ['Robert'], ['Michael'], ['William'], ['David'], ['Richard'], ['Joseph'], ['Thomas'],
  ['Charles'], ['Christopher'], ['Daniel'], ['Matthew'], ['Anthony'], ['Mark'], ['Donald'], ['Steven'],
  ['Paul'], ['Andrew'], ['Joshua'], ['Kenneth'], ['Kevin'], ['Brian'], ['George'], ['Timothy'], ['Ronald'],
  ['Edward'], ['Jason'], ['Jeffrey'], ['Ryan'], ['Jacob'], ['Gary'], ['Nicholas'], ['Eric'], ['Jonathan'],
  ['Stephen'], ['Larry'], ['Justin'], ['Scott'], ['Brandon'], ['Benjamin'], ['Samuel'], ['Gregory'],
  ['Alexander'], ['Frank'], ['Patrick'], ['Raymond'], ['Jack'], ['Dennis'], ['Jerry'], ['Tyler'], ['Aaron'],
  ['Adam'], ['Nathan'], ['Henry'], ['Douglas'], ['Zachary'], ['Peter'], ['Kyle'], ['Ethan'], ['Walter'],
  ['Noah'], ['Jeremy'], ['Christian'], ['Keith'], ['Roger'], ['Terry'], ['Gerald'], ['Harold'], ['Sean'],
  ['Austin'], ['Carl'], ['Arthur'], ['Lawrence'], ['Dylan'], ['Jesse'], ['Jordan'], ['Bryan'], ['Billy'],
  ['Bruce'], ['Gabriel'], ['Logan'], ['Albert'], ['Willie'], ['Alan'], ['Juan'], ['Wayne'], ['Elijah'],
  ['Randy'], ['Roy'], ['Vincent'], ['Ralph'], ['Eugene'], ['Russell'], ['Bobby'], ['Mason'], ['Philip'],
  ['Louis'], ['Liam'], ['Oliver'], ['Lucas'], ['Leo'], ['Oscar'], ['Harry'], ['Charlie'], ['Freddie'],
  ['Alfie'], ['Archie'], ['Theo'], ['Isaac'], ['Max'], ['Luke'], ['Owen'], ['Caleb'], ['Hunter'], ['Connor'],
  ['Ian'], ['Simon'], ['Martin'], ['Neil'], ['Graham'], ['Colin'], ['Stuart'], ['Craig'], ['Lee'], ['Dean'],
  ['Carlos'], ['Luis'], ['Miguel'], ['Antonio'], ['Ali', 'Aly'], ['Ahmed', 'Ahmad'], ['Hugo'], ['Felix'],
  ['Sebastian'], ['Elliot'], ['Joel'], ['Toby'], ['Finn'], ['Jake'], ['Josh'], ['Tom'], ['Ben'], ['Sam'],
  ['Nick'], ['Matt'], ['Mike'], ['Dave'], ['Steve'], ['Tony'], ['Chris'], ['Joe'], ['Bob'], ['Jim'],
  ['Bill'],
];

const femaleNames: Entry[] = [
  ['Mary'], ['Patricia'], ['Jennifer'], ['Linda'], ['Elizabeth'], ['Barbara'], ['Susan'], ['Jessica'],
  ['Sarah'], ['Karen'], ['Lisa'], ['Nancy'], ['Betty'], ['Margaret'], ['Sandra'], ['Ashley'], ['Kimberly'],
  ['Emily'], ['Donna'], ['Michelle'], ['Carol'], ['Amanda'], ['Dorothy'], ['Melissa'], ['Deborah'],
  ['Stephanie'], ['Rebecca'], ['Sharon'], ['Laura'], ['Cynthia'], ['Kathleen'], ['Amy'], ['Angela'],
  ['Shirley'], ['Anna'], ['Brenda'], ['Pamela'], ['Emma'], ['Nicole'], ['Helen'], ['Samantha'],
  ['Katherine'], ['Christine'], ['Debra'], ['Rachel'], ['Carolyn'], ['Janet'], ['Catherine'], ['Maria'],
  ['Heather'], ['Diane'], ['Ruth'], ['Julie'], ['Olivia'], ['Joyce'], ['Virginia'], ['Victoria'], ['Kelly'],
  ['Lauren'], ['Christina'], ['Joan'], ['Evelyn'], ['Judith'], ['Megan'], ['Andrea'], ['Cheryl'], ['Hannah'],
  ['Jacqueline'], ['Martha'], ['Gloria'], ['Teresa'], ['Ann'], ['Sara'], ['Madison'], ['Frances'],
  ['Kathryn'], ['Janice'], ['Jean'], ['Abigail'], ['Alice'], ['Judy'], ['Sophia'], ['Grace'], ['Denise'],
  ['Amber'], ['Doris'], ['Marilyn'], ['Danielle'], ['Beverly'], ['Isabella'], ['Theresa'], ['Diana'],
  ['Natalie'], ['Brittany'], ['Charlotte'], ['Marie'], ['Kayla'], ['Alexis'], ['Lori'], ['Amelia'], ['Ava'],
  ['Mia'], ['Isla'], ['Ella'], ['Lily'], ['Chloe'], ['Zoe'], ['Ruby'], ['Freya'], ['Poppy'], ['Evie'],
  ['Harper'], ['Ellie'], ['Sophie'], ['Lucy'], ['Holly'], ['Jade'], ['Kate'], ['Claire'], ['Fatima'],
  ['Aisha'], ['Sofia'], ['Lucia'], ['Elena'], ['Carmen'], ['Rose'], ['Jane'], ['Eva'], ['Nora'], ['Leah'],
  ['Layla'], ['Stella'], ['Hazel'], ['Violet'], ['Aria'], ['Luna'], ['Scarlett'], ['Penelope'], ['Maya'],
  ['Naomi'], ['Emilia'], ['Ivy'], ['Willow'], ['Jasmine'], ['Daisy'], ['Molly'], ['Katie'], ['Jenny'],
  ['Jessie'], ['Liz'], ['Beth'], ['Kim'], ['Sue'], ['Pam'], ['Meg'],
];

const academy = 'https://awardsdatabase.oscars.org/';
const worlds = 'https://lolesports.com/en-US/tournament/115660540725177488/stage/115660540725570707';

export function answerBanks(curated: DataModule[]): DataModule {
  const archive = new Map(curated.flatMap((m) => m.entities).map((e) => [e.id, e]));
  const added: Entity[] = [];
  const edges: Edge[] = [];

  /** `standalone` banks (first names) never merge into same-named archive entities ("Jordan" the country). */
  function bank(id: string, name: string, noun: string, domain: Domain, type: EType, source: string, entries: Entry[], complete = true, standalone = false) {
    const hub = archive.get(id);
    if (hub) Object.assign(hub, { complete, answerSource: source });
    else added.push(...entities(domain, [[id, name, 'hub', 5, { noun, complete, answerSource: source }]]));
    for (const [label, aliases, knownId, wikidataId] of entries) {
      const matching = standalone ? [] : [...archive.values()].filter((e) => e.type === type && key(e.name) === key(label));
      const member = knownId ? archive.get(knownId) : matching.length === 1 ? matching[0] : undefined;
      if (knownId && !member) throw new Error(`Unknown answer bank entity: ${knownId}`);
      const memberId = member?.id ?? (standalone ? `${id}_${key(label)}` : `${domain}_bank_${key(label)}`);
      const [entry] = entities(domain, [[memberId, label, type, 4, { a: aliases, wikidataId }]]);
      if (member) {
        member.aliases = [...new Set([...member.aliases, ...entry.aliases])];
        if (wikidataId) Object.assign(member, { wikidataId, type });
      } else {
        archive.set(memberId, entry);
        added.push(entry);
      }
      edges.push({ s: memberId, rel: 'member_of', o: id, topic: domain });
    }
  }

  bank('soccer_la_liga_2026', '2026–27 La Liga', 'club in the 2026–27 La Liga season', 'soccer', 'org', 'https://www.laliga.com/en-ES/laliga-easports/standing', laLiga);
  bank('soccer_premier_league_2026', '2026–27 Premier League', 'club in the 2026–27 Premier League season', 'soccer', 'org', 'https://www.premierleague.com/en/news/4365156', premierLeague);
  bank('lol_worlds_champions', 'Worlds champions, 2011–2026', 'team that won League of Legends Worlds from 2011 through 2026', 'lol', 'concept', worlds, worldsChampions);
  bank('lol_worlds_finalists', 'Worlds finalists, 2011–2026', 'team that reached a League of Legends Worlds final from 2011 through 2026', 'lol', 'concept', worlds, worldsFinalists);
  bank('pop_animated_oscar_winners', 'Animated Feature Oscar winners, 2002–2026', 'film that won the Oscar for Best Animated Feature from 2002 through 2026', 'pop', 'film', academy, animatedWinners);
  bank('games_chess_pieces_and_rules', 'Chess pieces and rules', 'chess piece or special move', 'games', 'concept', 'https://handbook.fide.com/chapter/E012023', []);
  bank('architecture_landmark_buildings_and_monuments', 'Landmark buildings and monuments', 'landmark building or monument', 'architecture', 'building', 'https://whc.unesco.org/en/list/', landmarks, false);
  bank('language_male_names', 'Common male first names', 'common male first name', 'language', 'concept', 'https://www.ssa.gov/oact/babynames/', maleNames, false, true);
  bank('language_female_names', 'Common female first names', 'common female first name', 'language', 'concept', 'https://www.ssa.gov/oact/babynames/', femaleNames, false, true);
  bank('food_coffee_drinks', 'Coffee drinks', 'coffee drink', 'food', 'concept', 'https://www.ncausa.org/About-Coffee', coffee, false);

  return { entities: added, edges };
}
