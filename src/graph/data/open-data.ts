import { key, words } from '../../engine/normalize';
import { entities, module, type Row } from '../dsl';
import type { DataModule, Domain, Edge, Entity, EType } from '../schema';
import cities from './open-cities.snapshot.json';
import countries from './open-countries.snapshot.json';
import laureates from './open-laureates.snapshot.json';
import football from './open-worldcup.snapshot.json';

type CityRow = [number, string, string, string, number, number];
type CountryRow = [string, string, string, number, string, string];
type LaureateRow = [string, string, number, string, string, string, string[]];
type WorldCupRow = [number, string[], string[]];

const continents: Record<string, string> = {
  AF: 'africa', AS: 'asia', EU: 'europe', NA: 'north_america', OC: 'oceania', SA: 'south_america',
};
const awards: Record<string, string> = {
  physics: 'nobel_physics', chemistry: 'nobel_chemistry', medicine: 'nobel_medicine',
  literature: 'nobel_literature', peace: 'nobel_peace', economics: 'nobel_economics',
};
const footballNames: Record<string, string> = {
  'Diego Armando Maradona': 'Diego Maradona',
  'Edson Arantes do Nascimento': 'Pelé',
};

export function openDataModule(existing: DataModule[]): DataModule {
  const imported: Entity[] = [];
  const edges: Edge[] = [];
  const all = existing.flatMap((part) => part.entities);
  const knownEdges = existing.flatMap((part) => part.edges);
  const edgeKeys = new Set(knownEdges.map(({ s, rel, o }) => `${s}|${rel}|${o}`));
  const byName = new Map<string, Entity[]>();
  const byAlias = new Map<string, Entity[]>();
  const register = (entity: Entity) => {
    for (const [index, names] of [[byName, [entity.name]], [byAlias, entity.aliases]] as const) {
      for (const name of new Set(names.map(key))) {
        const list = index.get(name) ?? [];
        list.push(entity);
        index.set(name, list);
      }
    }
  };
  all.forEach(register);
  const find = (name: string, type: EType, scope: (entity: Entity) => boolean = () => true) => {
    const term = key(name);
    const eligible = (entity: Entity) => entity.type === type && scope(entity);
    const named = byName.get(term)?.filter(eligible) ?? [];
    if (named.length) return named.length === 1 ? named[0] : undefined;
    const aliases = byAlias.get(term)?.filter(eligible) ?? [];
    return aliases.length === 1 ? aliases[0] : undefined;
  };
  const add = (domain: Domain, row: Row) => {
    const [entity] = entities(domain, [row]);
    register(entity);
    imported.push(entity);
    return entity;
  };
  const link = (s: string, rel: string, o: string) => {
    const id = `${s}|${rel}|${o}`;
    if (s === o || edgeKeys.has(id)) return;
    edgeKeys.add(id);
    edges.push({ s, rel, o });
  };

  const countryByCode = new Map<string, Entity>();
  const hasCapital = new Set<string>();
  const cityCountry = new Map<string, string>();
  for (const { s, rel, o } of knownEdges) {
    if (rel === 'capital') {
      cityCountry.set(o, s);
      hasCapital.add(s);
    }
    if (rel === 'city_in') cityCountry.set(s, o);
  }

  const countryRows = countries as unknown as CountryRow[];
  const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
  for (const [iso, name, , population, continent] of countryRows) {
    const standard = countryNames.of(iso) ?? name;
    const country = find(name, 'country') ?? find(standard, 'country') ??
      add('geography', [`geo_country_${iso.toLowerCase()}`, name, 'country', population > 20_000_000 ? 3 : 2,
        { a: standard !== name ? standard : undefined, t: 'open:official_language' }]);
    countryByCode.set(iso, country);
    // Keep curated treatment of transcontinental countries.
    if (!all.includes(country) && continents[continent]) link(country.id, 'in_continent', continents[continent]);
  }

  const capitals = new Map(countryRows.map(([iso, , capital]) => [iso, key(capital)]));
  const cityRows = (cities as unknown as CityRow[]).slice().sort((a, b) => b[4] - a[4]);
  for (const [id, name, ascii, iso, population, isCapital] of cityRows) {
    const country = countryByCode.get(iso);
    if (!country) continue;
    const inCountry = (entity: Entity) => cityCountry.get(entity.id) === country.id;
    const city = find(name, 'city', inCountry) ?? (ascii ? find(ascii, 'city', inCountry) : undefined) ??
      add('geography', [`geo_city_${id}`, name, 'city', population >= 1_000_000 ? 4 : population >= 200_000 ? 3 : 2,
        { a: ascii || undefined }]);
    cityCountry.set(city.id, country.id);
    link(city.id, 'city_in', country.id);
    if (isCapital && capitals.get(iso) === key(name) && !hasCapital.has(country.id)) {
      link(country.id, 'capital', city.id);
      hasCapital.add(country.id);
    }
  }
  for (const [iso, , , , , neighbours] of countryRows) {
    for (const code of neighbours.split(',')) {
      const neighbour = countryByCode.get(code);
      if (neighbour) link(countryByCode.get(iso)!.id, 'borders', neighbour.id);
    }
  }
  link('canada', 'borders', 'denmark');

  add('history', ['nobel_peace', 'Nobel Peace Prize', 'hub', 5, { the: true }]);
  add('history', ['nobel_economics', 'Nobel Memorial Prize in Economic Sciences', 'hub', 4,
    { the: true, a: 'Economics Nobel|Nobel Prize in Economics' }]);
  const knownBirths = new Set(knownEdges.filter(({ rel }) => rel === 'born_city' || rel === 'born_country').map(({ s }) => s));
  for (const [id, name, organisation, iso, bornCountry, bornCity, categories] of laureates as unknown as LaureateRow[]) {
    if (!name || !categories.some((category) => awards[category])) continue;
    const type = organisation ? 'org' : 'person';
    const domain = categories.includes('literature') ? 'literature' : organisation || categories.includes('peace') ? 'history' : 'science';
    const person = find(name, type) ?? add(domain, [`nobel_laureate_${id}`, name, type, 3]);
    for (const category of categories) {
      if (awards[category]) link(person.id, 'won', awards[category]);
    }
    const country = countryByCode.get(iso);
    if (type === 'person' && country && bornCity && !bornCity.includes('(') && !knownBirths.has(person.id) &&
      find(bornCountry, 'country')?.id === country.id) {
      const city = find(bornCity, 'city', (entity) => cityCountry.get(entity.id) === country.id);
      if (city) link(person.id, 'born_city', city.id);
    }
  }

  const allPlayers = new Map<string, Entity>();
  for (const [year, goals, starters] of football as unknown as WorldCupRow[]) {
    if (!goals.length && !starters.length) continue;
    const editionName = `${year} World Cup`;
    const edition = find(editionName, 'concept') ?? add('soccer', [`soccer_world_cup_${year}`, editionName, 'concept', 4,
      { a: `${year} FIFA World Cup|${year}` }]);
    for (const [relation, names] of [['started_at', starters], ['scored_at', goals]] as const) {
      for (const input of names) {
        const name = footballNames[input] ?? input;
        const normalized = key(name);
        if (!normalized) continue;
        const inFootball = (entity: Entity) => entity.domain === 'soccer' || entity.domain === 'sports';
        const known = find(name, 'person', inFootball) ?? find(name, 'concept', inFootball);
        // Keep unknown mononyms and abbreviated names local to their edition.
        const local = words(name).length < 2 || /^[\p{L}]\./u.test(name);
        const id = `worldcup_player_${local ? `${year}_` : ''}${normalized}`;
        const player = (known && (!local || !known.id.startsWith('worldcup_player_'))) ? known :
          allPlayers.get(id) ?? add('soccer', [id, name, 'person', 3, { a: name !== input ? input : undefined }]);
        allPlayers.set(id, player);
        link(player.id, relation, edition.id);
      }
    }
  }
  return module(imported, edges);
}
