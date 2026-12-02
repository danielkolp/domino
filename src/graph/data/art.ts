import { entities, facts, links, module } from '../dsl';

const artists = entities('art', [
  ['leonardo', 'Leonardo da Vinci', 'person', 5, { t: 'painter sculptor inventor engineer', a: 'Leonardo|da Vinci' }],
  ['michelangelo', 'Michelangelo', 'person', 5, { t: 'sculptor painter architect', a: 'Michelangelo Buonarroti' }],
  ['raphael', 'Raphael', 'person', 5, { t: 'painter', a: 'Raffaello Sanzio|Raffaello' }],
  ['botticelli', 'Sandro Botticelli', 'person', 4, { t: 'painter', a: 'Botticelli' }],
  ['caravaggio', 'Caravaggio', 'person', 4, { t: 'painter', a: 'Michelangelo Merisi da Caravaggio' }],
  ['titian', 'Titian', 'person', 4, { t: 'painter', a: 'Tiziano Vecellio|Tiziano' }],
  ['rembrandt', 'Rembrandt', 'person', 5, { t: 'painter', a: 'Rembrandt van Rijn' }],
  ['vermeer', 'Johannes Vermeer', 'person', 4, { t: 'painter', a: 'Vermeer|Jan Vermeer' }],
  ['van_gogh', 'Vincent van Gogh', 'person', 5, { t: 'painter', a: 'Van Gogh' }],
  ['monet', 'Claude Monet', 'person', 5, { t: 'painter', a: 'Monet' }],
  ['renoir', 'Pierre-Auguste Renoir', 'person', 4, { t: 'painter', a: 'Renoir' }],
  ['degas', 'Edgar Degas', 'person', 4, { t: 'painter sculptor', a: 'Degas' }],
  ['manet', 'Edouard Manet', 'person', 4, { t: 'painter', a: 'Manet' }],
  ['cezanne', 'Paul Cezanne', 'person', 4, { t: 'painter', a: 'Cezanne' }],
  ['gauguin', 'Paul Gauguin', 'person', 4, { t: 'painter', a: 'Gauguin' }],
  ['picasso', 'Pablo Picasso', 'person', 5, { t: 'painter sculptor', a: 'Picasso' }],
  ['braque', 'Georges Braque', 'person', 3, { t: 'painter', a: 'Braque' }],
  ['dali', 'Salvador Dali', 'person', 5, { t: 'painter', a: 'Dali' }],
  ['magritte', 'René Magritte', 'person', 4, { t: 'painter', a: 'Magritte' }],
  ['munch', 'Edvard Munch', 'person', 4, { t: 'painter', a: 'Munch' }],
  ['klimt', 'Gustav Klimt', 'person', 4, { t: 'painter', a: 'Klimt' }],
  ['schiele', 'Egon Schiele', 'person', 3, { t: 'painter', a: 'Schiele' }],
  ['kandinsky', 'Wassily Kandinsky', 'person', 4, { t: 'painter', a: 'Kandinsky|Vasily Kandinsky' }],
  ['mondrian', 'Piet Mondrian', 'person', 4, { t: 'painter', a: 'Mondrian|Mondriaan' }],
  ['warhol', 'Andy Warhol', 'person', 5, { t: 'painter', a: 'Warhol' }],
  ['frida_kahlo', 'Frida Kahlo', 'person', 5, { t: 'painter', a: 'Kahlo' }],
  ['diego_rivera', 'Diego Rivera', 'person', 4, { t: 'painter', a: 'Rivera' }],
  ['hokusai', 'Katsushika Hokusai', 'person', 4, { t: 'painter', a: 'Hokusai' }],
  ['goya', 'Francisco Goya', 'person', 4, { t: 'painter', a: 'Goya|Francisco de Goya' }],
  ['velazquez', 'Diego Velazquez', 'person', 4, { t: 'painter', a: 'Velazquez' }],
  ['el_greco', 'El Greco', 'person', 4, { t: 'painter', a: 'Domenikos Theotokopoulos' }],
  ['bosch', 'Hieronymus Bosch', 'person', 4, { t: 'painter', a: 'Bosch' }],
  ['bruegel', 'Pieter Bruegel the Elder', 'person', 3, { t: 'painter', a: 'Bruegel|Brueghel|Pieter Bruegel' }],
  ['durer', 'Albrecht Durer', 'person', 4, { t: 'painter', a: 'Durer|Duerer' }],
  ['van_eyck', 'Jan van Eyck', 'person', 3, { t: 'painter', a: 'van Eyck' }],
  ['turner', 'J. M. W. Turner', 'person', 4, { t: 'painter', a: 'Turner|William Turner|JMW Turner' }],
  ['hopper', 'Edward Hopper', 'person', 4, { t: 'painter', a: 'Hopper' }],
  ['malevich', 'Kazimir Malevich', 'person', 3, { t: 'painter', a: 'Malevich' }],
  ['chagall', 'Marc Chagall', 'person', 4, { t: 'painter', a: 'Chagall' }],
  ['rodin', 'Auguste Rodin', 'person', 4, { t: 'sculptor', a: 'Rodin' }],
  ['brancusi', 'Constantin Brancusi', 'person', 3, { t: 'sculptor', a: 'Brancusi' }],
  ['bernini', 'Gian Lorenzo Bernini', 'person', 4, { t: 'sculptor architect', a: 'Bernini' }],
  ['mucha', 'Alphonse Mucha', 'person', 3, { t: 'painter', a: 'Mucha|Alfons Mucha' }],
  ['gaudi', 'Antoni Gaudí', 'person', 5, { t: 'architect', a: 'Gaudi' }],
  ['gustave_eiffel', 'Gustave Eiffel', 'person', 4, { t: 'engineer', a: 'Eiffel' }],
  ['bartholdi', 'Frederic Auguste Bartholdi', 'person', 2, { t: 'sculptor', a: 'Bartholdi' }],
  ['le_corbusier', 'Le Corbusier', 'person', 4, { t: 'architect', a: 'Charles-Edouard Jeanneret' }],
  ['gropius', 'Walter Gropius', 'person', 3, { t: 'architect', a: 'Gropius' }],
  ['mies', 'Ludwig Mies van der Rohe', 'person', 3, { t: 'architect', a: 'Mies van der Rohe|Mies' }],
  ['frank_lloyd_wright', 'Frank Lloyd Wright', 'person', 4, { t: 'architect' }],
  ['zaha_hadid', 'Zaha Hadid', 'person', 4, { t: 'architect', a: 'Hadid' }],
  ['gehry', 'Frank Gehry', 'person', 4, { t: 'architect', a: 'Gehry' }],
  ['utzon', 'Jorn Utzon', 'person', 3, { t: 'architect', a: 'Utzon' }],
  ['im_pei', 'I. M. Pei', 'person', 3, { t: 'architect', a: 'IM Pei|Ieoh Ming Pei|Pei' }],
  ['wren', 'Christopher Wren', 'person', 3, { t: 'architect', a: 'Wren|Sir Christopher Wren' }],
  ['brunelleschi', 'Filippo Brunelleschi', 'person', 3, { t: 'architect', a: 'Brunelleschi' }],
  ['sinan', 'Mimar Sinan', 'person', 2, { t: 'architect', a: 'Sinan' }],
  ['andre_breton', 'André Breton', 'person', 3, { t: 'poet writer', a: 'Breton', d: 'literature' }],
]);

