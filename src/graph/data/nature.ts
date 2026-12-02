import { entities, facts, links, module } from '../dsl';

const hubs = entities('nature', [
  ['mammals', 'Mammals', 'hub', 5, { noun: 'mammal' }],
  ['marsupials', 'Marsupials', 'hub', 4, { noun: 'marsupial' }],
  ['monotremes', 'Monotremes', 'hub', 3, { noun: 'monotreme' }],
  ['birds', 'Birds', 'hub', 5, { noun: 'bird' }],
  ['reptiles', 'Reptiles', 'hub', 5, { noun: 'reptile' }],
  ['amphibians', 'Amphibians', 'hub', 4, { noun: 'amphibian' }],
  ['big_cats', 'Big cats', 'hub', 4, { noun: 'big cat (genus Panthera or the cheetah)' }],
  ['great_apes', 'Great apes', 'hub', 4, { noun: 'great ape' }],
]);

const animals = entities('nature', [
  ['kangaroo', 'Kangaroo', 'animal', 5, { the: true, a: 'Red kangaroo' }],
  ['koala', 'Koala', 'animal', 5, { the: true }],
  ['platypus', 'Platypus', 'animal', 5, { the: true, a: 'Duck-billed platypus' }],
  ['echidna', 'Echidna', 'animal', 3, { the: true, a: 'Spiny anteater' }],
  ['wombat', 'Wombat', 'animal', 4, { the: true }],
  ['tasmanian_devil', 'Tasmanian devil', 'animal', 4, { the: true }],
  ['emu', 'Emu', 'animal', 4, { the: true }],
  ['kiwi', 'Kiwi', 'animal', 5, { the: true, a: 'Kiwi bird' }],
  ['kakapo', 'Kakapo', 'animal', 2, { the: true, a: 'Kākāpō' }],
  ['giant_panda', 'Giant panda', 'animal', 5, { the: true, a: 'Panda' }],
  ['lemur', 'Ring-tailed lemur', 'animal', 4, { the: true, a: 'Lemur' }],
  ['komodo_dragon', 'Komodo dragon', 'animal', 5, { the: true, a: 'Komodo monitor' }],
  ['orangutan', 'Orangutan', 'animal', 5, { the: true, a: 'Orang-utan' }],
  ['bald_eagle', 'Bald eagle', 'animal', 4, { the: true }],
  ['american_bison', 'American bison', 'animal', 4, { the: true, a: 'Bison|Buffalo|American buffalo' }],
  ['european_bison', 'European bison', 'animal', 3, { the: true, a: 'Wisent' }],
  ['llama', 'Llama', 'animal', 5, { the: true }],
  ['jaguar_animal', 'Jaguar', 'animal', 4, { the: true }],
  ['anaconda', 'Green anaconda', 'animal', 4, { the: true, a: 'Anaconda' }],
  ['tiger', 'Tiger', 'animal', 5, { the: true, a: 'Bengal tiger' }],
  ['snow_leopard', 'Snow leopard', 'animal', 4, { the: true }],
  ['lion', 'Lion', 'animal', 5, { the: true }],
  ['leopard', 'Leopard', 'animal', 4, { the: true }],
  ['cheetah', 'Cheetah', 'animal', 5, { the: true }],
  ['african_elephant', 'African elephant', 'animal', 5, { the: true, a: 'Elephant' }],
  ['giraffe', 'Giraffe', 'animal', 5, { the: true }],
  ['hippopotamus', 'Hippopotamus', 'animal', 5, { the: true, a: 'Hippo' }],
  ['zebra', 'Zebra', 'animal', 5, { the: true }],
  ['gorilla', 'Gorilla', 'animal', 5, { the: true, a: 'Mountain gorilla' }],
  ['chimpanzee', 'Chimpanzee', 'animal', 5, { the: true, a: 'Chimp' }],
  ['axolotl', 'Axolotl', 'animal', 3, { the: true, a: 'Mexican walking fish' }],
  ['quetzal', 'Resplendent quetzal', 'animal', 2, { the: true, a: 'Quetzal' }],
  ['king_cobra', 'King cobra', 'animal', 4, { the: true }],
  ['greylag_goose', 'Greylag goose', 'animal', 2, { the: true }],
  ['honeybee', 'Western honey bee', 'animal', 4, { the: true, a: 'Honeybee|Honey bee|Bee' }],
  ['dog', 'Dog', 'animal', 5, { the: true, a: 'Dogs' }],
  ['galapagos_finch', "Darwin's finches", 'animal', 3, { a: 'Galapagos finches|Finches' }],
  ['pea_plant', 'Pea plant', 'concept', 3, { the: true, a: 'Peas|Pea|Garden pea' }],
  ['dodo', 'Dodo', 'animal', 4, { the: true }],
  ['polar_bear', 'Polar bear', 'animal', 5, { the: true }],
  ['reindeer', 'Reindeer', 'animal', 4, { the: true, a: 'Caribou' }],
  ['camel', 'Dromedary', 'animal', 4, { the: true, a: 'Camel|Arabian camel' }],
  ['saltwater_croc', 'Saltwater crocodile', 'animal', 4, { the: true, a: 'Crocodile' }],
  ['olm', 'Olm', 'animal', 1, { the: true, a: 'Proteus anguinus|Human fish' }],
]);

