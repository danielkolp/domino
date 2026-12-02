import { topicPack } from './topic-pack';

export default topicPack('architecture', [
  ['Landmark buildings and monuments', 'landmark building or monument', [
    ['@eiffel_tower', '@gustave_eiffel', 'Which engineer lends his surname to the iron tower built for the 1889 Paris world’s fair?', 'The Eiffel Tower is named after Gustave Eiffel, whose company built it.', 'Which Paris tower bears the surname of the engineer Gustave Eiffel?'],
    ['@sagrada_familia', '@gaudi', 'Which architect transformed the design of the Sagrada Família in Barcelona?', 'Antoni Gaudí took over the Sagrada Família project in 1883.', 'Which unfinished Barcelona basilica was redesigned by Antoni Gaudí?'],
    ['@parthenon', '@athens', 'In which city does the Parthenon stand on the Acropolis?', 'The Parthenon overlooks Athens from the Acropolis.'],
    ['@colosseum', '@rome', 'In which city can you visit the Flavian Amphitheatre, better known as the Colosseum?', 'The Colosseum stands in Rome.'],
    ['@taj_mahal', ['Agra', 4], 'In which Indian city does the Taj Mahal stand?', 'The Taj Mahal is on the Yamuna River in Agra.'],
    ['@sydney_opera_house', ['Jørn Utzon', 4, 'Jorn Utzon|Utzon'], 'Which Danish architect designed the Sydney Opera House?', 'Jørn Utzon won the international design competition for the Sydney Opera House.'],
    [['The Alhambra', 5, 'Alhambra'], ['Granada', 5], 'Which Spanish city is overlooked by the Alhambra?', 'The Alhambra occupies a hill above Granada.'],
    [['Hagia Sophia', 5, 'Aya Sofya|Saint Sophia'], '@istanbul', 'In which present-day city does Hagia Sophia stand?', 'Hagia Sophia is in Istanbul, the former Constantinople.'],
    [['Borobudur', 4, 'Borobudur Temple'], ['Java', 5], 'On which Indonesian island is Borobudur located?', 'Borobudur is in central Java.'],
    [['Fallingwater', 4, 'Kaufmann Residence'], ['Cantilever', 4], 'What structural principle lets the terraces of Fallingwater project over the stream without supports at their outer ends?', 'Frank Lloyd Wright used cantilevers for the projecting terraces.'],
  ]],
  ['Building features', 'architectural feature', [
    [['Flying buttress', 4], ['Gothic architecture', 5, 'Gothic'], 'What medieval architectural style frequently used flying buttresses to support tall cathedral walls?', 'Flying buttresses are characteristic of many Gothic cathedrals.'],
    [['Keystone', 4], ['Arch', 5], 'What curved structural form has a keystone at its crown?', 'A keystone is the central wedge at the top of a masonry arch.', 'What is the central wedge-shaped stone at the crown of an arch called?'],
    [['Oculus', 4, 'Oculi'], ['Pantheon', 5, 'Pantheon in Rome'], 'What ancient Roman building is famous for the open oculus in its concrete dome?', 'Light enters the Pantheon through its open oculus.', 'What is the round opening at the top of the Pantheon’s dome called?'],
    [['Colonnade', 4], ['Column', 5, 'Columns'], 'What upright architectural elements make up a colonnade?', 'A colonnade is a series of columns.'],
    [['Rose window', 4], 'Gothic architecture', 'Which medieval cathedral style is particularly associated with large stained-glass rose windows?', 'Rose windows are prominent in many Gothic cathedrals.'],
    [['Clerestory', 3, 'Clearstory'], ['Daylight', 5, 'Natural light'], 'What does a clerestory admit through a row of high windows?', 'Clerestory windows bring daylight into the interior from above.'],
    [['Minaret', 4], ['Mosque', 5, 'Masjid'], 'A minaret is a tower commonly associated with what kind of place of worship?', 'Minarets are towers often built beside mosques.'],
    [['Stupa', 4], 'Borobudur', 'Which Buddhist monument in central Java is crowned by a large central stupa and surrounded by smaller perforated stupas?', 'Borobudur’s upper platforms are arranged around a central stupa.'],
    [['Dome', 5], 'Hagia Sophia', 'Which sixth-century building in Istanbul is famous for its central dome carried on pendentives?', 'Hagia Sophia’s central dome rises above four pendentives.'],
  ]],
  ['Building materials', 'building material', [
    [['Adobe', 4], ['Sun drying', 4, 'Sun-drying|Air drying|Air-drying'], 'How are traditional adobe bricks hardened without firing them in a kiln?', 'Adobe bricks made from earth are dried in the sun.'],
    [['Reinforced concrete', 5], ['Steel', 5], 'Which metal is commonly added as rebar to reinforce concrete?', 'Steel reinforcement counters concrete’s weakness in tension.'],
    [['Terracotta', 4, 'Terra cotta'], ['Clay', 5], 'What raw material is fired to make terracotta?', 'Terracotta is made from fired clay.'],
    [['Marble', 5], ['Limestone', 4], 'What sedimentary rock is metamorphosed into marble?', 'Heat and pressure recrystallize limestone into marble.'],
    [['Slate', 4], ['Roof', 5, 'Roofing|Roofs'], 'Which part of a building is traditionally clad with slate tiles to keep out the rain?', 'Slate is a durable roofing material that can be split into thin sheets.'],
    [['Plywood', 5], ['Veneer', 4, 'Veneers|Wood veneer'], 'What thin sheets of wood are glued together in layers to make plywood?', 'Plywood is made by bonding sheets of veneer with alternating grain directions.'],
  ]],
]);
