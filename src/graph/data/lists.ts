import { key } from '../../engine/normalize';
import type { DataModule, Domain, Edge, Entity, EType } from '../schema';

/**
 * Finite, officially defined sets: the only lists whose completeness is certain.
 *
 * Each one is a `complete` hub, so "Name a US state." is *closed*: every state is accepted,
 * and an archive entity that is not a state is provably wrong. Members that already exist in
 * the archive (continents, elements …) are linked rather than duplicated.
 *
 * `near` lists tempting non-members that get a free retry instead of ending the run.
 * Counts are asserted in tests/answers.gold.test.ts against the official numbers.
 */

interface ListSpec {
  id: string;
  noun: string;
  plural: string;
  domain: Domain;
  type: EType;
  /** Official number of members (asserted in the tests). */
  count: number;
  names: string[];
  /** alias lists keyed by member name */
  aliases?: Record<string, string>;
  near?: string[];
  /** Link to an existing archive entity of these types when one has the same name. */
  link?: EType[];
}

const split = (s: string) => s.split('|').map((x) => x.trim()).filter(Boolean);

export const LISTS: ListSpec[] = [
  {
    id: 'constellations', noun: 'constellation', plural: 'constellations', domain: 'space', type: 'thing', count: 88,
    names: split('Andromeda|Antlia|Apus|Aquarius|Aquila|Ara|Aries|Auriga|Boötes|Caelum|Camelopardalis|Cancer|Canes Venatici|Canis Major|Canis Minor|Capricornus|Carina|Cassiopeia|Centaurus|Cepheus|Cetus|Chamaeleon|Circinus|Columba|Coma Berenices|Corona Australis|Corona Borealis|Corvus|Crater|Crux|Cygnus|Delphinus|Dorado|Draco|Equuleus|Eridanus|Fornax|Gemini|Grus|Hercules|Horologium|Hydra|Hydrus|Indus|Lacerta|Leo|Leo Minor|Lepus|Libra|Lupus|Lynx|Lyra|Mensa|Microscopium|Monoceros|Musca|Norma|Octans|Ophiuchus|Orion|Pavo|Pegasus|Perseus|Phoenix|Pictor|Pisces|Piscis Austrinus|Puppis|Pyxis|Reticulum|Sagitta|Sagittarius|Scorpius|Sculptor|Scutum|Serpens|Sextans|Taurus|Telescopium|Triangulum|Triangulum Australe|Tucana|Ursa Major|Ursa Minor|Vela|Virgo|Volans|Vulpecula'),
    aliases: { 'Ursa Major': 'Great Bear|Big Dipper', 'Ursa Minor': 'Little Bear|Little Dipper', 'Canis Major': 'Great Dog', 'Crux': 'Southern Cross', 'Scorpius': 'Scorpio', 'Orion': 'The Hunter', 'Boötes': 'Bootes' },
    near: split('Big Dipper|Little Dipper|Southern Cross|Pleiades|Zodiac|Scorpio|Capricorn'),
  },
  {
    id: 'continents', noun: 'continent', plural: 'continents', domain: 'geography', type: 'continent', count: 7, link: ['continent'],
    names: split('Africa|Antarctica|Asia|Europe|North America|Oceania|South America'),
    aliases: { Oceania: 'Australia|Australasia' },
    near: split('Greenland|Arctic|Eurasia|Americas|Middle East|Central America|Caribbean'),
  },
  {
    id: 'oceans', noun: 'ocean', plural: 'oceans', domain: 'geography', type: 'place', count: 5,
    names: split('Pacific Ocean|Atlantic Ocean|Indian Ocean|Southern Ocean|Arctic Ocean'),
    aliases: { 'Pacific Ocean': 'Pacific', 'Atlantic Ocean': 'Atlantic', 'Indian Ocean': 'Indian', 'Southern Ocean': 'Antarctic Ocean|Antarctic', 'Arctic Ocean': 'Arctic' },
    near: split('Mediterranean Sea|Caribbean Sea|Red Sea|Black Sea|North Sea|Gulf of Mexico'),
  },
  {
    id: 'us_states', noun: 'US state', plural: 'US states', domain: 'geography', type: 'place', count: 50,
    names: split('Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming'),
    aliases: { 'New York': 'New York State', Washington: 'Washington State' },
    near: split('Washington DC|Washington D.C.|District of Columbia|Puerto Rico|Guam|American Samoa|US Virgin Islands|Northern Mariana Islands'),
  },
  {
    id: 'canadian_provinces', noun: 'Canadian province or territory', plural: 'Canadian provinces and territories', domain: 'geography', type: 'place', count: 13,
    names: split('Alberta|British Columbia|Manitoba|New Brunswick|Newfoundland and Labrador|Northwest Territories|Nova Scotia|Nunavut|Ontario|Prince Edward Island|Quebec|Saskatchewan|Yukon'),
    aliases: { 'British Columbia': 'BC', 'Prince Edward Island': 'PEI', Quebec: 'Québec', Newfoundland: '' },
  },
  {
    id: 'australian_states', noun: 'Australian state or territory', plural: 'Australian states and territories', domain: 'geography', type: 'place', count: 8,
    names: split('New South Wales|Victoria|Queensland|Western Australia|South Australia|Tasmania|Australian Capital Territory|Northern Territory'),
    aliases: { 'New South Wales': 'NSW', 'Western Australia': 'WA', 'South Australia': 'SA', 'Australian Capital Territory': 'ACT', 'Northern Territory': 'NT' },
  },
  {
    id: 'uk_countries', noun: 'country of the United Kingdom', plural: 'countries of the United Kingdom', domain: 'geography', type: 'place', count: 4,
    names: split('England|Scotland|Wales|Northern Ireland'),
    near: split('Ireland|Great Britain|Britain|United Kingdom|Cornwall|Isle of Man|Jersey'),
  },
  {
    id: 'zodiac', noun: 'zodiac sign', plural: 'zodiac signs', domain: 'myth', type: 'thing', count: 12,
    names: split('Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces'),
    aliases: { Scorpio: 'Scorpius', Capricorn: 'Capricornus', Gemini: 'The Twins', Libra: 'The Scales' },
    near: split('Ophiuchus'),
  },
  {
    id: 'months', noun: 'month of the year', plural: 'months of the year', domain: 'language', type: 'thing', count: 12,
    names: split('January|February|March|April|May|June|July|August|September|October|November|December'),
  },
  {
    id: 'weekdays', noun: 'day of the week', plural: 'days of the week', domain: 'language', type: 'thing', count: 7,
    names: split('Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday'),
  },
  {
    id: 'seasons', noun: 'season of the year', plural: 'seasons of the year', domain: 'weather', type: 'thing', count: 4,
    names: split('Spring|Summer|Autumn|Winter'),
    aliases: { Autumn: 'Fall' },
  },
  {
    id: 'great_lakes', noun: 'Great Lake', plural: 'Great Lakes', domain: 'geography', type: 'place', count: 5,
    names: split('Lake Superior|Lake Michigan|Lake Huron|Lake Erie|Lake Ontario'),
    aliases: { 'Lake Superior': 'Superior', 'Lake Michigan': 'Michigan', 'Lake Huron': 'Huron', 'Lake Erie': 'Erie', 'Lake Ontario': 'Ontario' },
    near: split('Lake Victoria|Lake Tahoe|Lake Champlain|Lake Baikal'),
  },
  {
    id: 'greek_letters', noun: 'letter of the Greek alphabet', plural: 'letters of the Greek alphabet', domain: 'language', type: 'thing', count: 24,
    names: split('Alpha|Beta|Gamma|Delta|Epsilon|Zeta|Eta|Theta|Iota|Kappa|Lambda|Mu|Nu|Xi|Omicron|Pi|Rho|Sigma|Tau|Upsilon|Phi|Chi|Psi|Omega'),
  },
  {
    id: 'nato_alphabet', noun: 'word in the NATO phonetic alphabet', plural: 'words in the NATO phonetic alphabet', domain: 'language', type: 'thing', count: 26,
    names: split('Alfa|Bravo|Charlie|Delta|Echo|Foxtrot|Golf|Hotel|India|Juliett|Kilo|Lima|Mike|November|Oscar|Papa|Quebec|Romeo|Sierra|Tango|Uniform|Victor|Whiskey|X-ray|Yankee|Zulu'),
    aliases: { Alfa: 'Alpha', Juliett: 'Juliet' },
  },
  {
    id: 'rainbow', noun: 'colour of the rainbow', plural: 'colours of the rainbow', domain: 'art', type: 'thing', count: 7,
    names: split('Red|Orange|Yellow|Green|Blue|Indigo|Violet'),
    aliases: { Violet: 'Purple' },
    near: split('Pink|Brown|Black|White|Gold|Silver|Turquoise|Cyan'),
  },
  {
    id: 'card_suits', noun: 'suit in a deck of cards', plural: 'suits in a deck of cards', domain: 'games', type: 'thing', count: 4,
    names: split('Hearts|Diamonds|Clubs|Spades'),
    aliases: { Hearts: 'Heart', Diamonds: 'Diamond', Clubs: 'Club', Spades: 'Spade' },
    near: split('Joker|Ace|King|Queen|Jack'),
  },
  {
    id: 'ancient_wonders', noun: 'wonder of the ancient world', plural: 'wonders of the ancient world', domain: 'history', type: 'building', count: 7,
    names: split('Great Pyramid of Giza|Hanging Gardens of Babylon|Statue of Zeus at Olympia|Temple of Artemis at Ephesus|Mausoleum at Halicarnassus|Colossus of Rhodes|Lighthouse of Alexandria'),
    aliases: {
      'Great Pyramid of Giza': 'Great Pyramid|Pyramid of Giza|Pyramids of Giza|Pyramid of Khufu', 'Hanging Gardens of Babylon': 'Hanging Gardens',
      'Statue of Zeus at Olympia': 'Statue of Zeus|Zeus at Olympia', 'Temple of Artemis at Ephesus': 'Temple of Artemis',
      'Mausoleum at Halicarnassus': 'Mausoleum of Halicarnassus|Mausoleum of Mausolus', 'Colossus of Rhodes': 'Colossus',
      'Lighthouse of Alexandria': 'Pharos of Alexandria|Pharos|Lighthouse at Alexandria',
    },
    near: split('Great Wall of China|Taj Mahal|Colosseum|Stonehenge|Machu Picchu|Petra|Chichen Itza|Christ the Redeemer'),
  },
  {
    id: 'hogwarts_houses', noun: 'Hogwarts house', plural: 'Hogwarts houses', domain: 'pop', type: 'thing', count: 4,
    names: split('Gryffindor|Hufflepuff|Ravenclaw|Slytherin'),
  },
  {
    id: 'noble_gases', noun: 'noble gas', plural: 'noble gases', domain: 'science', type: 'element', count: 6, link: ['element'],
    names: split('Helium|Neon|Argon|Krypton|Xenon|Radon'),
    near: split('Oxygen|Nitrogen|Hydrogen|Chlorine|Fluorine|Oganesson'),
  },
];

