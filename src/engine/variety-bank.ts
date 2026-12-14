import countries from '../graph/data/open-countries.snapshot.json';
import acting from '../knowledge/acting.json';
import champions from '../knowledge/league-roles.json';
import type { Graph } from '../graph/graph';
import type { Domain, EType } from '../graph/schema';
import { EASY_CLUES } from './easy-clues';
import { key } from './normalize';
import type { Question } from './questions';

// Narrow, closed prompts. The clues are not a model's list of possible answers.
// Each answer already exists in the graph, with its aliases and onward links.
type Fact = [anchor: string, answer: string, family: string, prompt: string, explanation: string, easy?: boolean];
const facts: Fact[] = [
  ['solar_system','venus_planet','orbit','Between Mercury and Earth, which planet orbits the Sun?', 'Venus is the second planet from the Sun.', true],
  ['solar_system','mars_planet','orbit','Which planet orbits the Sun between Earth and Jupiter?', 'Mars is the fourth planet from the Sun.', true],
  ['jupiter_planet','saturn_planet','orbit','Moving outward from Jupiter, which is the next planet?', 'Saturn is the sixth planet from the Sun.'],
  ['saturn_planet','uranus_planet','orbit','Which planet orbits between Saturn and Neptune?', 'Uranus is the seventh planet from the Sun.'],
  ['solar_system','jupiter_planet','planet_feature','Which planet is home to the Great Red Spot?', 'The Great Red Spot is a giant storm in Jupiter’s atmosphere.', true],
  ['solar_system','earth','planet_feature','Which planet has a natural satellite usually called simply the Moon?', 'The Moon is Earth’s only natural satellite.', true],
  ['solar_system','uranus_planet','planet_feature','Which planet is the only one named after a Greek deity rather than a Roman deity or a word for the ground?', 'Uranus is named after the Greek sky god Ouranos.'],
  ['olympians','poseidon','myth_role','Which Greek god traditionally carries a trident and rules the sea?', 'Poseidon is the Greek god of the sea.', true],
  ['olympians','athena','myth_role','Which Greek goddess does the city of Athens traditionally take its name from?', 'In Greek mythology, Athena won patronage of Athens.', true],
  ['olympians','zeus','myth_role','Which Greek god traditionally rules Olympus and wields a thunderbolt?', 'Zeus is king of the Olympian gods.', true],
  ['poseidon','neptune_planet','myth_namesake','Which planet takes its name from the Roman counterpart of Poseidon?', 'Neptune is the Roman counterpart of Poseidon.'],
  ['zeus','jupiter_planet','myth_namesake','Which planet takes its name from the Roman counterpart of Zeus?', 'Jupiter is the Roman counterpart of Zeus.'],
  ['shakespeare','hamlet','opening_line','“To be, or not to be” is spoken in which Shakespeare play?', 'Hamlet speaks those words in Act 3, Scene 1.', true],
  ['shakespeare','romeo_and_juliet','plot','Which play is about lovers from the Montague and Capulet families?', 'Romeo is a Montague and Juliet is a Capulet.', true],
  ['homer','odyssey','plot','Which epic poem follows Odysseus on his journey home from Troy?', 'The Odyssey follows Odysseus’s return to Ithaca.', true],
  ['tolstoy','war_and_peace','plot','Which Tolstoy novel follows Pierre Bezukhov through the Napoleonic wars?', 'Pierre Bezukhov is a central character in War and Peace.'],
  ['kubrick','space_odyssey','plot','Which Stanley Kubrick film features the computer HAL 9000?', 'HAL 9000 is the computer aboard Discovery One in 2001: A Space Odyssey.'],
  ['spielberg','jaws','plot','Which Steven Spielberg film features a shark terrorizing Amity Island?', 'The fictional Amity Island is the setting of Jaws.', true],
  ['hitchcock','psycho','plot','In which Alfred Hitchcock film does Marion Crane stop at the Bates Motel?', 'Marion Crane stops at the Bates Motel in Psycho.'],
  ['nolan','inception','plot','Which Christopher Nolan film features a dream team led by Dom Cobb?', 'Dom Cobb leads the team in Inception.', true],
  ['nolan','interstellar','plot','Which Christopher Nolan film follows Cooper and the crew of the Endurance through a wormhole?', 'The Endurance carries Cooper’s crew in Interstellar.'],
  ['miyazaki','spirited_away','plot','Which Hayao Miyazaki film follows Chihiro into a bathhouse for spirits?', 'Chihiro works in the bathhouse in Spirited Away.'],
  ['miyazaki','totoro','plot','Which Hayao Miyazaki film follows sisters Satsuki and Mei as they meet a forest spirit?', 'Satsuki and Mei are the sisters in My Neighbor Totoro.'],
  ['paris','louvre','architecture_feature','Which Paris museum uses a glass pyramid as its main entrance?', 'The Louvre Pyramid marks the main entrance of the Louvre.', true],
  ['louvre','mona_lisa','art_identify','Which painting at the Louvre is also known as La Gioconda?', 'La Gioconda is another name for the Mona Lisa.', true],
  ['leonardo','mona_lisa','art_identify','Which Leonardo portrait is widely believed to depict Lisa Gherardini?', 'The Mona Lisa is widely identified as a portrait of Lisa Gherardini.'],
  ['greece','olympus','myth_place','Which Greek mountain was traditionally said to be the home of the Olympian gods?', 'Mount Olympus is the mythological home of the Olympians.', true],
  ['plato','socrates','philosophy_school','Which philosopher is the speaker in Plato’s account of a defense at a trial, the Apology?', 'Plato’s Apology presents Socrates’s defense at his trial.'],
  ['einstein','relativity','science_idea','Which theory explains why observers in motion can disagree about whether two separated events are simultaneous?', 'The relativity of simultaneity is part of special relativity.'],
  ['apple','iphone','product_launch','Which device first put Apple’s iOS, originally called iPhone OS, into consumers’ hands in 2007?', 'The first iPhone launched in 2007.', true],
  ['nintendo','games_the_legend_of_zelda','game_world','Which Nintendo series sends Link on adventures through the kingdom of Hyrule?', 'Hyrule is the primary setting of many games in The Legend of Zelda series.', true],
  ['nintendo','wd_Q4802838','game_world','Which Nintendo series features the Mushroom Kingdom and Bowser?', 'The Mushroom Kingdom and Bowser are recurring parts of Super Mario.', true],
  ['games_tetris','games_pac_man','arcade_rules','Which 1980 arcade game has four ghosts named Blinky, Pinky, Inky and Clyde?', 'Blinky, Pinky, Inky and Clyde are the four ghosts in Pac-Man.', true],
  ['games_pac_man','games_tetris','arcade_rules','In which classic puzzle game is clearing four lines at once named after the game itself?', 'Clearing four lines at once in Tetris is called a Tetris.', true],
  ['games_chess','games_knight','board_rules','In standard chess, which piece can legally make the first move besides a pawn?', 'Only the knights and pawns can move from the starting position.', true],
  ['games_chess','games_castling','board_rules','Which move in standard chess is written O-O on the kingside?', 'O-O is the standard notation for kingside castling in algebraic notation.'],
  ['sports_tennis','sports_wimbledon','sports_venue','Which Grand Slam tennis tournament is played at the All England Club?', 'Wimbledon is organized at the All England Lawn Tennis and Croquet Club.', true],
  ['sports_wimbledon','sports_tennis','sports_venue','In which sport is the Wimbledon Gentlemen’s Singles title contested?', 'It is a men’s singles tennis championship.', true],
  ['sports_basketball','sports_free_throw','sports_rule','What kind of shot accounts for every one-point score in standard basketball?', 'A made free throw is worth one point.', true],
  ['sports_baseball','sports_grand_slam','sports_rule','Which type of baseball home run scores the maximum four runs on one swing?', 'A grand slam brings the three runners and the batter home.', true],
  ['wd_Q8341','wd_Q93341','album_artist','Which trumpeter recorded the 1959 jazz album Kind of Blue?', 'Miles Davis led the recording of Kind of Blue.'],
  ['wd_Q93341','wd_Q283221','album_tracks','Which Miles Davis album opens with So What?', 'So What is the first piece on Kind of Blue.'],
  ['beatles','abbey_road','album_art','On which Beatles album cover are the four band members crossing a zebra crossing?', 'The group crosses Abbey Road on the cover of Abbey Road.', true],
  ['queen','wd_Q187745','song_structure','Which Queen song includes the line “Is this the real life?” in its opening?', 'Bohemian Rhapsody opens with that line.', true],
  ['pop_michael_jackson','wd_Q44320','album_tracks','Which Michael Jackson studio album contains both Beat It and Billie Jean?', 'Both tracks were released on Thriller.', true],
  ['pop_prince','wd_Q253004','album_tracks','Which Prince studio album opens with Let’s Go Crazy and closes with its title track?', 'The title track closes the Purple Rain album.'],
  ['food_coffee_drinks','food_cappuccino','drink_recipe','Which coffee drink gets its name from the Capuchin friars and traditionally has a thick cap of foam?', 'The cappuccino is distinguished from a latte by its thick foam.'],
  ['food_coffee_drinks','food_espresso','drink_recipe','What concentrated coffee is made by forcing hot water under pressure through finely ground beans?', 'Espresso is made by pushing pressurized hot water through ground coffee.', true],
  ['france','food_croissant','food_shape','Which flaky breakfast pastry has a French name that literally means crescent?', 'Croissant means crescent in French.', true],
  ['japan','food_sushi','food_recipe','Which Japanese dish is defined by seasoned vinegared rice rather than by raw fish?', 'Vinegared rice is the defining component of sushi.', true],
  ['french_revolution','paris','history_place','In which city was the Bastille stormed in July 1789?', 'The Bastille was a fortress and prison in Paris.', true],
  ['napoleon','battle_of_waterloo','history_event','At which 1815 battle was Napoleon defeated by armies led by Wellington and Blücher?', 'Napoleon’s final defeat was the Battle of Waterloo.', true],
  ['battle_of_waterloo','belgium','history_place','The battlefield of Waterloo lies in which present-day country?', 'Waterloo is in present-day Belgium.'],
  ['rome','colosseum','architecture_feature','Which ancient amphitheatre in Rome is also called the Flavian Amphitheatre?', 'The Colosseum was built under the Flavian dynasty.', true],
  ['paris','eiffel_tower','architecture_feature','Which iron landmark was built for the Paris Exposition of 1889?', 'The Eiffel Tower was built for the 1889 Paris exposition.', true],
  ['san_francisco','architecture_bank_goldengatebridge','architecture_feature','Which suspension bridge is painted International Orange and crosses the Golden Gate strait?', 'The Golden Gate Bridge crosses the strait at the entrance to San Francisco Bay.', true],
  ['mammals','cheetah','animal_feature','Which big cat is known for dark tear marks running down from its eyes?', 'Black tear marks are characteristic of cheetahs.', true],
  ['birds','emperor_penguin','animal_feature','Which penguin is the largest living penguin species?', 'The emperor penguin is the tallest and heaviest living penguin.', true],
  // Reasoning clues: the conditions point to one answer, and the reveal explains why.
  ['solar_system','venus_planet','reason_orbit','A planet has almost Earth’s size, but its dense atmosphere makes it hotter than Mercury. Which planet is it?', 'Venus’s dense atmosphere traps heat, keeping it hotter than the planet closest to the Sun.'],
  ['earth','wd_Q405','reason_orbit','An astronaut sees Earth’s phases change over weeks, but Earth stays in nearly the same place in the sky. Which natural satellite are they standing on?', 'The Moon is tidally locked to Earth. From most of its near side, Earth stays in roughly the same part of the sky.'],
  ['uranus_planet','neptune_planet','reason_orbit','Astronomers used irregularities in the orbit of Uranus to predict an unseen planet. Which planet did they find?', 'The predicted position led to Neptune’s observation in 1846.'],
  ['earth','heliocentrism','reason_model','Mars sometimes appears to move backward when Earth overtakes it in its faster orbit. What Sun-centered model explains this without Mars reversing course?', 'In the heliocentric model, Mars appears to reverse briefly because Earth passes it on an inner orbit.'],
  ['darwin','natural_selection','reason_evolution','A drought leaves only tough seeds. Birds with stronger beaks leave more offspring. What process can make strong beaks more common over generations?', 'A heritable trait that helps its carriers leave more offspring can become more common through natural selection.'],
  ['mammals','platypus','reason_classification','You discover an animal that produces milk but lays eggs. It has a duck-like bill and webbed feet. Which animal fits all four clues?', 'The platypus lays eggs but is a mammal and produces milk.'],
  ['math_primes_under_100','math_bank_ii','reason_number','The sum of two prime numbers is odd. Which prime must be one of the addends?', 'An odd sum needs one even addend, and 2 is the only even prime.'],
  ['games_chess','games_en_passant','reason_board','A white pawn on e5 takes a black pawn that has just moved from d7 to d5, but lands on d6. What rule makes the move legal?', 'En passant lets a pawn capture a pawn that has just passed through the capture square.'],
  ['games_chess','games_knight','reason_board','A chess piece starts on a dark square. No matter which legal move it makes, it ends one step farther along one axis and two along the other, and on the opposite color. Which piece is it?', 'The knight moves in an L and always changes square color.'],
];

