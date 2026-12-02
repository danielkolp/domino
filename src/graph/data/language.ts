import { entities, facts, links, module } from '../dsl';

const L = (id: string, name: string, fame: number, a?: string) =>
  [id, name, 'language', fame, a ? { a } : undefined] as [string, string, 'language', number, { a: string } | undefined];

const languages = entities(
  'language',
  [
    L('german', 'German', 5, 'Deutsch'),
    L('french', 'French', 5, 'Francais'),
    L('italian', 'Italian', 5, 'Italiano'),
    L('spanish', 'Spanish', 5, 'Castilian|Espanol|Castellano'),
    L('portuguese', 'Portuguese', 5),
    L('english', 'English', 5),
    L('dutch', 'Dutch', 4, 'Nederlands|Flemish'),
    L('romanian', 'Romanian', 4, 'Moldovan'),
    L('polish', 'Polish', 4, 'Polski'),
    L('czech', 'Czech', 4),
    L('slovak', 'Slovak', 3),
    L('hungarian', 'Hungarian', 4, 'Magyar'),
    L('finnish', 'Finnish', 4, 'Suomi'),
    L('estonian', 'Estonian', 3),
    L('swedish', 'Swedish', 4, 'Svenska'),
    L('norwegian', 'Norwegian', 4, 'Bokmal|Nynorsk'),
    L('danish', 'Danish', 4),
    L('icelandic', 'Icelandic', 3),
    L('greek', 'Greek', 5, 'Modern Greek'),
    L('russian', 'Russian', 5),
    L('ukrainian', 'Ukrainian', 4),
    L('belarusian', 'Belarusian', 3),
    L('bulgarian', 'Bulgarian', 3),
    L('serbian', 'Serbian', 3),
    L('croatian', 'Croatian', 3),
    L('bosnian', 'Bosnian', 2),
    L('montenegrin', 'Montenegrin', 1),
    L('slovene', 'Slovene', 2, 'Slovenian'),
    L('macedonian', 'Macedonian', 2),
    L('albanian', 'Albanian', 3, 'Shqip'),
    L('lithuanian', 'Lithuanian', 3),
    L('latvian', 'Latvian', 3, 'Lettish'),
    L('turkish', 'Turkish', 4),
    L('maltese', 'Maltese', 2),
    L('irish', 'Irish', 3, 'Irish Gaelic|Gaeilge|Gaelic'),
    L('luxembourgish', 'Luxembourgish', 2, 'Letzeburgesch'),
    L('romansh', 'Romansh', 1, 'Romansch|Rumantsch'),
    L('arabic', 'Arabic', 5),
    L('hebrew', 'Hebrew', 4),
    L('persian', 'Persian', 4, 'Farsi|Dari'),
    L('pashto', 'Pashto', 2, 'Pashtu'),
    L('kurdish', 'Kurdish', 2),
    L('hindi', 'Hindi', 5),
    L('urdu', 'Urdu', 4),
    L('bengali', 'Bengali', 4, 'Bangla'),
    L('nepali', 'Nepali', 3),
    L('chinese', 'Chinese', 5, 'Mandarin|Mandarin Chinese|Standard Chinese|Putonghua'),
    L('japanese', 'Japanese', 5, 'Nihongo'),
    L('korean', 'Korean', 4),
    L('mongolian', 'Mongolian', 2),
    L('kazakh', 'Kazakh', 2),
    L('georgian', 'Georgian', 2),
    L('armenian', 'Armenian', 3),
    L('azerbaijani', 'Azerbaijani', 2, 'Azeri'),
    L('indonesian', 'Indonesian', 3, 'Bahasa Indonesia'),
    L('vietnamese', 'Vietnamese', 3),
    L('thai', 'Thai', 3),
    L('filipino', 'Filipino', 3, 'Tagalog'),
    L('sinhala', 'Sinhala', 2, 'Sinhalese'),
    L('tamil', 'Tamil', 3),
    L('swahili', 'Swahili', 4, 'Kiswahili'),
    L('amharic', 'Amharic', 3),
    L('berber', 'Berber', 2, 'Tamazight|Amazigh'),
    L('malagasy', 'Malagasy', 2),
    L('afrikaans', 'Afrikaans', 3),
    L('zulu', 'Zulu', 3, 'isiZulu'),
    L('xhosa', 'Xhosa', 2, 'isiXhosa'),
    L('quechua', 'Quechua', 3),
    L('aymara', 'Aymara', 2),
    L('guarani', 'Guarani', 2),
    L('maori', 'Maori', 3, 'Te Reo Maori|Te Reo'),
    L('latin', 'Latin', 5),
  ].map((r) => r as never),
);

