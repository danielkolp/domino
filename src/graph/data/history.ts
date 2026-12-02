import { entities, facts, links, module } from '../dsl';

const states = entities('history', [
  ['austria_hungary', 'Austria-Hungary', 'state', 4, { a: 'Austro-Hungarian Empire|Austro-Hungarian Monarchy|Dual Monarchy|Austria Hungary' }],
  ['austrian_empire', 'Austrian Empire', 'state', 3, { the: true, a: 'Empire of Austria' }],
  ['ottoman_empire', 'Ottoman Empire', 'state', 5, { the: true, a: 'Ottomans|Turkish Empire' }],
  ['roman_empire', 'Roman Empire', 'state', 5, { the: true, a: 'Ancient Rome|Rome|Roman Republic' }],
  ['byzantine_empire', 'Byzantine Empire', 'state', 4, { the: true, a: 'Byzantium|Eastern Roman Empire' }],
  ['holy_roman_empire', 'Holy Roman Empire', 'state', 4, { the: true, a: 'HRE' }],
  ['mongol_empire', 'Mongol Empire', 'state', 4, { the: true, a: 'Mongols' }],
  ['russian_empire', 'Russian Empire', 'state', 4, { the: true, a: 'Imperial Russia|Tsarist Russia' }],
  ['soviet_union', 'Soviet Union', 'state', 5, { the: true, a: 'USSR|U.S.S.R.|Union of Soviet Socialist Republics' }],
  ['yugoslavia', 'Yugoslavia', 'state', 4, { a: 'Kingdom of Serbs, Croats and Slovenes|Kingdom of Yugoslavia|SFRY' }],
  ['czechoslovakia', 'Czechoslovakia', 'state', 4 ],
  ['prussia', 'Prussia', 'state', 4, { a: 'Kingdom of Prussia' }],
  ['german_empire', 'German Empire', 'state', 3, { the: true, a: 'Imperial Germany|Second Reich|Kaiserreich' }],
  ['macedon', 'Macedon', 'state', 3, { a: 'Macedonia|Ancient Macedonia|Kingdom of Macedon' }],
  ['french_empire', 'First French Empire', 'state', 3, { the: true, a: 'French Empire|Napoleonic Empire' }],
  ['inca_empire', 'Inca Empire', 'state', 4, { the: true, a: 'Incas|Tawantinsuyu' }],
  ['aztec_empire', 'Aztec Empire', 'state', 4, { the: true, a: 'Aztecs' }],
  ['achaemenid_empire', 'Achaemenid Empire', 'state', 3, { the: true, a: 'Persian Empire|First Persian Empire' }],
  ['polish_lithuanian', 'Polish-Lithuanian Commonwealth', 'state', 2, { the: true, a: 'Commonwealth of Both Nations|Rzeczpospolita' }],
]);