const continent = new Map([['AF','africa'],['AS','asia'],['EU','europe'],['NA','north_america'],['OC','oceania'],['SA','south_america']]);
const symbols = ('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr ' +
  'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu ' +
  'Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr ' +
  'Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' ');
/** The maths answers are digits in the archive; players type words too. */
const NUMBER_WORDS: Record<string, string[]> = {
  0: ['zero'], 2: ['two'], 3: ['three'], 4: ['four'], 5: ['five'], 9: ['nine'], 13: ['thirteen'],
  25: ['twenty five'], 49: ['forty nine'], 64: ['sixty four'], 100: ['hundred', 'one hundred', 'a hundred'],
  144: ['one hundred and forty four', 'one hundred forty four'],
};
const banks = new WeakMap<Graph, Map<string, Question[]>>();

export function varietyBank(g: Graph): ReadonlyMap<string, Question[]> {
  const old = banks.get(g);
  if (old) return old;
  const bank = new Map<string, Question[]>();
  const find = (name: string, type: EType) => {
    const ids = (g.alias.get(key(name)) ?? []).filter((id) => g.entities.get(id)?.type === type);
    const exact = ids.filter((id) => key(g.entities.get(id)!.name) === key(name));
    return exact.length === 1 ? exact[0] : ids.length === 1 ? ids[0] : undefined;
  };
  const add = (subject: string, id: string, family: string, text: string, answers: string[], explanation: string,
    domain: Domain, base: number, easy = false, answerSource?: string) => {
    if (!g.entities.has(subject) || !answers.length || answers.some((a) => a === subject || !g.entities.has(a))) return;
    const q: Question = { id: `${subject}|extra_${family}|${id}`, subject, rel: `extra_${family}`,
      text, dir: answers.length > 1 ? 'inv' : 'edge', answers, closed: true, base, label: 'trivia',
      answerTypes: [...new Set(answers.map((a) => g.entities.get(a)!.type))], domain, explanation, easyVariety: easy,
      ...(answerSource && { answerSource }) };
    const list = bank.get(subject) ?? [];
    list.push(q);
    bank.set(subject, list);
  };
  for (const [anchor, answer, family, prompt, explanation, easy] of facts) {
    const domain = g.entities.get(anchor)?.domain;
    if (!domain) continue;
    add(anchor, answer, family, prompt, [answer], explanation, domain, easy ? 2.1 : 3.1, easy);
  }

  // Easy-only clues, one per anchor in a run so a topic's list rotates.
  for (const [domain, clues] of Object.entries(EASY_CLUES) as [Domain, (typeof EASY_CLUES)[Domain] & object][]) {
    for (const [i, [anchor, answer, text]] of clues.entries()) {
      if (!g.entities.has(answer)) continue;
      const before = bank.get(anchor)?.length ?? 0;
      add(anchor, `${domain}${i}`, `quiz_${anchor}`, text, [answer], `The answer is ${g.entities.get(answer)!.name}.`, domain, 2.1, true);
      const added = bank.get(anchor);
      if (!added || added.length === before) continue;
      const q = added[added.length - 1];
      q.easyOnly = true;
      const words = NUMBER_WORDS[g.entities.get(answer)!.name];
      if (words) q.answerAliases = words.map((name) => ({ name, id: answer }));
    }
  }

  // Only use names the bundled country catalog resolves unambiguously.
  for (const [code, name, , , region] of countries as [string, string, string, number, string, string][]) {
    if (code === 'XK') continue; // user-assigned, not ISO 3166-1
    const subject = continent.get(region);
    const answer = find(name, 'country') ?? (code === 'GB' ? 'uk' : undefined);
    if (!subject || !answer || (g.entities.get(answer)?.fame ?? 0) < 3) continue;
    add(subject, code, 'country_code', `Which country has the two-letter ISO code ${code}?`, [answer],
      `${code} is the ISO 3166-1 alpha-2 code for ${g.entities.get(answer)!.name}.`, 'geography', 3.35, false,
      'https://www.iso.org/iso-3166-country-codes.html');
    const capital = (g.out.get(answer) ?? []).filter(e => e.rel === 'capital');
    if (capital.length === 1) {
      const city = g.entities.get(capital[0].o)!;
      const country = g.entities.get(answer)!;
      if (key(city.name).includes(key(country.name))) continue;
      add(subject, code, 'map_capital', `Which country has ${city.name} as its capital and ${code} as its ISO code?`,
        [answer], `${city.name} is the capital of ${country.the ? 'the ' : ''}${country.name} (${code}).`,
        'geography', 2.95, city.fame === 5 && country.fame === 5, `https://www.geonames.org/countries/${code}/`);
    }
  }

  // The standard atomic-number order makes each answer unique. Period sets have
  // complete membership; skip a set if this graph is missing even one element.
  // The archive drops single-letter aliases to avoid collisions outside chemistry.
  const singles: Record<string, string> = {
    H: 'hydrogen', B: 'boron', C: 'carbon', N: 'nitrogen', O: 'oxygen', F: 'fluorine',
    P: 'phosphorus', S: 'sulfur', K: 'potassium', V: 'vanadium', W: 'tungsten',
    Y: 'yttrium', U: 'uranium', I: 'iodine',
  };
  const elements = symbols.map(symbol => find(singles[symbol] ?? symbol, 'element'));
  for (const [i, answer] of elements.entries()) {
    if (!answer || (g.entities.get(answer)?.fame ?? 0) < 3) continue;
    const z = i + 1;
    add('periodic_table', String(z), 'atomic_number', `Which chemical element has atomic number ${z}?`, [answer],
      `${g.entities.get(answer)!.name} has ${z} proton${z === 1 ? '' : 's'} in its nucleus.`,
      'science', z <= 20 ? 3.25 : 4.4, false, 'https://iupac.org/what-we-do/periodic-table-of-elements/');
  }
  const ends = [2,10,18,36,54,86,118];
  for (let i = 1; i < ends.length; i++) {
    const answers = elements.slice(ends[i - 1], ends[i]);
    if (answers.some((id) => !id)) continue;
    const period = i + 1;
    add('periodic_table', String(period), 'element_period', `Name an element in period ${period} of the periodic table.`,
      answers as string[], `Period ${period} contains atomic numbers ${ends[i - 1] + 1} through ${ends[i]}.`,
      'science', 4.15, false, 'https://iupac.org/what-we-do/periodic-table-of-elements/');
  }

  const iupac = 'https://iupac.org/what-we-do/periodic-table-of-elements/';
  for (const [label, list] of Object.entries({
    'an alkali metal': 'Li Na K Rb Cs Fr',
    'an alkaline earth metal': 'Be Mg Ca Sr Ba Ra',
    'a halogen': 'F Cl Br I At Ts',
    'a noble gas': 'He Ne Ar Kr Xe Rn Og',
    'an element in the carbon group': 'C Si Ge Sn Pb Fl',
    'an element in the nitrogen group': 'N P As Sb Bi Mc',
    'an element in the oxygen group': 'O S Se Te Po Lv',
  })) {
    const ids = list.split(' ').map(s => elements[symbols.indexOf(s)]);
    if (ids.every((id): id is string => !!id)) add('periodic_table', list.split(' ')[0], 'chem_group',
      `Name ${label}.`, ids, `The symbols in this group are ${list.split(' ').join(', ')}.`, 'science', 3.7, false, iupac);
  }

  for (const q of bank.get('periodic_table') ?? []) {
    q.answerAliases = q.answers.flatMap(id => {
      const name = symbols[elements.indexOf(id)];
      return name ? [{id, name}] : [];
    });
  }

  // Planet order and the two groups on either side of the main belt.
  const nasa = 'https://science.nasa.gov/solar-system/planets/';
  const planets = ['Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune'].map(n => find(n, 'planet'));
  if (planets.every((id): id is string => !!id)) {
    for (const [i, id] of planets.entries()) {
      const rank = ['first','second','third','fourth','fifth','sixth','seventh','eighth'][i];
      add('solar_system', String(i), 'orbit_order', `Which planet is ${rank} from the Sun?`, [id],
        `${g.entities.get(id)!.name} is the ${rank} planet from the Sun.`, 'space', 2.5, true, nasa);
    }
    add('solar_system', 'inner', 'planet_set', 'Name a rocky planet in our Solar System.', planets.slice(0,4),
      'Mercury, Venus, Earth and Mars have solid, rocky surfaces.', 'space', 2.3, true, nasa);
    add('solar_system', 'outer', 'planet_set', 'Name a planet beyond the asteroid belt in our Solar System.', planets.slice(4),
      'Jupiter, Saturn, Uranus and Neptune orbit beyond the main asteroid belt.', 'space', 2.3, true, nasa);
  }

  // Inverse links with two constraints, based on the existing complete tournament records.
  for (const edge of g.in.get('soccer_men_s_fifa_world_cup') ?? []) {
    if (edge.rel !== 'member_of') continue;
    const edition = edge.s;
    const year = g.entities.get(edition)!.name.match(/\d{4}/)?.[0];
    if (!year) continue;
    const players = (rel: string) => new Set((g.in.get(edition) ?? []).filter(e => e.rel === rel).map(e => e.s));
    const starters = players('started_at');
    const scorers = [...players('scored_at')].filter(id => starters.has(id));
    if (scorers.length >= 10) add(edition, year, 'cup_double',
      `Name a player who scored and made at least one start at the ${year} men’s World Cup.`,
      scorers, 'The goal and the start can come from different matches at the same tournament.',
      'soccer', +year < 1990 ? 5.2 : 4.1, false, 'https://github.com/openfootball/worldcup.json');
  }

  const league = 'lol_playable_champions';
  const riot = 'https://ddragon.leagueoflegends.com/cdn/16.23.1/data/en_US/champion.json';
  const roster = new Map((g.in.get(league) ?? []).filter(e => e.rel === 'member_of').map(e => [key(g.entities.get(e.s)!.name), e.s]));
  const roles = new Map<string, string[]>();
  for (const [name, title, ...tags] of champions) {
    const id = roster.get(key(name));
    if (!id) continue;
    add(league, id, 'champion_title', `Which League of Legends champion has the title “${title}”?`,
      [id], `Riot lists ${name} as “${title}”.`, 'lol', 3.75, false, riot);
    for (const tag of tags) {
      const list = roles.get(tag) ?? [];
      list.push(id);
      roles.set(tag, list);
    }
  }
  if (roster.size === champions.length) for (const [tag, ids] of roles) {
    add(league, tag, 'champion_class', `Name a League of Legends champion with Riot’s ${tag} tag in patch 16.23.`,
      ids, 'Either of the two class tags listed by Riot counts.', 'lol', 3.4, true, riot);
  }

  const nominations = acting as [number, string, string, string, string, string, number][];
  const ceremony = (year: number) => `https://www.oscars.org/oscars/ceremonies/${year}`;
  const classes = new Map<string, typeof nominations>();
  for (const row of nominations) {
    const [year, category, person, name, film, role, won] = row;
    const group = year + category;
    const list = classes.get(group) ?? [];
    list.push(row);
    classes.set(group, list);
    const title = find(film, 'film');
    // A remake with the same title can have a different cast. Only anchor to
    // a film when its cast independently confirms the performer.
    const anchor = title && g.out.get(title)?.some(e => e.o === person && e.rel === 'starring') ? title : 'kg_actor';
    if (key(role).includes(key(name)) || key(film).includes(key(name))) continue;
    add(anchor, `${year}-${person}-${category}`, 'oscar_role',
      `Who ${won ? 'won' : 'was nominated for'} Best ${category} at the ${year} Oscars for playing ${role} in *${film}*?`,
      [person], `${name} ${won ? 'won' : 'was nominated for'} Best ${category} for *${film}* at the ${year} ceremony.`,
      'film', won ? 3.2 : 4.4, false, ceremony(year));
  }
  for (const [group, rows] of classes) {
    const [year, category] = rows[0];
    if (rows.length !== 5) continue;
    add('kg_actor', group, 'oscar_list', `Name a nominee for Best ${category} at the ${year} Oscars.`,
      rows.map(r => r[2]), rows.map(r => `${r[3]} — *${r[4]}*${r[6] ? ' (winner)' : ''}`).join(' · '),
      'film', 4.8, false, ceremony(year));
  }
  for (const category of new Set(nominations.map(r => r[1]))) {
    const winners = nominations.filter(r => r[1] === category && r[6]);
    add('kg_actor', category, 'oscar_win', `Name a winner of Best ${category} at the Oscars from 1995 through 2026.`,
      [...new Set(winners.map(r => r[2]))], 'The dates refer to the Oscar ceremonies, including both endpoints.',
      'film', 3.1, true, 'https://awardsdatabase.oscars.org/');
  }

  banks.set(g, bank);
  return bank;
}