const paintings = entities('art', [
  ['mona_lisa', 'Mona Lisa', 'painting', 5, { the: true, a: 'La Gioconda|La Joconde' }],
  ['last_supper', 'The Last Supper', 'painting', 5, { a: 'Last Supper|Il Cenacolo' }],
  ['david', 'David', 'sculpture', 5, { a: "Michelangelo's David" }],
  ['pieta', 'Pietà', 'sculpture', 4, { the: true, a: 'Pietà' }],
  ['sistine_ceiling', 'Sistine Chapel ceiling', 'painting', 5, { the: true, a: 'Sistine Chapel|The Creation of Adam|Creation of Adam' }],
  ['school_of_athens', 'The School of Athens', 'painting', 4, { a: 'School of Athens' }],
  ['birth_of_venus', 'The Birth of Venus', 'painting', 5, { a: 'Birth of Venus' }],
  ['night_watch', 'The Night Watch', 'painting', 4, { a: 'Night Watch' }],
  ['pearl_earring', 'Girl with a Pearl Earring', 'painting', 5],
  ['starry_night', 'The Starry Night', 'painting', 5, { a: 'Starry Night' }],
  ['impression_sunrise', 'Impression, Sunrise', 'painting', 4, { a: 'Impression Sunrise|Impression soleil levant' }],
  ['olympia', 'Olympia', 'painting', 3],
  ['guernica', 'Guernica', 'painting', 5],
  ['persistence', 'The Persistence of Memory', 'painting', 5, { a: 'Persistence of Memory|Melting clocks' }],
  ['treachery', 'The Treachery of Images', 'painting', 4, { a: 'Ceci n est pas une pipe|This is not a pipe|Treachery of Images' }],
  ['the_scream', 'The Scream', 'painting', 5, { a: 'Scream|Skrik' }],
  ['the_kiss', 'The Kiss', 'painting', 4, { a: 'Der Kuss' }],
  ['campbell', "Campbell's Soup Cans", 'painting', 4, { a: 'Campbells Soup Cans|Campbell Soup' }],
  ['great_wave', 'The Great Wave off Kanagawa', 'painting', 5, { a: 'Great Wave|The Great Wave|Under the Wave off Kanagawa' }],
  ['third_of_may', 'The Third of May 1808', 'painting', 3, { a: 'Third of May' }],
  ['las_meninas', 'Las Meninas', 'painting', 4],
  ['garden_delights', 'The Garden of Earthly Delights', 'painting', 4, { a: 'Garden of Earthly Delights' }],
  ['tower_babel', 'The Tower of Babel', 'painting', 3, { a: 'Tower of Babel' }],
  ['arnolfini', 'Arnolfini Portrait', 'painting', 3, { the: true, a: 'The Arnolfini Marriage' }],
  ['nighthawks', 'Nighthawks', 'painting', 4],
  ['black_square', 'Black Square', 'painting', 3],
  ['the_thinker', 'The Thinker', 'sculpture', 5, { a: 'Le Penseur|Thinker' }],
  ['bird_in_space', 'Bird in Space', 'sculpture', 2],
  ['the_kiss_brancusi', 'The Kiss (Brancusi)', 'sculpture', 2],
  ['sunflowers', 'Sunflowers', 'painting', 4],
]);