const rulers = entities('history', [
  ['franz_joseph', 'Franz Joseph I', 'person', 3, { t: 'ruler', a: 'Franz Joseph|Francis Joseph|Emperor Franz Joseph' }],
  ['franz_ferdinand', 'Archduke Franz Ferdinand', 'person', 4, { a: 'Franz Ferdinand|Franz Ferdinand of Austria' }],
  ['gavrilo_princip', 'Gavrilo Princip', 'person', 3, { a: 'Princip' }],
  ['napoleon', 'Napoleon Bonaparte', 'person', 5, { t: 'ruler', a: 'Napoleon|Napoleon I|Bonaparte' }],
  ['alexander_the_great', 'Alexander the Great', 'person', 5, { t: 'ruler', a: 'Alexander III of Macedon|Alexander' }],
  ['augustus', 'Augustus', 'person', 4, { t: 'ruler', a: 'Octavian|Caesar Augustus|Octavius' }],
  ['julius_caesar', 'Julius Caesar', 'person', 5, { a: 'Caesar|Gaius Julius Caesar' }],
  ['constantine', 'Constantine the Great', 'person', 4, { t: 'ruler', a: 'Constantine I|Constantine' }],
  ['justinian', 'Justinian I', 'person', 3, { t: 'ruler', a: 'Justinian|Justinian the Great' }],
  ['suleiman', 'Suleiman the Magnificent', 'person', 3, { t: 'ruler', a: 'Suleiman I|Suleiman' }],
  ['mehmed_ii', 'Mehmed II', 'person', 3, { t: 'ruler', a: 'Mehmed the Conqueror|Mehmet II' }],
  ['genghis_khan', 'Genghis Khan', 'person', 5, { t: 'ruler', a: 'Chinggis Khan|Temujin' }],
  ['kublai_khan', 'Kublai Khan', 'person', 4, { t: 'ruler', a: 'Kublai|Khubilai Khan' }],
  ['peter_the_great', 'Peter the Great', 'person', 4, { t: 'ruler', a: 'Peter I|Peter I of Russia' }],
  ['catherine_the_great', 'Catherine the Great', 'person', 4, { t: 'ruler', a: 'Catherine II' }],
  ['queen_victoria', 'Queen Victoria', 'person', 5, { t: 'ruler', a: 'Victoria' }],
  ['charlemagne', 'Charlemagne', 'person', 4, { t: 'ruler', a: 'Charles the Great|Karl der Grosse|Charles I' }],
  ['philip_ii', 'Philip II of Spain', 'person', 3, { t: 'ruler', a: 'Philip II|Felipe II' }],
  ['louis_xiv', 'Louis XIV', 'person', 4, { t: 'ruler', a: 'Sun King|Louis the Great' }],
  ['stalin', 'Joseph Stalin', 'person', 5, { t: 'ruler', a: 'Stalin|Iosif Stalin' }],
  ['lenin', 'Vladimir Lenin', 'person', 5, { a: 'Lenin|Vladimir Ilyich Ulyanov' }],
  ['ataturk', 'Mustafa Kemal Ataturk', 'person', 4, { a: 'Ataturk|Mustafa Kemal' }],
  ['tito', 'Josip Broz Tito', 'person', 3, { t: 'ruler', a: 'Tito' }],
  ['frederick_the_great', 'Frederick the Great', 'person', 3, { t: 'ruler', a: 'Frederick II of Prussia|Frederick II' }],
  ['wilhelm_ii', 'Wilhelm II', 'person', 3, { t: 'ruler', a: 'Kaiser Wilhelm II|Kaiser Wilhelm|William II' }],
  ['bismarck', 'Otto von Bismarck', 'person', 4, { a: 'Bismarck' }],
  ['cyrus_the_great', 'Cyrus the Great', 'person', 3, { t: 'ruler', a: 'Cyrus II|Cyrus' }],
  ['montezuma', 'Moctezuma II', 'person', 3, { t: 'ruler', a: 'Montezuma|Montezuma II|Moctezuma' }],
  ['atahualpa', 'Atahualpa', 'person', 2, { t: 'ruler' }],
  ['hernan_cortes', 'Hernan Cortes', 'person', 4, { t: 'explorer', a: 'Cortes|Hernando Cortes|Cortez' }],
  ['francisco_pizarro', 'Francisco Pizarro', 'person', 3, { t: 'explorer', a: 'Pizarro' }],
  ['vespucci', 'Amerigo Vespucci', 'person', 4, { t: 'explorer', a: 'Vespucci' }],
  ['columbus', 'Christopher Columbus', 'person', 5, { t: 'explorer', a: 'Columbus|Cristoforo Colombo|Cristobal Colon' }],
  ['magellan', 'Ferdinand Magellan', 'person', 4, { t: 'explorer', a: 'Magellan|Fernao de Magalhaes' }],
  ['vasco_da_gama', 'Vasco da Gama', 'person', 4, { t: 'explorer', a: 'da Gama' }],
  ['marco_polo', 'Marco Polo', 'person', 5, { t: 'explorer' }],
  ['james_cook', 'James Cook', 'person', 4, { t: 'explorer', a: 'Captain Cook|Captain James Cook' }],
  ['bolivar', 'Simon Bolivar', 'person', 4, { a: 'Bolivar|El Libertador' }],
  ['george_washington', 'George Washington', 'person', 5, {}],
  ['mckinley', 'William McKinley', 'person', 2, { a: 'McKinley' }],
  ['george_everest', 'George Everest', 'person', 2, { a: 'Sir George Everest' }],
  ['kosciuszko_t', 'Tadeusz Kosciuszko', 'person', 3, { a: 'Kosciuszko|Thaddeus Kosciuszko' }],
  ['roald_amundsen', 'Roald Amundsen', 'person', 4, { t: 'explorer', a: 'Amundsen' }],
]);

