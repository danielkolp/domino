import { entities, links, module } from '../dsl';

const wildlife = entities('nature', [
  ['domestic_cat', 'Domestic cat', 'animal', 5, { a: 'Cat|House cat' }],
  ['horse', 'Horse', 'animal', 5],
  ['domestic_cattle', 'Domestic cattle', 'animal', 5, { a: 'Cow|Cattle' }],
  ['sheep', 'Sheep', 'animal', 5],
  ['goat', 'Goat', 'animal', 5],
  ['domestic_pig', 'Domestic pig', 'animal', 5, { a: 'Pig' }],
  ['human', 'Human', 'animal', 5, { a: 'Homo sapiens|Humans' }],
  ['blue_whale', 'Blue whale', 'animal', 5],
  ['humpback_whale', 'Humpback whale', 'animal', 5, { a: 'Humpback' }],
  ['orca', 'Orca', 'animal', 5, { a: 'Killer whale' }],
  ['bottlenose_dolphin', 'Bottlenose dolphin', 'animal', 5, { a: 'Dolphin' }],
  ['walrus', 'Walrus', 'animal', 5],
  ['harbor_seal', 'Harbor seal', 'animal', 4, { a: 'Harbour seal|Common seal|Seal' }],
  ['manatee', 'Manatee', 'animal', 4],
  ['gray_wolf', 'Gray wolf', 'animal', 5, { a: 'Grey wolf|Wolf' }],
  ['red_fox', 'Red fox', 'animal', 5, { a: 'Fox' }],
  ['brown_bear', 'Brown bear', 'animal', 5, { a: 'Grizzly bear|Grizzly' }],
  ['black_bear', 'American black bear', 'animal', 5, { a: 'Black bear' }],
  ['red_panda', 'Red panda', 'animal', 4],
  ['european_rabbit', 'European rabbit', 'animal', 5, { a: 'Rabbit' }],
  ['north_american_beaver', 'North American beaver', 'animal', 5, { a: 'Beaver|Canadian beaver' }],
  ['sea_otter', 'Sea otter', 'animal', 5, { a: 'Otter' }],
  ['bonobo', 'Bonobo', 'animal', 4, { a: 'Pygmy chimpanzee' }],
  ['virginia_opossum', 'Virginia opossum', 'animal', 4, { a: 'Opossum|North American opossum' }],
  ['sugar_glider', 'Sugar glider', 'animal', 4],
  ['greater_bilby', 'Greater bilby', 'animal', 3, { a: 'Bilby' }],
  ['ostrich', 'Ostrich', 'animal', 5],
  ['emperor_penguin', 'Emperor penguin', 'animal', 5, { a: 'Penguin' }],
  ['common_raven', 'Common raven', 'animal', 5, { a: 'Raven' }],
  ['house_sparrow', 'House sparrow', 'animal', 4, { a: 'Sparrow' }],
  ['peregrine_falcon', 'Peregrine falcon', 'animal', 5, { a: 'Peregrine' }],
  ['barn_owl', 'Barn owl', 'animal', 5, { a: 'Owl' }],
  ['greater_flamingo', 'Greater flamingo', 'animal', 4, { a: 'Flamingo' }],
  ['rock_pigeon', 'Rock pigeon', 'animal', 5, { a: 'Pigeon|Rock dove' }],
  ['domestic_chicken', 'Domestic chicken', 'animal', 5, { a: 'Chicken' }],
  ['mallard', 'Mallard', 'animal', 5, { a: 'Mallard duck|Duck' }],
  ['green_sea_turtle', 'Green sea turtle', 'animal', 5, { a: 'Green turtle|Sea turtle|Turtle' }],
  ['american_alligator', 'American alligator', 'animal', 5, { a: 'Alligator' }],
  ['green_iguana', 'Green iguana', 'animal', 4, { a: 'Iguana' }],
  ['leopard_gecko', 'Leopard gecko', 'animal', 4, { a: 'Gecko' }],
  ['ball_python', 'Ball python', 'animal', 4, { a: 'Royal python|Python' }],
  ['tuatara', 'Tuatara', 'animal', 3],
  ['american_bullfrog', 'American bullfrog', 'animal', 4, { a: 'Bullfrog|Frog' }],
  ['cane_toad', 'Cane toad', 'animal', 4, { a: 'Toad|Marine toad' }],
  ['fire_salamander', 'Fire salamander', 'animal', 4, { a: 'Salamander' }],
  ['smooth_newt', 'Smooth newt', 'animal', 4, { a: 'Newt|Common newt' }],
]);

export default module(wildlife, links(`
domestic_cat member_of mammals
horse member_of mammals
domestic_cattle member_of mammals
sheep member_of mammals
goat member_of mammals
domestic_pig member_of mammals
human member_of mammals great_apes
blue_whale member_of mammals
humpback_whale member_of mammals
orca member_of mammals
bottlenose_dolphin member_of mammals
walrus member_of mammals
harbor_seal member_of mammals
manatee member_of mammals
gray_wolf member_of mammals
red_fox member_of mammals
brown_bear member_of mammals
black_bear member_of mammals
red_panda member_of mammals
european_rabbit member_of mammals
north_american_beaver member_of mammals
sea_otter member_of mammals
bonobo member_of mammals great_apes
virginia_opossum member_of mammals marsupials
sugar_glider member_of mammals marsupials
greater_bilby member_of mammals marsupials
ostrich member_of birds
emperor_penguin member_of birds
common_raven member_of birds
house_sparrow member_of birds
peregrine_falcon member_of birds
barn_owl member_of birds
greater_flamingo member_of birds
rock_pigeon member_of birds
domestic_chicken member_of birds
mallard member_of birds
green_sea_turtle member_of reptiles
american_alligator member_of reptiles
green_iguana member_of reptiles
leopard_gecko member_of reptiles
ball_python member_of reptiles
tuatara member_of reptiles
american_bullfrog member_of amphibians
cane_toad member_of amphibians
fire_salamander member_of amphibians
smooth_newt member_of amphibians
pop_finding_nemo member_of pop_blockbuster_films
pop_frozen member_of pop_blockbuster_films
pop_the_lion_king member_of pop_blockbuster_films
pop_toy_story member_of pop_blockbuster_films
lol_league_of_legends member_of games_video_games
`));
