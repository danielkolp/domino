import { topicPack } from './topic-pack';

export default topicPack('food', [
  ['Bread and pastries', 'bread or pastry', [
    [['Sourdough', 5], ['Fermentation', 5], 'What process lets the wild yeast and bacteria in a sourdough starter transform the dough?', 'A sourdough starter ferments flour and water.'],
    [['Croissant', 5], ['Lamination', 3], 'What technique creates the alternating layers of butter and dough in a croissant?', 'Repeated folding and rolling creates laminated dough.', 'Which crescent-shaped pastry gets its flaky texture through butter lamination?'],
    [['Focaccia', 4], ['Olive oil', 5], 'Which oil traditionally coats focaccia dough and gives its crust a distinctive flavor?', 'Olive oil is used in the dough and on the surface of focaccia.'],
    [['Pita', 4, 'Pitta'], ['Flatbread', 5], 'Pita belongs to what general family of thin breads?', 'Pita is a flatbread that often forms a pocket as it bakes.'],
    [['Bagel', 5], 'Boiling', 'What cooking step generally comes just before baking a traditional bagel?', 'A brief boil helps give bagels their chewy crust.'],
    [['Baklava', 5], ['Phyllo', 4, 'Filo|Fillo'], 'Which thin pastry dough makes up the layers of baklava?', 'Baklava uses layers of phyllo with nuts and syrup.'],
    [['Naan', 5], ['Tandoor', 4], 'What cylindrical oven is traditionally used to cook naan?', 'Naan is baked against the inside walls of a tandoor.'],
    [['Neapolitan pizza', 5, 'Pizza Napoletana'], '@naples', 'What city gives Neapolitan pizza its name?', 'Neapolitan pizza takes its name from Naples.'],
  ]],
  ['Dishes around the world', 'dish', [
    [['Hummus', 5, 'Houmous'], ['Chickpea', 5, 'Chickpeas|Garbanzo beans'], 'Which legume is blended with tahini in traditional hummus?', 'Chickpeas and tahini form the base of hummus.'],
    [['Risotto', 5], ['Arborio', 4, 'Arborio rice'], 'Which short-grain Italian rice named after a town in Piedmont is often used for risotto?', 'Arborio releases starch that helps make risotto creamy.'],
    [['Paella', 5], ['Saffron', 5], 'Which red spice traditionally gives paella rice a golden color?', 'Saffron threads can color and flavor paella rice.'],
    [['Sushi', 5], ['Rice vinegar', 4], 'Which vinegar gives traditional sushi rice its characteristic tang?', 'Sushi rice is seasoned with rice vinegar, sugar and salt.'],
    [['Guacamole', 5], ['Avocado', 5, 'Avocados'], 'What fruit is mashed to form the base of guacamole?', 'Avocado is the base ingredient of guacamole.'],
    [['Baba ghanoush', 4, 'Baba ganoush|Babaganoush'], ['Eggplant', 5, 'Aubergine|Brinjal'], 'What vegetable is roasted and mashed to make baba ghanoush?', 'Roasted eggplant gives baba ghanoush its body and smoky flavor.'],
    [['Falafel', 5], 'Chickpea', 'Which legume also used to make hummus forms the base of many Levantine falafel recipes?', 'Levantine falafel often uses chickpeas. Egyptian ta’ameya typically uses fava beans.'],
    [['Carbonara', 5, 'Pasta carbonara'], ['Guanciale', 3], 'Which cured pork jowl is traditionally used in Roman carbonara?', 'Traditional Roman carbonara pairs guanciale with eggs and pecorino.'],
    [['Tabbouleh', 4, 'Tabouli|Tabouleh'], ['Parsley', 5], 'Which leafy herb makes up most of Lebanese-style tabbouleh?', 'Parsley is the main ingredient in Lebanese-style tabbouleh.'],
  ]],
  ['Fermented foods and drinks', 'fermented food or drink', [
    [['Kimchi', 5], ['Napa cabbage', 4, 'Chinese cabbage'], 'What kind of cabbage is commonly used for baechu kimchi?', 'Baechu kimchi is made with napa cabbage.'],
    [['Sauerkraut', 4], 'Fermentation', 'What microbial process sours shredded cabbage into sauerkraut?', 'Lactic acid fermentation preserves and sours the cabbage.'],
    [['Tempeh', 4, 'Tempe'], ['Soybean', 5, 'Soybeans|Soya beans'], 'What legume is traditionally fermented to make tempeh?', 'Tempeh is traditionally made by fermenting soybeans.'],
    [['Miso', 4], ['Koji', 3, 'Kōji'], 'What mold-inoculated ingredient is used to ferment the soybeans in miso?', 'Koji supplies enzymes that help turn the ingredients into miso.'],
    [['Kombucha', 4], ['SCOBY', 3, 'Symbiotic culture of bacteria and yeast'], 'What is the usual acronym for the mixed culture used to ferment kombucha?', 'SCOBY stands for symbiotic culture of bacteria and yeast.'],
    [['Kefir', 4], ['Kefir grains', 3], 'What name is given to the clusters of yeast and bacteria traditionally used to ferment milk kefir?', 'Kefir grains contain the microorganisms used to ferment kefir.'],
    [['Sake', 4, 'Nihonshu'], ['Koji', 3, 'Kōji'], 'What specially cultured ingredient converts rice starch into fermentable sugars when making sake?', 'Koji supplies enzymes to break the starch in rice into sugars.'],
  ]],
  ['Coffee drinks', 'coffee drink', [
    [['Espresso', 5], ['Crema', 3], 'What name is given to the golden-brown foam on top of a fresh espresso?', 'Crema forms as gas is released when espresso leaves the pressurized brew chamber.', 'Which concentrated coffee is usually topped with crema?'],
    [['Caffè americano', 5, 'Americano'], 'Espresso', 'What type of coffee is diluted with hot water to make a caffè americano?', 'A caffè americano is made by adding hot water to espresso.'],
    [['Affogato', 4], ['Gelato', 5, 'Vanilla gelato'], 'What Italian frozen dessert is traditionally topped with espresso to make an affogato?', 'An affogato pairs a scoop of gelato with hot espresso.'],
    [['Cappuccino', 5], 'Espresso', 'What concentrated coffee forms the base of a cappuccino?', 'A cappuccino combines espresso, steamed milk and milk foam.'],
    [['Caffè mocha', 4, 'Mocha|Mocha latte'], ['Chocolate', 5], 'Which ingredient distinguishes a caffè mocha from a plain caffè latte?', 'A caffè mocha combines espresso and milk with chocolate.'],
    [['Iced latte', 4], 'Espresso', 'Which concentrated coffee is poured over cold milk and ice in an iced latte?', 'An iced latte is made with espresso, milk and ice.'],
  ]],
]);