const buildings = entities('art', [
  ['eiffel_tower', 'Eiffel Tower', 'building', 5, { the: true, a: 'Tour Eiffel' }],
  ['sagrada_familia', 'Sagrada Familia', 'building', 5, { the: true, a: 'Basilica de la Sagrada Familia' }],
  ['statue_of_liberty', 'Statue of Liberty', 'sculpture', 5, { the: true, a: 'Liberty Enlightening the World' }],
  ['colosseum', 'Colosseum', 'building', 5, { the: true, a: 'Flavian Amphitheatre|Coliseum' }],
  ['parthenon', 'Parthenon', 'building', 5, { the: true }],
  ['taj_mahal', 'Taj Mahal', 'building', 5, { the: true }],
  ['sydney_opera_house', 'Sydney Opera House', 'building', 5, { the: true }],
  ['louvre_pyramid', 'Louvre Pyramid', 'building', 4, { the: true, a: 'Pyramide du Louvre' }],
  ['st_pauls', "St Paul's Cathedral", 'building', 4, { a: 'Saint Pauls Cathedral|St Pauls' }],
  ['hagia_sophia', 'Hagia Sophia', 'building', 5, { a: 'Ayasofya' }],
  ['suleymaniye', 'Suleymaniye Mosque', 'building', 3, { the: true }],
  ['guggenheim_bilbao', 'Guggenheim Museum Bilbao', 'museum', 4, { the: true, a: 'Guggenheim Bilbao' }],
  ['guggenheim_ny', 'Solomon R. Guggenheim Museum', 'museum', 4, { the: true, a: 'Guggenheim Museum|Guggenheim New York' }],
  ['fallingwater', 'Fallingwater', 'building', 3],
  ['villa_savoye', 'Villa Savoye', 'building', 3, { the: true }],
  ['florence_cathedral', 'Florence Cathedral', 'building', 4, { a: 'Duomo|Santa Maria del Fiore|Il Duomo di Firenze' }],
  ['brandenburg_gate', 'Brandenburg Gate', 'building', 5, { the: true, a: 'Brandenburger Tor' }],
  ['empire_state', 'Empire State Building', 'building', 5, { the: true }],
  ['maxxi', 'MAXXI', 'museum', 2, { a: 'National Museum of 21st Century Arts' }],
  ['bauhaus_building', 'Bauhaus Dessau', 'building', 2, { a: 'Bauhaus Building' }],
]);

