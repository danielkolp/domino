import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const directory = process.argv[2];
if (!directory) throw new Error('Pass the directory containing the extracted public datasets.');
const read = (path: string) => readFileSync(join(directory, path), 'utf8');

// UN members and observers. Dependent territories are not treated as sovereign countries.
const countries = new Set(('AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW').split(' '));
const countryRows = read('countryInfo.txt').split(/\r?\n/).filter((line) => line && !line.startsWith('#'))
  .map((line) => line.split('\t'))
  .filter((row) => countries.has(row[0]))
  .map(([iso, , , , name, capital, , population, continent, , , , , , , , , neighbours]) =>
    [iso, name, capital, Number(population), continent, neighbours] as const);

// Use cities proper and seats of administration. Exclude suburbs and historical/abandoned places.
const cityRows = read('cities/cities15000.txt').split(/\r?\n/).filter(Boolean)
  .map((line) => line.split('\t'))
  .filter((row) => countries.has(row[8]) && /^(PPL|PPLC|PPLA[1-5]?)$/.test(row[7]))
  .map(([id, name, ascii, , , , , code, iso, , , , , , population]) =>
    [Number(id), name, ascii === name ? '' : ascii, iso, Number(population), code === 'PPLC' ? 1 : 0] as const);

interface Laureate {
  id: string;
  firstname: string;
  surname?: string;
  gender: string;
  bornCountryCode?: string;
  bornCountry?: string;
  bornCity?: string;
  prizes: { category: string; year: string }[];
}
const laureates = (JSON.parse(read('nobel.json')).laureates as Laureate[])
  .map(({ id, firstname, surname, gender, bornCountryCode, bornCountry, bornCity, prizes }) =>
    [id, [firstname, surname].filter(Boolean).join(' '), gender === 'org' ? 1 : 0,
      bornCountryCode ?? '', bornCountry ?? '', bornCity ?? '',
      [...new Set(prizes.filter((prize) => Number(prize.year) <= 2025).map((prize) => prize.category))]]);

interface Match {
  goals1?: { name: string; owngoal?: boolean }[];
  goals2?: { name: string; owngoal?: boolean }[];
  lineup?: { starter?: { name: string }[] }[];
}
const editions = [1930, 1934, 1938, 1950, 1954, 1958, 1962, 1966, 1970, 1974, 1978, 1982, 1986, 1990,
  1994, 1998, 2002, 2006, 2010, 2014, 2018, 2022, 2026];
const playerName = (name: string) => name.trim().normalize('NFC').replace(/\p{L}+/gu, (word) =>
  word === word.toUpperCase() && word.length > 2 ? word[0] + word.slice(1).toLowerCase() : word);
const football = editions.map((year) => {
  const data = JSON.parse(read(`football/worldcup.json-master/${year}/worldcup-full.json`)) as { matches: Match[] };
  const goals = data.matches.flatMap((match) => [...(match.goals1 ?? []), ...(match.goals2 ?? [])])
    .filter((goal) => goal.name && !goal.owngoal)
    .map((goal) => playerName(goal.name));
  const starters = data.matches.flatMap((match) => match.lineup ?? [])
    .flatMap((lineup) => lineup.starter ?? [])
    .map((player) => playerName(player.name)).filter(Boolean);
  return [year, [...new Set(goals)].sort(), [...new Set(starters)].sort()];
});

function writeRows(name: string, rows: unknown[]) {
  writeFileSync(`src/graph/data/${name}.snapshot.json`, `[\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]\n`);
}

writeRows('open-countries', countryRows);
writeRows('open-cities', cityRows);
writeRows('open-laureates', laureates);
writeRows('open-worldcup', football);
console.log(`${countryRows.length} countries, ${cityRows.length} cities, ${laureates.length} laureates, ${football.length} World Cup editions`);