const families = entities('language', [
  ['indo_european', 'Indo-European languages', 'family', 4, { dem: 'Indo-European', a: 'Indo-European' }],
  ['germanic', 'Germanic languages', 'family', 4, { dem: 'Germanic', a: 'Germanic' }],
  ['romance', 'Romance languages', 'family', 4, { dem: 'Romance', a: 'Romance|Latin languages' }],
  ['slavic', 'Slavic languages', 'family', 4, { dem: 'Slavic', a: 'Slavic|Slavonic' }],
  ['baltic', 'Baltic languages', 'family', 2, { dem: 'Baltic', a: 'Baltic' }],
  ['celtic', 'Celtic languages', 'family', 3, { dem: 'Celtic', a: 'Celtic' }],
  ['indo_aryan', 'Indo-Aryan languages', 'family', 2, { dem: 'Indo-Aryan', a: 'Indo-Aryan|Indic' }],
  ['iranian', 'Iranian languages', 'family', 2, { dem: 'Iranian', a: 'Iranian' }],
  ['uralic', 'Uralic languages', 'family', 3, { dem: 'Uralic', a: 'Uralic|Finno-Ugric' }],
  ['turkic', 'Turkic languages', 'family', 3, { dem: 'Turkic', a: 'Turkic' }],
  ['afroasiatic', 'Afroasiatic languages', 'family', 3, { dem: 'Afroasiatic', a: 'Afroasiatic|Afro-Asiatic|Semitic|Hamito-Semitic' }],
  ['sino_tibetan', 'Sino-Tibetan languages', 'family', 3, { dem: 'Sino-Tibetan', a: 'Sino-Tibetan' }],
  ['japonic', 'Japonic languages', 'family', 2, { dem: 'Japonic', a: 'Japonic' }],
  ['koreanic', 'Koreanic languages', 'family', 2, { dem: 'Koreanic', a: 'Koreanic' }],
  ['mongolic', 'Mongolic languages', 'family', 2, { dem: 'Mongolic', a: 'Mongolic' }],
  ['kartvelian', 'Kartvelian languages', 'family', 1, { dem: 'Kartvelian', a: 'Kartvelian|South Caucasian' }],
  ['austronesian', 'Austronesian languages', 'family', 3, { dem: 'Austronesian', a: 'Austronesian|Malayo-Polynesian' }],
  ['austroasiatic', 'Austroasiatic languages', 'family', 2, { dem: 'Austroasiatic', a: 'Austroasiatic' }],
  ['kra_dai', 'Kra-Dai languages', 'family', 1, { dem: 'Kra-Dai', a: 'Kra-Dai|Tai-Kadai' }],
  ['dravidian', 'Dravidian languages', 'family', 2, { dem: 'Dravidian', a: 'Dravidian' }],
  ['niger_congo', 'Niger-Congo languages', 'family', 2, { dem: 'Niger-Congo', a: 'Niger-Congo|Bantu' }],
  ['quechuan', 'Quechuan languages', 'family', 1, { dem: 'Quechuan', a: 'Quechuan' }],
  ['aymaran', 'Aymaran languages', 'family', 1, { dem: 'Aymaran', a: 'Aymaran' }],
  ['tupian', 'Tupian languages', 'family', 1, { dem: 'Tupian', a: 'Tupian|Tupi-Guarani' }],
]);

const scripts = entities('language', [
  ['latin_script', 'Latin alphabet', 'script', 5, { the: true, a: 'Latin script|Roman alphabet|Latin' }],
  ['cyrillic', 'Cyrillic script', 'script', 5, { the: true, a: 'Cyrillic|Cyrillic alphabet' }],
  ['greek_alphabet', 'Greek alphabet', 'script', 5, { the: true, a: 'Greek script|Greek' }],
  ['arabic_script', 'Arabic script', 'script', 4, { the: true, a: 'Arabic alphabet|Arabic' }],
  ['hebrew_alphabet', 'Hebrew alphabet', 'script', 4, { the: true, a: 'Hebrew script|Hebrew' }],
  ['devanagari', 'Devanagari', 'script', 3],
  ['bengali_script', 'Bengali script', 'script', 2, { the: true, a: 'Bengali alphabet|Bangla script' }],
  ['hangul', 'Hangul', 'script', 4, { a: 'Hangeul|Korean alphabet|Chosongul' }],
  ['chinese_characters', 'Chinese characters', 'script', 5, { a: 'Hanzi|Kanji|Han characters' }],
  ['kana', 'Kana', 'script', 3, { a: 'Hiragana|Katakana' }],
  ['georgian_script', 'Georgian script', 'script', 2, { the: true, a: 'Mkhedruli|Georgian alphabet' }],
  ['armenian_alphabet', 'Armenian alphabet', 'script', 2, { the: true, a: 'Armenian script' }],
  ['thai_script', 'Thai script', 'script', 2, { the: true, a: 'Thai alphabet' }],
  ['ethiopic', "Ge'ez script", 'script', 2, { the: true, a: 'Ethiopic|Geez|Fidel' }],
  ['mongolian_script', 'Mongolian script', 'script', 1, { the: true, a: 'Traditional Mongolian script' }],
  ['sinhala_script', 'Sinhala script', 'script', 1, { the: true }],
  ['tamil_script', 'Tamil script', 'script', 1, { the: true }],
]);