const museums = entities('art', [
  ['louvre', 'Louvre', 'museum', 5, { the: true, a: 'Musee du Louvre|The Louvre' }],
  ['uffizi', 'Uffizi Gallery', 'museum', 4, { the: true, a: 'Uffizi|Galleria degli Uffizi' }],
  ['prado', 'Prado Museum', 'museum', 4, { the: true, a: 'Prado|Museo del Prado' }],
  ['rijksmuseum', 'Rijksmuseum', 'museum', 4, { the: true }],
  ['moma', 'Museum of Modern Art', 'museum', 4, { the: true, a: 'MoMA' }],
  ['hermitage', 'Hermitage Museum', 'museum', 4, { the: true, a: 'The Hermitage|State Hermitage|Hermitage' }],
  ['british_museum', 'British Museum', 'museum', 5, { the: true }],
  ['national_gallery', 'National Gallery', 'museum', 4, { the: true, a: 'National Gallery London' }],
  ['orsay', "Musee d'Orsay", 'museum', 4, { the: true, a: 'Orsay|Musee dOrsay' }],
  ['reina_sofia', 'Museo Reina Sofia', 'museum', 3, { the: true, a: 'Reina Sofia' }],
  ['belvedere', 'Belvedere', 'museum', 3, { the: true, a: 'Belvedere Museum|Upper Belvedere' }],
  ['mauritshuis', 'Mauritshuis', 'museum', 3, { the: true }],
  ['vatican_museums', 'Vatican Museums', 'museum', 4, { the: true, a: 'Musei Vaticani' }],
  ['tretyakov', 'Tretyakov Gallery', 'museum', 3, { the: true, a: 'State Tretyakov Gallery|Tretyakov' }],
  ['national_museum_oslo', 'National Museum of Norway', 'museum', 2, { the: true, a: 'Nasjonalmuseet|National Museum Oslo' }],
  ['art_institute', 'Art Institute of Chicago', 'museum', 3, { the: true }],
  ['accademia', "Galleria dell'Accademia", 'museum', 3, { the: true, a: 'Accademia Gallery|Accademia' }],
  ['khm', 'Kunsthistorisches Museum', 'museum', 3, { the: true, a: 'KHM|Museum of Fine Arts Vienna' }],
  ['musee_rodin', 'Musee Rodin', 'museum', 2, { the: true, a: 'Rodin Museum' }],
  ['marmottan', 'Musee Marmottan Monet', 'museum', 2, { the: true, a: 'Marmottan' }],
  ['lacma', 'Los Angeles County Museum of Art', 'museum', 3, { the: true, a: 'LACMA' }],
  ['santa_maria_grazie', 'Santa Maria delle Grazie', 'building', 3, { a: 'Santa Maria delle Grazie Milan' }],
  ['st_peters', "St. Peter's Basilica", 'building', 5, { a: 'Saint Peters Basilica|St Peters Basilica' }],
]);

