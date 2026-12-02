import { entities, links, module } from '../dsl';

const greek = entities('myth', [
  ['zeus', 'Zeus', 'deity', 5],
  ['hera', 'Hera', 'deity', 4],
  ['poseidon', 'Poseidon', 'deity', 5],
  ['hades', 'Hades', 'deity', 5],
  ['athena', 'Athena', 'deity', 5, { a: 'Athene|Pallas Athena' }],
  ['apollo', 'Apollo', 'deity', 5, { a: 'Apollon' }],
  ['artemis', 'Artemis', 'deity', 4],
  ['ares', 'Ares', 'deity', 4],
  ['aphrodite', 'Aphrodite', 'deity', 5],
  ['hermes', 'Hermes', 'deity', 5],
  ['hephaestus', 'Hephaestus', 'deity', 3, { a: 'Hephaistos' }],
  ['dionysus', 'Dionysus', 'deity', 4, { a: 'Dionysos' }],
  ['demeter', 'Demeter', 'deity', 3],
  ['persephone', 'Persephone', 'deity', 3, { a: 'Kore' }],
  ['cronus', 'Cronus', 'deity', 3, { a: 'Kronos|Cronos' }],
  ['rhea', 'Rhea', 'deity', 2],
  ['gaia', 'Gaia', 'deity', 3, { a: 'Gaea|Ge' }],
  ['uranus_god', 'Uranus', 'deity', 3, { a: 'Ouranos' }],
  ['leto', 'Leto', 'deity', 2],
  ['semele', 'Semele', 'deity', 1],
  ['prometheus', 'Prometheus', 'deity', 4],
  ['europa_myth', 'Europa', 'deity', 3],
  ['io_myth', 'Io', 'deity', 2],
  ['ganymede_myth', 'Ganymede', 'deity', 2],
  ['callisto_myth', 'Callisto', 'deity', 2],
  ['oedipus', 'Oedipus', 'person', 4, { d: 'myth' }],
]);

const roman = entities('myth', [
  ['jupiter_god', 'Jupiter', 'deity', 4, { a: 'Jove' }],
  ['juno', 'Juno', 'deity', 3],
  ['neptune_god', 'Neptune', 'deity', 4],
  ['pluto_god', 'Pluto', 'deity', 4, { a: 'Dis Pater' }],
  ['minerva', 'Minerva', 'deity', 3],
  ['diana', 'Diana', 'deity', 3],
  ['mars_god', 'Mars', 'deity', 4],
  ['venus_god', 'Venus', 'deity', 4],
  ['mercury_god', 'Mercury', 'deity', 4],
  ['vulcan', 'Vulcan', 'deity', 3, { a: 'Vulcanus' }],
  ['bacchus', 'Bacchus', 'deity', 3, { a: 'Liber' }],
  ['ceres', 'Ceres', 'deity', 3],
  ['saturn_god', 'Saturn', 'deity', 3, { a: 'Saturnus' }],
  ['proserpina', 'Proserpina', 'deity', 2, { a: 'Proserpine' }],
]);

const domains = entities('myth', [
  ['olympians', 'Twelve Olympians', 'hub', 4, { the: true, noun: 'Olympian god', a: 'Olympians|Olympian gods' }],
  ['thunder', 'the sky and thunder', 'concept', 3, { a: 'Sky|Thunder|Lightning|Thunder and lightning' }],
  ['sea', 'the sea', 'concept', 3, { a: 'Sea|Ocean|Oceans|The ocean' }],
  ['underworld', 'the underworld', 'concept', 3, { a: 'Underworld|The dead|Death' }],
  ['wisdom', 'wisdom', 'concept', 3, { a: 'Wisdom|Wisdom and war strategy' }],
  ['hunt', 'the hunt', 'concept', 3, { a: 'Hunt|Hunting|The moon' }],
  ['war', 'war', 'concept', 3, { a: 'War' }],
  ['love', 'love and beauty', 'concept', 3, { a: 'Love|Beauty|Love and beauty' }],
  ['wine', 'wine', 'concept', 3, { a: 'Wine|Wine and revelry' }],
  ['fire', 'fire and the forge', 'concept', 3, { a: 'Fire|Forge|Smithing|Metalworking' }],
  ['harvest', 'the harvest', 'concept', 3, { a: 'Harvest|Agriculture|Grain|Crops' }],
  ['messengers', 'travellers and messengers', 'concept', 3, { a: 'Messengers|Travel|Thieves|Commerce|Trade' }],
]);

const mythLinks = links(`
zeus member_of olympians
hera member_of olympians
poseidon member_of olympians
demeter member_of olympians
athena member_of olympians
apollo member_of olympians
artemis member_of olympians
ares member_of olympians
aphrodite member_of olympians
hephaestus member_of olympians
hermes member_of olympians
dionysus member_of olympians

zeus roman_equiv jupiter_god
hera roman_equiv juno
poseidon roman_equiv neptune_god
hades roman_equiv pluto_god
athena roman_equiv minerva
artemis roman_equiv diana
ares roman_equiv mars_god
aphrodite roman_equiv venus_god
hermes roman_equiv mercury_god
hephaestus roman_equiv vulcan
dionysus roman_equiv bacchus
demeter roman_equiv ceres
cronus roman_equiv saturn_god
persephone roman_equiv proserpina

athena child_of zeus
apollo child_of zeus leto
artemis child_of zeus leto
ares child_of zeus hera
hephaestus child_of hera
dionysus child_of zeus semele
persephone child_of zeus demeter
hermes child_of zeus
zeus child_of cronus rhea
hera child_of cronus rhea
poseidon child_of cronus rhea
hades child_of cronus rhea
demeter child_of cronus rhea
cronus child_of uranus_god gaia

zeus god_of thunder
jupiter_god god_of thunder
poseidon god_of sea
neptune_god god_of sea
hades god_of underworld
pluto_god god_of underworld
athena god_of wisdom
minerva god_of wisdom
artemis god_of hunt
diana god_of hunt
ares god_of war
mars_god god_of war
aphrodite god_of love
venus_god god_of love
dionysus god_of wine
bacchus god_of wine
hephaestus god_of fire
vulcan god_of fire
demeter god_of harvest
ceres god_of harvest
hermes god_of messengers
mercury_god god_of messengers
`);

export default module(greek, roman, domains, mythLinks);