const people = entities('language', [
  ['saint_cyril', 'Saints Cyril and Methodius', 'person', 3, { a: 'Saint Cyril|Cyril|Cyril and Methodius|Methodius|Constantine the Philosopher', d: 'history' }],
  ['sejong', 'Sejong the Great', 'person', 3, { t: 'ruler', a: 'King Sejong|Sejong', d: 'history' }],
  ['mesrop', 'Mesrop Mashtots', 'person', 1, { a: 'Mesrop|Mashtots', d: 'history' }],
  ['zamenhof', 'L. L. Zamenhof', 'person', 2, { a: 'Zamenhof|Ludwik Zamenhof' }],
  ['esperanto', 'Esperanto', 'language', 4],
  ['tolkien_elvish', 'Quenya', 'language', 2, { a: 'Elvish|Sindarin' }],
]);

const langLinks = links(`
germany official_language german
france official_language french
italy official_language italian
spain official_language spanish
portugal official_language portuguese
uk official_language english
ireland official_language irish english
netherlands official_language dutch
belgium official_language dutch french german
luxembourg official_language luxembourgish french german
switzerland official_language german french italian romansh
austria official_language german
poland official_language polish
czechia official_language czech
slovakia official_language slovak
hungary official_language hungarian
romania official_language romanian
bulgaria official_language bulgarian
serbia official_language serbian
croatia official_language croatian
slovenia official_language slovene
bosnia official_language bosnian croatian serbian
montenegro official_language montenegrin serbian bosnian albanian croatian
north_macedonia official_language macedonian albanian
albania official_language albanian
greece official_language greek
cyprus official_language greek turkish
ukraine official_language ukrainian
belarus official_language belarusian russian
moldova official_language romanian
lithuania official_language lithuanian
latvia official_language latvian
estonia official_language estonian
finland official_language finnish swedish
sweden official_language swedish
norway official_language norwegian
denmark official_language danish
iceland official_language icelandic
russia official_language russian
turkey official_language turkish
malta official_language maltese english
china official_language chinese
japan official_language japanese
south_korea official_language korean
north_korea official_language korean
india official_language hindi english
pakistan official_language urdu english
nepal official_language nepali
bangladesh official_language bengali
afghanistan official_language pashto persian
mongolia official_language mongolian
kazakhstan official_language kazakh russian
iran official_language persian
iraq official_language arabic kurdish
israel official_language hebrew
saudi_arabia official_language arabic
georgia official_language georgian
armenia official_language armenian
azerbaijan official_language azerbaijani
indonesia official_language indonesian
vietnam official_language vietnamese
thailand official_language thai
philippines official_language filipino english
sri_lanka official_language sinhala tamil
egypt official_language arabic
sudan official_language arabic english
libya official_language arabic
tunisia official_language arabic
algeria official_language arabic berber
morocco official_language arabic berber
nigeria official_language english
ethiopia official_language amharic
kenya official_language swahili english
tanzania official_language swahili english
madagascar official_language malagasy french
south_africa official_language afrikaans english zulu xhosa
usa official_language english
canada official_language english french
mexico official_language spanish
cuba official_language spanish
brazil official_language portuguese
argentina official_language spanish
chile official_language spanish
peru official_language spanish quechua aymara
bolivia official_language spanish quechua aymara guarani
colombia official_language spanish
venezuela official_language spanish
australia official_language english
new_zealand official_language english maori

german language_family germanic indo_european
english language_family germanic indo_european
dutch language_family germanic indo_european
swedish language_family germanic indo_european
norwegian language_family germanic indo_european
danish language_family germanic indo_european
icelandic language_family germanic indo_european
luxembourgish language_family germanic indo_european
afrikaans language_family germanic indo_european
french language_family romance indo_european
italian language_family romance indo_european
spanish language_family romance indo_european
portuguese language_family romance indo_european
romanian language_family romance indo_european
romansh language_family romance indo_european
latin language_family indo_european
polish language_family slavic indo_european
czech language_family slavic indo_european
slovak language_family slavic indo_european
russian language_family slavic indo_european
ukrainian language_family slavic indo_european
belarusian language_family slavic indo_european
bulgarian language_family slavic indo_european
serbian language_family slavic indo_european
croatian language_family slavic indo_european
bosnian language_family slavic indo_european
montenegrin language_family slavic indo_european
slovene language_family slavic indo_european
macedonian language_family slavic indo_european
lithuanian language_family baltic indo_european
latvian language_family baltic indo_european
irish language_family celtic indo_european
greek language_family indo_european
albanian language_family indo_european
armenian language_family indo_european
hindi language_family indo_aryan indo_european
urdu language_family indo_aryan indo_european
bengali language_family indo_aryan indo_european
nepali language_family indo_aryan indo_european
sinhala language_family indo_aryan indo_european
persian language_family iranian indo_european
pashto language_family iranian indo_european
kurdish language_family iranian indo_european
hungarian language_family uralic
finnish language_family uralic
estonian language_family uralic
turkish language_family turkic
azerbaijani language_family turkic
kazakh language_family turkic
arabic language_family afroasiatic
hebrew language_family afroasiatic
maltese language_family afroasiatic
amharic language_family afroasiatic
berber language_family afroasiatic
chinese language_family sino_tibetan
japanese language_family japonic
korean language_family koreanic
mongolian language_family mongolic
georgian language_family kartvelian
indonesian language_family austronesian
filipino language_family austronesian
malagasy language_family austronesian
maori language_family austronesian
vietnamese language_family austroasiatic
thai language_family kra_dai
tamil language_family dravidian
swahili language_family niger_congo
zulu language_family niger_congo
xhosa language_family niger_congo
quechua language_family quechuan
aymara language_family aymaran
guarani language_family tupian

german script latin_script
french script latin_script
italian script latin_script
spanish script latin_script
portuguese script latin_script
english script latin_script
dutch script latin_script
romanian script latin_script
polish script latin_script
czech script latin_script
slovak script latin_script
hungarian script latin_script
finnish script latin_script
estonian script latin_script
swedish script latin_script
norwegian script latin_script
danish script latin_script
icelandic script latin_script
lithuanian script latin_script
latvian script latin_script
turkish script latin_script
maltese script latin_script
irish script latin_script
luxembourgish script latin_script
romansh script latin_script
croatian script latin_script
slovene script latin_script
albanian script latin_script
azerbaijani script latin_script
indonesian script latin_script
vietnamese script latin_script
filipino script latin_script
swahili script latin_script
malagasy script latin_script
afrikaans script latin_script
zulu script latin_script
xhosa script latin_script
quechua script latin_script
aymara script latin_script
guarani script latin_script
maori script latin_script
latin script latin_script
russian script cyrillic
ukrainian script cyrillic
belarusian script cyrillic
bulgarian script cyrillic
macedonian script cyrillic
serbian script cyrillic latin_script
bosnian script latin_script cyrillic
montenegrin script cyrillic latin_script
kazakh script cyrillic latin_script
mongolian script cyrillic mongolian_script
greek script greek_alphabet
arabic script arabic_script
persian script arabic_script
urdu script arabic_script
pashto script arabic_script
kurdish script arabic_script latin_script
berber script latin_script
hebrew script hebrew_alphabet
hindi script devanagari
nepali script devanagari
bengali script bengali_script
korean script hangul
chinese script chinese_characters
japanese script chinese_characters kana
georgian script georgian_script
armenian script armenian_alphabet
thai script thai_script
amharic script ethiopic
sinhala script sinhala_script
tamil script tamil_script

cyrillic named_after saint_cyril
saint_cyril born_city thessaloniki
hangul invented_by sejong
armenian_alphabet invented_by mesrop
esperanto developed_by zamenhof
zamenhof born_city bialystok
tolkien_elvish developed_by tolkien
`);

const langCities = entities('geography', [['bialystok', 'Bialystok', 'city', 2]]);
const langCityLinks = links(`bialystok city_in poland`);

const langFacts = facts([
  ['cyrillic', 'named_after', 'saint_cyril', {
    note: 'The Cyrillic script is named after Saint Cyril, who with his brother Methodius created the Glagolitic alphabet.',
  }],
  ['hungarian', 'language_family', 'uralic', {
    note: 'Hungarian is a Uralic (Finno-Ugric) language, distantly related to Finnish and Estonian — not to its Slavic or Germanic neighbours.',
  }],
  ['malagasy', 'language_family', 'austronesian', {
    note: 'Malagasy is Austronesian: its closest relatives are spoken in Borneo, over 7,000 km away.',
  }],
]);

export default module(languages, families, scripts, people, langCities, langLinks, langCityLinks, langFacts);