const movementsA = entities('art', [
  ['impressionism', 'Impressionism', 'movement', 5],
  ['post_impressionism', 'Post-Impressionism', 'movement', 3],
  ['cubism', 'Cubism', 'movement', 5],
  ['surrealism', 'Surrealism', 'movement', 5],
  ['renaissance', 'Renaissance', 'movement', 5, { the: true, a: 'Italian Renaissance|High Renaissance' }],
  ['baroque', 'Baroque', 'movement', 4],
  ['expressionism', 'Expressionism', 'movement', 4],
  ['art_nouveau', 'Art Nouveau', 'movement', 4, { a: 'Jugendstil|Modernisme|Secession|Vienna Secession' }],
  ['bauhaus', 'Bauhaus', 'movement', 4, { the: true }],
  ['pop_art', 'Pop art', 'movement', 4],
  ['suprematism', 'Suprematism', 'movement', 2],
  ['de_stijl', 'De Stijl', 'movement', 2, { a: 'Neoplasticism' }],
  ['ukiyo_e', 'Ukiyo-e', 'movement', 3, { a: 'Ukiyoe' }],
  ['romanticism', 'Romanticism', 'movement', 4],
  ['modernism_arch', 'Modernist architecture', 'movement', 3, { a: 'Modern architecture|International Style' }],
  ['deconstructivism', 'Deconstructivism', 'movement', 2],
]);

const placesA = entities('geography', [
  ['limoges', 'Limoges', 'city', 2],
  ['aix', 'Aix-en-Provence', 'city', 2],
  ['lessines', 'Lessines', 'city', 1],
  ['loten', 'Loten', 'city', 1],
  ['tulln', 'Tulln', 'city', 1],
  ['amersfoort', 'Amersfoort', 'city', 1],
  ['pittsburgh', 'Pittsburgh', 'city', 3],
  ['guanajuato', 'Guanajuato', 'city', 2],
  ['fuendetodos', 'Fuendetodos', 'city', 1],
  ['heraklion', 'Heraklion', 'city', 2, { a: 'Candia' }],
  ['den_bosch', "'s-Hertogenbosch", 'city', 1, { a: 'Den Bosch|Hertogenbosch' }],
  ['nuremberg', 'Nuremberg', 'city', 3, { a: 'Nurnberg' }],
  ['maaseik', 'Maaseik', 'city', 1],
  ['nyack', 'Nyack', 'city', 1],
  ['vitebsk', 'Vitebsk', 'city', 2],
  ['hobita', 'Hobita', 'city', 1],
  ['ivancice', 'Ivancice', 'city', 1],
  ['reus', 'Reus', 'city', 1],
  ['dijon', 'Dijon', 'city', 2],
  ['colmar', 'Colmar', 'city', 2],
  ['la_chaux', 'La Chaux-de-Fonds', 'city', 1],
  ['richland_center', 'Richland Center', 'city', 1],
  ['toronto', 'Toronto', 'city', 4],
  ['guangzhou', 'Guangzhou', 'city', 3, { a: 'Canton' }],
  ['east_knoyle', 'East Knoyle', 'city', 1],
  ['agra', 'Agra', 'city', 3],
  ['bilbao', 'Bilbao', 'city', 3],
  ['poissy', 'Poissy', 'city', 1],
  ['mill_run', 'Mill Run', 'city', 1],
  ['leiden', 'Leiden', 'city', 2],
  ['pieve', 'Pieve di Cadore', 'city', 1],
  ['caravaggio_town', 'Caravaggio', 'city', 1],
  ['agirnas', 'Agirnas', 'city', 1],
  ['vatican_city', 'Vatican City', 'city', 4, { a: 'Vatican|Holy See' }],
  ['auvers', 'Auvers-sur-Oise', 'city', 1],
]);