const events = entities('history', [
  ['ww1', 'World War I', 'event', 5, { a: 'First World War|Great War|WWI|WW1' }],
  ['ww2', 'World War II', 'event', 5, { a: 'Second World War|WWII|WW2' }],
  ['sarajevo_assassination', 'Assassination of Archduke Franz Ferdinand', 'event', 4, { the: true, a: 'Sarajevo assassination|assassination of Franz Ferdinand' }],
  ['fall_of_constantinople', 'Fall of Constantinople', 'event', 4, { the: true, a: 'Conquest of Constantinople|Siege of Constantinople' }],
  ['french_revolution', 'French Revolution', 'event', 5, { the: true }],
  ['russian_revolution', 'October Revolution', 'event', 4, { the: true, a: 'Russian Revolution|Bolshevik Revolution' }],
  ['battle_of_waterloo', 'Battle of Waterloo', 'event', 5, { the: true, a: 'Waterloo' }],
  ['congress_of_vienna', 'Congress of Vienna', 'event', 3, { the: true }],
  ['thirty_years_war', "Thirty Years' War", 'event', 3, { the: true, a: 'Thirty Years War' }],
  ['fall_berlin_wall', 'Fall of the Berlin Wall', 'event', 4, { the: true }],
  ['cuban_missile_crisis', 'Cuban Missile Crisis', 'event', 4, { the: true, a: 'October Crisis|Caribbean Crisis' }],
  ['chernobyl_disaster', 'Chernobyl disaster', 'event', 4, { the: true, a: 'Chernobyl' }],
  ['battle_of_hastings', 'Battle of Hastings', 'event', 4, { the: true, a: 'Hastings' }],
  ['manhattan_project', 'Manhattan Project', 'event', 4, { the: true }],
  ['battle_of_stalingrad', 'Battle of Stalingrad', 'event', 4, { the: true, a: 'Stalingrad' }],
  ['d_day', 'Normandy landings', 'event', 4, { the: true, a: 'D-Day|Operation Overlord|D Day' }],
]);

const treaties = entities('history', [
  ['treaty_versailles', 'Treaty of Versailles', 'treaty', 5, { the: true, a: 'Versailles|Versailles Treaty' }],
  ['treaty_trianon', 'Treaty of Trianon', 'treaty', 2, { the: true, a: 'Trianon|Trianon Treaty' }],
  ['treaty_saint_germain', 'Treaty of Saint-Germain-en-Laye', 'treaty', 2, { the: true, a: 'Treaty of Saint-Germain|Saint-Germain|Treaty of St Germain' }],
  ['treaty_neuilly', 'Treaty of Neuilly-sur-Seine', 'treaty', 1, { the: true, a: 'Treaty of Neuilly|Neuilly' }],
  ['treaty_sevres', 'Treaty of Sèvres', 'treaty', 2, { the: true, a: 'Sevres' }],
  ['treaty_lausanne', 'Treaty of Lausanne', 'treaty', 2, { the: true, a: 'Lausanne' }],
  ['peace_westphalia', 'Peace of Westphalia', 'treaty', 3, { the: true, a: 'Treaty of Westphalia|Westphalia|Treaties of Westphalia' }],
]);

const extraCities = entities('geography', [
  ['pella', 'Pella', 'city', 2],
  ['thessaloniki', 'Thessaloniki', 'city', 3, { a: 'Salonica|Salonika' }],
  ['versailles', 'Versailles', 'city', 3],
  ['lausanne', 'Lausanne', 'city', 3],
  ['waterloo', 'Waterloo', 'city', 2],
  ['hastings', 'Hastings', 'city', 2],
  ['volgograd', 'Volgograd', 'city', 3, { a: 'Stalingrad|Tsaritsyn' }],
  ['pripyat', 'Pripyat', 'city', 2],
  ['karakorum', 'Karakorum', 'city', 2, { a: 'Qaraqorum' }],
  ['cusco', 'Cusco', 'city', 3, { a: 'Cuzco' }],
  ['tenochtitlan', 'Tenochtitlan', 'city', 3],
  ['persepolis', 'Persepolis', 'city', 3],
  ['aachen', 'Aachen', 'city', 2, { a: 'Aix-la-Chapelle' }],
  ['potsdam', 'Potsdam', 'city', 3],
  ['simbirsk', 'Ulyanovsk', 'city', 1, { a: 'Simbirsk' }],
]);