const naturalists = entities('nature', [
  ['jane_goodall', 'Jane Goodall', 'person', 4, { t: 'biologist' }],
  ['dian_fossey', 'Dian Fossey', 'person', 3, { t: 'biologist', a: 'Fossey' }],
  ['konrad_lorenz', 'Konrad Lorenz', 'person', 3, { t: 'biologist', a: 'Lorenz' }],
  ['von_frisch', 'Karl von Frisch', 'person', 2, { t: 'biologist', a: 'von Frisch' }],
  ['pavlov', 'Ivan Pavlov', 'person', 4, { t: 'biologist psychologist', a: 'Pavlov' }],
  ['attenborough', 'David Attenborough', 'person', 5, { t: 'biologist', a: 'Attenborough|Sir David Attenborough' }],
  ['linnaeus', 'Carl Linnaeus', 'person', 4, { t: 'biologist', a: 'Linnaeus|Carl von Linne' }],
  ['humboldt', 'Alexander von Humboldt', 'person', 4, { t: 'explorer biologist', a: 'Humboldt' }],
]);

const naturePlaces = entities('geography', [
  ['ryazan', 'Ryazan', 'city', 2],
  ['rashult', 'Rashult', 'city', 1, { a: 'Råshult' }],
  ['isleworth', 'Isleworth', 'city', 1],
]);

const natLinks = links(`
ryazan city_in russia
rashult city_in sweden
isleworth city_in uk

kangaroo member_of mammals marsupials
koala member_of mammals marsupials
wombat member_of mammals marsupials
tasmanian_devil member_of mammals marsupials
platypus member_of mammals monotremes
echidna member_of mammals monotremes
emu member_of birds
kiwi member_of birds
kakapo member_of birds
bald_eagle member_of birds
quetzal member_of birds
greylag_goose member_of birds
dodo member_of birds
giant_panda member_of mammals
lemur member_of mammals
orangutan member_of mammals great_apes
gorilla member_of mammals great_apes
chimpanzee member_of mammals great_apes
american_bison member_of mammals
european_bison member_of mammals
llama member_of mammals
jaguar_animal member_of mammals big_cats
tiger member_of mammals big_cats
snow_leopard member_of mammals big_cats
lion member_of mammals big_cats
leopard member_of mammals big_cats
cheetah member_of mammals big_cats
african_elephant member_of mammals
giraffe member_of mammals
hippopotamus member_of mammals
zebra member_of mammals
dog member_of mammals
polar_bear member_of mammals
reindeer member_of mammals
camel member_of mammals
komodo_dragon member_of reptiles
anaconda member_of reptiles
king_cobra member_of reptiles
saltwater_croc member_of reptiles
axolotl member_of amphibians
olm member_of amphibians

kangaroo native_to australia
koala native_to australia
wombat native_to australia
tasmanian_devil native_to australia
platypus native_to australia
echidna native_to australia
emu native_to australia
saltwater_croc native_to australia india indonesia
kiwi native_to new_zealand
kakapo native_to new_zealand
giant_panda native_to china
lemur native_to madagascar
komodo_dragon native_to indonesia
orangutan native_to indonesia
bald_eagle native_to north_america usa canada
american_bison native_to north_america usa canada
european_bison native_to poland belarus
llama native_to south_america peru bolivia
jaguar_animal native_to south_america brazil mexico
anaconda native_to south_america brazil
tiger native_to india asia
snow_leopard native_to asia mongolia nepal china
lion native_to africa
leopard native_to africa asia
cheetah native_to africa
african_elephant native_to africa
giraffe native_to africa
hippopotamus native_to africa
zebra native_to africa
gorilla native_to africa
chimpanzee native_to africa
axolotl native_to mexico
quetzal native_to mexico
king_cobra native_to india asia
polar_bear native_to canada russia norway
reindeer native_to norway finland russia canada
camel native_to saudi_arabia
olm native_to slovenia croatia
dodo native_to africa

jane_goodall studied_species chimpanzee
dian_fossey studied_species gorilla
konrad_lorenz studied_species greylag_goose
von_frisch studied_species honeybee
pavlov studied_species dog
darwin studied_species galapagos_finch
mendel studied_species pea_plant

jane_goodall born_city london
dian_fossey born_city san_francisco
konrad_lorenz born_city vienna
konrad_lorenz won nobel_medicine
von_frisch born_city vienna
von_frisch won nobel_medicine
pavlov born_city ryazan
pavlov won nobel_medicine
attenborough born_city isleworth
linnaeus born_city rashult
humboldt born_city berlin
`);

const natFacts = facts([
  ['dodo', 'native_to', 'africa', { note: 'The dodo lived only on Mauritius, an island nation off Africa.' }],
  ['olm', 'native_to', 'slovenia', { note: 'The olm, a blind cave salamander, lives in the karst caves of Slovenia and the Dinaric Alps.' }],
  ['pavlov', 'studied_species', 'dog', { note: "Ivan Pavlov's experiments on dogs established classical conditioning." }],
]);

export default module(hubs, animals, naturalists, naturePlaces, natLinks, natFacts);
