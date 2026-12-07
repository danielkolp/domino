/**
 * Hand-checked answers to the broad clues that Wikidata's classes miss.
 *
 * SUBSETS: every member of the first bank is also a member of the second (a
 * cocktail is a drink). Only true subsets: never two banks whose names merely
 * sound related.
 *
 * EVERYDAY: the words people reach for first ("water" for a drink), added to a
 * bank only when nothing in it already goes by that name. Name first, then
 * other ways of saying it. Checked by hand against the clue each answers.
 */
export const SUBSETS: [child: string, parent: string][] = [
  ['lex_alcohol', 'kg_drink'],
  ['kg_cocktail', 'kg_drink'],
  ['food_coffee_drinks', 'kg_drink'],
  ['kg_physicist', 'kg_scientist'],
  ['kg_chemist', 'kg_scientist'],
  ['kg_biologist', 'kg_scientist'],
  ['kg_astronomer', 'kg_scientist'],
];

export const EVERYDAY: Record<string, string[][]> = {
  kg_drink: [
    ['water', 'drinking water', 'tap water', 'H2O'], ['milk', 'cow’s milk'], ['tea', 'cup of tea', 'cuppa'], ['coffee', 'cup of coffee'],
    ['juice', 'fruit juice'], ['orange juice', 'OJ'], ['apple juice'], ['grape juice'], ['lemonade'], ['hot chocolate', 'cocoa', 'hot cocoa'],
    ['Coca-Cola', 'Coke', 'Coca Cola'], ['Pepsi', 'Pepsi-Cola'], ['Sprite'], ['Fanta'], ['7 Up', '7Up', 'Seven Up'], ['Dr Pepper'],
    ['cola'], ['soft drink', 'soda', 'pop', 'fizzy drink'], ['sparkling water', 'soda water', 'carbonated water', 'seltzer', 'fizzy water'],
    ['mineral water'], ['tonic water', 'tonic'], ['ginger ale'], ['ginger beer'], ['root beer'], ['iced tea', 'ice tea'],
    ['green tea'], ['herbal tea', 'tisane'], ['chai', 'masala chai'], ['smoothie'], ['milkshake', 'shake'], ['energy drink'],
    ['Red Bull'], ['sports drink'], ['Gatorade'], ['kombucha'], ['coconut water'], ['lassi'], ['yerba mate', 'mate'],
    ['bubble tea', 'boba', 'boba tea'], ['eggnog'], ['buttermilk'], ['kefir'], ['squash', 'cordial'], ['punch'],
    ['beer'], ['wine'], ['red wine'], ['white wine'], ['cider'], ['whisky', 'whiskey'],
  ],
};

/**
 * Well-known answers Wikidata files where a bank's check doesn't look: Henry VIII is recorded as
 * holding the office of King of England, not as having the occupation "monarch"; cheddar is a kind
 * of cheese, Krakatoa an island group. Name first (as the archive knows it), then other ways of
 * saying it, which become aliases. The archive's own entry is used when it has one; otherwise a new
 * entry is made, except in banks of people, where an unknown name is left out. Checked by hand.
 */
export const MEMBERS: Record<string, string[][]> = {
  kg_monarch: [['Charles III', 'King Charles III', 'King Charles'], ['Henry VIII'], ['Napoleon', 'Napoleon Bonaparte', 'Napoléon Bonaparte'], ['Peter the Great'], ['Philip II of Spain'],
    ['Elizabeth II', 'Queen Elizabeth II', 'Queen Elizabeth'], ['Queen Victoria'], ['Louis XIV', 'Sun King'], ['Charlemagne'], ['Catherine the Great']],
  kg_woman: [['Elizabeth II', 'Queen Elizabeth II'], ['Joan of Arc']],
  kg_inventor: [['Benjamin Franklin'], ['Orville Wright'], ['Wilbur Wright'], ['Wright brothers']],
  kg_businessperson: [['Walt Disney']],
  kg_mathematician: [['Alan Turing']],
  kg_politician: [['Franklin Delano Roosevelt', 'Franklin D. Roosevelt', 'FDR'], ['John F. Kennedy', 'JFK']],
  kg_footballer: [['Xavi Hernandez', 'Xavi', 'Xavi Hernández']],
  kg_heritage_site: [['Great Wall of China', 'Great Wall'], ['Machu Picchu'], ['Angkor', 'Angkor Wat'], ['Colosseum'],
    ['Giza pyramid complex', 'Pyramids of Giza', 'Great Pyramids'], ['Grand Canyon', 'Grand Canyon National Park']],
  kg_poet: [['Homer']],
  kg_astronaut: [['Buzz Aldrin', 'Edwin Aldrin']],
  kg_singer: [['Michael Jackson', 'MJ']],
  kg_basketball_player: [["Shaquille O'Neal", 'Shaq']],
  kg_actor: [['Leonardo DiCaprio', 'Leo DiCaprio']],
  kg_novel: [['The Great Gatsby', 'Gatsby']],
  kg_island: [['Bali'], ['Jamaica'], ['Tasmania'], ['Sardinia'], ['Corsica'], ['Sicily'], ['Cuba'], ['Iceland'], ['Madagascar']],
  kg_volcano: [['Krakatoa', 'Krakatau'], ['Stromboli'], ['Eyjafjallajökull']],
  kg_river: [['Congo River', 'Congo'], ['Zambezi', 'Zambezi River']],
  kg_sea: [['Dead Sea']],
  kg_lake: [['Lake Geneva', 'Lac Léman', 'Lac Leman']],
  kg_star: [['Sirius', 'Dog Star']],
  kg_museum: [['Louvre', 'Musée du Louvre', 'Louvre Museum']],
  kg_football_club: [['Boca Juniors'], ['Paris Saint-Germain FC', 'PSG', 'Paris Saint-Germain']],
  kg_car_maker: [['Tesla, Inc.', 'Tesla', 'Tesla Motors'], ['Mercedes-Benz', 'Mercedes']],
  kg_company: [['Walmart', 'Wal-Mart'], ['Netflix']],
  kg_brand: [['Adidas'], ['Gucci'], ['Rolex'], ['Chanel'], ['Puma'], ['Louis Vuitton', 'LV'], ['Nike'], ['Coca-Cola', 'Coke']],
  kg_board_game: [['Connect Four', 'Connect 4']],
  kg_video_game: [['FIFA', 'EA Sports FC']],
  kg_cheese: [['Halloumi'], ['Swiss cheese'], ['Oka cheese', 'Oka']],
  kg_cocktail: [['Aperol Spritz', 'Spritz'], ['Long Island Iced Tea', 'Long Island']],
  kg_dish: [['spaghetti bolognese', 'spag bol', 'spaghetti Bolognese']],
  lex_dessert: [['brownie', 'brownies'], ['Mämmi', 'Mammi']],
  language_female_names: [['Anne']],
};