const histLinks = links(`
pella city_in greece
thessaloniki city_in greece
versailles city_in france
lausanne city_in switzerland
waterloo city_in belgium
hastings city_in uk
volgograd city_in russia
pripyat city_in ukraine
karakorum city_in mongolia
cusco city_in peru
tenochtitlan city_in mexico
persepolis city_in iran
aachen city_in germany
potsdam city_in germany
simbirsk city_in russia
volgograd on_river volga

austria_hungary capital_hist vienna budapest
austrian_empire capital_hist vienna
ottoman_empire capital_hist istanbul
roman_empire capital_hist rome
byzantine_empire capital_hist istanbul
mongol_empire capital_hist karakorum
russian_empire capital_hist saint_petersburg
soviet_union capital_hist moscow
yugoslavia capital_hist belgrade
czechoslovakia capital_hist prague
prussia capital_hist berlin
german_empire capital_hist berlin
macedon capital_hist pella
french_empire capital_hist paris
inca_empire capital_hist cusco
aztec_empire capital_hist tenochtitlan
achaemenid_empire capital_hist persepolis
polish_lithuanian capital_hist warsaw krakow

austria_hungary succeeded_by austria hungary czechoslovakia yugoslavia poland
austrian_empire succeeded_by austria_hungary
soviet_union succeeded_by russia ukraine belarus moldova lithuania latvia estonia georgia armenia azerbaijan kazakhstan
yugoslavia succeeded_by serbia croatia slovenia bosnia montenegro north_macedonia
czechoslovakia succeeded_by czechia slovakia
ottoman_empire succeeded_by turkey
russian_empire succeeded_by soviet_union finland poland
holy_roman_empire succeeded_by austrian_empire
prussia succeeded_by german_empire

austria_hungary partitioned_by treaty_trianon treaty_saint_germain
ottoman_empire partitioned_by treaty_sevres treaty_lausanne

treaty_versailles signed_by germany
treaty_trianon signed_by hungary
treaty_saint_germain signed_by austria
treaty_neuilly signed_by bulgaria
treaty_sevres signed_by ottoman_empire
treaty_lausanne signed_by turkey

treaty_trianon gained_under czechoslovakia yugoslavia austria
treaty_saint_germain gained_under italy czechoslovakia yugoslavia
treaty_neuilly gained_under greece yugoslavia
treaty_versailles gained_under france poland belgium denmark

ww1 ended_by treaty_versailles treaty_trianon treaty_saint_germain treaty_neuilly treaty_sevres
thirty_years_war ended_by peace_westphalia

germany participant ww1 ww2
austria_hungary participant ww1
ottoman_empire participant ww1
bulgaria participant ww1 ww2
france participant ww1 ww2
uk participant ww1 ww2
russian_empire participant ww1
italy participant ww1 ww2
usa participant ww1 ww2
serbia participant ww1
belgium participant ww1
romania participant ww1 ww2
japan participant ww1 ww2
greece participant ww1 ww2
portugal participant ww1
soviet_union participant ww2
china participant ww2
poland participant ww2
canada participant ww1 ww2
australia participant ww1 ww2
new_zealand participant ww1 ww2
hungary participant ww2
finland participant ww2

sarajevo_assassination event_place sarajevo
sarajevo_assassination triggered ww1
fall_of_constantinople event_place istanbul
french_revolution event_place france
russian_revolution event_place saint_petersburg
battle_of_waterloo event_place waterloo
congress_of_vienna event_place vienna
thirty_years_war event_place germany
fall_berlin_wall event_place berlin
cuban_missile_crisis event_place cuba
chernobyl_disaster event_place pripyat
battle_of_hastings event_place hastings
battle_of_stalingrad event_place volgograd
d_day event_place france

franz_joseph ruled austria_hungary austrian_empire
napoleon ruled french_empire
alexander_the_great ruled macedon
augustus ruled roman_empire
constantine ruled roman_empire
justinian ruled byzantine_empire
suleiman ruled ottoman_empire
mehmed_ii ruled ottoman_empire
genghis_khan ruled mongol_empire
kublai_khan ruled mongol_empire
peter_the_great ruled russian_empire
catherine_the_great ruled russian_empire
queen_victoria ruled uk
charlemagne ruled holy_roman_empire
philip_ii ruled spain portugal
louis_xiv ruled france
stalin ruled soviet_union
tito ruled yugoslavia
frederick_the_great ruled prussia
wilhelm_ii ruled german_empire prussia
cyrus_the_great ruled achaemenid_empire
montezuma ruled aztec_empire
atahualpa ruled inca_empire

mongol_empire founded_by genghis_khan
soviet_union founded_by lenin
turkey founded_by ataturk
achaemenid_empire founded_by cyrus_the_great
saint_petersburg founded_by peter_the_great
roman_empire founded_by augustus
german_empire founded_by bismarck

alexander_the_great student_of aristotle

franz_joseph born_city vienna
franz_ferdinand born_city graz
franz_ferdinand died_city sarajevo
napoleon born_city ajaccio
alexander_the_great born_city pella
augustus born_city rome
julius_caesar born_city rome
julius_caesar died_city rome
mehmed_ii born_city edirne
suleiman born_city trabzon
peter_the_great born_city moscow
catherine_the_great born_city szczecin
queen_victoria born_city london
louis_xiv born_city saint_germain_en_laye
stalin born_city gori
lenin born_city simbirsk
ataturk born_city thessaloniki
frederick_the_great born_city berlin
wilhelm_ii born_city berlin
bismarck born_country germany
vespucci born_city florence
columbus born_city genoa
magellan born_country portugal
vasco_da_gama born_country portugal
marco_polo born_city venice
james_cook born_country uk
bolivar born_city caracas
george_washington born_country usa
mckinley born_country usa
kosciuszko_t born_country belarus
hernan_cortes born_country spain
francisco_pizarro born_country spain
roald_amundsen born_country norway
tito born_country croatia
gavrilo_princip born_country bosnia
charlemagne died_city aachen
`);