const artLinks = links(`
limoges city_in france
aix city_in france
lessines city_in belgium
loten city_in norway
tulln city_in austria
amersfoort city_in netherlands
pittsburgh city_in usa
guanajuato city_in mexico
fuendetodos city_in spain
heraklion city_in greece
den_bosch city_in netherlands
nuremberg city_in germany
maaseik city_in belgium
nyack city_in usa
vitebsk city_in belarus
hobita city_in romania
ivancice city_in czechia
reus city_in spain
dijon city_in france
colmar city_in france
la_chaux city_in switzerland
richland_center city_in usa
toronto city_in canada
guangzhou city_in china
east_knoyle city_in uk
agra city_in india
bilbao city_in spain
poissy city_in france
mill_run city_in usa
leiden city_in netherlands
pieve city_in italy
caravaggio_town city_in italy
agirnas city_in turkey
auvers city_in france

leonardo born_city vinci
michelangelo born_city caprese
raphael born_city urbino
botticelli born_city florence
caravaggio born_city milan
titian born_city pieve
rembrandt born_city leiden
vermeer born_city delft
van_gogh born_city zundert
van_gogh died_city auvers
monet born_city paris
renoir born_city limoges
degas born_city paris
manet born_city paris
cezanne born_city aix
gauguin born_city paris
picasso born_city malaga
braque born_country france
dali born_city figueres
magritte born_city lessines
munch born_city loten
klimt born_city vienna
klimt born_state austrian_empire
schiele born_city tulln
schiele born_state austria_hungary
kandinsky born_city moscow
mondrian born_city amersfoort
warhol born_city pittsburgh
frida_kahlo born_city mexico_city
diego_rivera born_city guanajuato
hokusai born_city tokyo
goya born_city fuendetodos
velazquez born_city seville
el_greco born_city heraklion
bosch born_city den_bosch
durer born_city nuremberg
van_eyck born_city maaseik
turner born_city london
hopper born_city nyack
malevich born_city kyiv
chagall born_city vitebsk
rodin born_city paris
brancusi born_city hobita
bernini born_city naples
mucha born_city ivancice
mucha born_state austrian_empire
gaudi born_city reus
gustave_eiffel born_city dijon
bartholdi born_city colmar
le_corbusier born_city la_chaux
gropius born_city berlin
mies born_city aachen
frank_lloyd_wright born_city richland_center
zaha_hadid born_city baghdad
gehry born_city toronto
utzon born_city copenhagen
im_pei born_city guangzhou
wren born_city east_knoyle
brunelleschi born_city florence
sinan born_city agirnas
andre_breton born_country france

mona_lisa painted_by leonardo
last_supper painted_by leonardo
sistine_ceiling painted_by michelangelo
school_of_athens painted_by raphael
birth_of_venus painted_by botticelli
night_watch painted_by rembrandt
pearl_earring painted_by vermeer
starry_night painted_by van_gogh
sunflowers painted_by van_gogh
impression_sunrise painted_by monet
olympia painted_by manet
guernica painted_by picasso
persistence painted_by dali
treachery painted_by magritte
the_scream painted_by munch
the_kiss painted_by klimt
campbell painted_by warhol
great_wave painted_by hokusai
third_of_may painted_by goya
las_meninas painted_by velazquez
garden_delights painted_by bosch
tower_babel painted_by bruegel
arnolfini painted_by van_eyck
nighthawks painted_by hopper
black_square painted_by malevich
david sculpted_by michelangelo
pieta sculpted_by michelangelo
the_thinker sculpted_by rodin
bird_in_space sculpted_by brancusi
the_kiss_brancusi sculpted_by brancusi
statue_of_liberty designed_by bartholdi gustave_eiffel

mona_lisa held_in louvre
school_of_athens held_in vatican_museums
birth_of_venus held_in uffizi
night_watch held_in rijksmuseum
pearl_earring held_in mauritshuis
starry_night held_in moma
impression_sunrise held_in marmottan
olympia held_in orsay
guernica held_in reina_sofia
persistence held_in moma
treachery held_in lacma
the_scream held_in national_museum_oslo
the_kiss held_in belvedere
campbell held_in moma
third_of_may held_in prado
las_meninas held_in prado
garden_delights held_in prado
tower_babel held_in khm
arnolfini held_in national_gallery
nighthawks held_in art_institute
black_square held_in tretyakov
david held_in accademia
the_thinker held_in musee_rodin

birth_of_venus based_on venus_god
guernica based_on bombing_guernica

eiffel_tower designed_by gustave_eiffel
sagrada_familia designed_by gaudi
sydney_opera_house designed_by utzon
louvre_pyramid designed_by im_pei
st_pauls designed_by wren
suleymaniye designed_by sinan
guggenheim_bilbao designed_by gehry
guggenheim_ny designed_by frank_lloyd_wright
fallingwater designed_by frank_lloyd_wright
villa_savoye designed_by le_corbusier
florence_cathedral designed_by brunelleschi
maxxi designed_by zaha_hadid
bauhaus_building designed_by gropius
st_peters designed_by michelangelo bramante bernini raphael

eiffel_tower located_in paris
sagrada_familia located_in barcelona
statue_of_liberty located_in new_york
colosseum located_in rome
parthenon located_in athens
taj_mahal located_in agra
sydney_opera_house located_in sydney
louvre_pyramid located_in paris
st_pauls located_in london
hagia_sophia located_in istanbul
suleymaniye located_in istanbul
guggenheim_bilbao located_in bilbao
guggenheim_ny located_in new_york
fallingwater located_in mill_run
villa_savoye located_in poissy
florence_cathedral located_in florence
brandenburg_gate located_in berlin
empire_state located_in new_york
maxxi located_in rome
bauhaus_building located_in dessau
louvre located_in paris
uffizi located_in florence
prado located_in madrid
rijksmuseum located_in amsterdam
moma located_in new_york
hermitage located_in saint_petersburg
british_museum located_in london
national_gallery located_in london
orsay located_in paris
reina_sofia located_in madrid
belvedere located_in vienna
mauritshuis located_in the_hague
vatican_museums located_in vatican_city
tretyakov located_in moscow
national_museum_oslo located_in oslo
art_institute located_in chicago
accademia located_in florence
khm located_in vienna
musee_rodin located_in paris
marmottan located_in paris
lacma located_in los_angeles
santa_maria_grazie located_in milan
st_peters located_in vatican_city

hermitage founded_by catherine_the_great
bauhaus founded_by gropius
surrealism founded_by andre_breton
suprematism founded_by malevich
impressionism named_after impression_sunrise

leonardo movement renaissance
michelangelo movement renaissance
raphael movement renaissance
botticelli movement renaissance
titian movement renaissance
durer movement renaissance
brunelleschi movement renaissance
caravaggio movement baroque
rembrandt movement baroque
vermeer movement baroque
velazquez movement baroque
bernini movement baroque
monet movement impressionism
renoir movement impressionism
degas movement impressionism
manet movement impressionism
van_gogh movement post_impressionism
cezanne movement post_impressionism
gauguin movement post_impressionism
picasso movement cubism
braque movement cubism
dali movement surrealism
magritte movement surrealism
andre_breton movement surrealism
frida_kahlo movement surrealism
munch movement expressionism
schiele movement expressionism
kandinsky movement expressionism bauhaus
klimt movement art_nouveau
mucha movement art_nouveau
gaudi movement art_nouveau
gropius movement bauhaus modernism_arch
mies movement bauhaus modernism_arch
le_corbusier movement modernism_arch
warhol movement pop_art
malevich movement suprematism
mondrian movement de_stijl
hokusai movement ukiyo_e
turner movement romanticism
goya movement romanticism
beethoven movement romanticism
chopin movement romanticism
byron movement romanticism
zaha_hadid movement deconstructivism
gehry movement deconstructivism
`);

const artExtra = entities('art', [
  ['bramante', 'Donato Bramante', 'person', 2, { t: 'architect', a: 'Bramante' }],
]);
const artHist = entities('history', [
  ['bombing_guernica', 'Bombing of Guernica', 'event', 3, { the: true }],
  ['guernica_town', 'Guernica', 'city', 2, { a: 'Gernika', d: 'geography' }],
]);
const artHistLinks = links(`
guernica_town city_in spain
bombing_guernica event_place guernica_town
bramante born_country italy
`);

const artFacts = facts([
  ['impressionism', 'named_after', 'impression_sunrise', {
    note: "Impressionism took its name from a critic's jibe at Monet's Impression, Sunrise (1872).",
  }],
  ['statue_of_liberty', 'designed_by', 'gustave_eiffel', {
    note: 'Bartholdi designed the Statue of Liberty; Gustave Eiffel engineered its internal iron framework.',
  }],
  ['brancusi', 'born_city', 'hobita', { note: 'Constantin Brâncuși was born in 1876 in Hobița, Romania.' }],
]);

export default module(artists, paintings, buildings, museums, movementsA, placesA, artExtra, artHist, artLinks, artHistLinks, artFacts);