/** Near-misses for complete hubs that live in the curated modules. */
const NEAR_EXISTING: Record<string, string[]> = {
  solar_system: split('Pluto|Ceres|Eris|Haumea|Makemake|Sun|Sol|Moon|Luna|Planet Nine|Vulcan|Titan|Europa|Io|Ganymede|Callisto|Halley'),
  periodic_table: split('Water|Salt|Air|Atom|Molecule|Proton|Electron|Neutron|Ozone|Carbon dioxide|Steel|Brass|Bronze'),
};

const slug = (s: string) => key(s).slice(0, 40);

/** The finite lists as entities, hubs and member edges. `existing` is searched for members to link. */
export function listsModule(existing: DataModule[]): DataModule {
  const byKey = new Map<string, Entity[]>();
  for (const m of existing) for (const e of m.entities) {
    const k = key(e.name);
    if (k) (byKey.get(k) ?? byKey.set(k, []).get(k)!).push(e);
  }
  for (const m of existing) for (const e of m.entities) if (NEAR_EXISTING[e.id]) e.near = NEAR_EXISTING[e.id];
  const entities: Entity[] = [];
  const edges: Edge[] = [];
  const taken = new Set(existing.flatMap((m) => m.entities.map((e) => e.id)));
  for (const list of LISTS) {
    const hubId = `lst_${list.id}`;
    entities.push({
      id: hubId, name: list.plural.charAt(0).toUpperCase() + list.plural.slice(1), type: 'hub', domain: list.domain, fame: 5,
      aliases: [], tags: [], noun: list.noun, plural: list.plural, complete: true, near: list.near,
    });
    for (const name of list.names) {
      const linked = list.link ? (byKey.get(key(name)) ?? []).find((e) => list.link!.includes(e.type)) : undefined;
      let id = linked?.id;
      if (!linked) {
        id = `lst_${list.id}_${slug(name)}`;
        if (taken.has(id)) continue;
        taken.add(id);
        entities.push({
          id, name, type: list.type, domain: list.domain, fame: 4, tags: [],
          aliases: split(list.aliases?.[name] ?? ''),
        });
      }
      edges.push({ s: id!, rel: 'member_of', o: hubId, topic: list.domain });
    }
  }
  return { entities, edges };
}