const histCities = entities('geography', [
  ['graz', 'Graz', 'city', 3],
  ['edirne', 'Edirne', 'city', 2, { a: 'Adrianople' }],
  ['trabzon', 'Trabzon', 'city', 2, { a: 'Trebizond' }],
  ['szczecin', 'Szczecin', 'city', 2, { a: 'Stettin' }],
  ['saint_germain_en_laye', 'Saint-Germain-en-Laye', 'city', 1],
]);
const histCityLinks = links(`
graz city_in austria
edirne city_in turkey
trabzon city_in turkey
szczecin city_in poland
saint_germain_en_laye city_in france
`);

const histFacts = facts([
  ['ferdinand_porsche', 'born_state', 'austria_hungary', {
    q: 'In which historical empire was Ferdinand Porsche born?',
    note: 'Ferdinand Porsche was born in 1875 in Maffersdorf, Bohemia, then part of Austria-Hungary.',
  }],
  ['treaty_trianon', 'gained_under', 'romania', {
    q: 'Which country gained Transylvania under the Treaty of Trianon?',
    note: 'The 1920 Treaty of Trianon transferred Transylvania from Hungary to Romania.',
  }],
  ['treaty_trianon', 'signed_by', 'hungary', {
    qi: "Which treaty fixed Hungary's borders after World War I?",
    note: "The 1920 Treaty of Trianon set Hungary's post-war borders, reducing its territory by about two thirds.",
  }],
  ['treaty_versailles', 'signed_by', 'germany', {
    qi: 'Which 1919 treaty formally ended the war between Germany and the Allies?',
    note: 'Germany signed the Treaty of Versailles on 28 June 1919, in the Hall of Mirrors.',
  }],
  ['gavrilo_princip', 'born_country', 'bosnia', {}],
  ['franz_ferdinand', 'died_city', 'sarajevo', {
    q: 'In which city was Archduke Franz Ferdinand assassinated?',
    qi: 'Which Austro-Hungarian archduke was assassinated in Sarajevo in 1914?',
    note: 'Archduke Franz Ferdinand was assassinated in Sarajevo on 28 June 1914.',
  }],
  ['mehmed_ii', 'ruled', 'ottoman_empire', { note: 'Mehmed II conquered Constantinople in 1453.' }],
  ['fall_of_constantinople', 'event_place', 'istanbul', { q: 'Which present-day city fell to the Ottomans in 1453?' }],
]);

export default module(states, rulers, events, treaties, extraCities, histCities, histLinks, histCityLinks, histFacts);
