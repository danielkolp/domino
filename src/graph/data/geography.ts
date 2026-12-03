import { entities, facts, links, module } from '../dsl';

/* Continents, countries, capitals, cities, rivers, mountains, blocs. */

const continents = entities('geography', [
  ['europe', 'Europe', 'continent', 5, { dem: 'European' }],
  ['asia', 'Asia', 'continent', 5, { dem: 'Asian' }],
  ['africa', 'Africa', 'continent', 5, { dem: 'African' }],
  ['north_america', 'North America', 'continent', 5, { dem: 'North American' }],
  ['south_america', 'South America', 'continent', 5, { dem: 'South American' }],
  ['oceania', 'Oceania', 'continent', 4, { dem: 'Oceanian', a: 'Australia and Oceania|Australasia' }],
]);

const countries = entities('geography', [
  // Europe
  ['germany', 'Germany', 'country', 5, { dem: 'German', a: 'Deutschland|Federal Republic of Germany|FRG' }],
  ['france', 'France', 'country', 5, { dem: 'French', a: 'French Republic' }],
  ['italy', 'Italy', 'country', 5, { t: 'open:official_language', dem: 'Italian', a: 'Italia' }],
  ['spain', 'Spain', 'country', 5, { t: 'open:official_language', dem: 'Spanish', a: 'España|Espana' }],
  ['portugal', 'Portugal', 'country', 5, { dem: 'Portuguese' }],
  ['uk', 'United Kingdom', 'country', 5, { t: 'open:official_language', dem: 'British', the: true, a: 'UK|Britain|Great Britain|England|Scotland|Wales|U.K.' }],
  ['ireland', 'Ireland', 'country', 4, { dem: 'Irish', a: 'Republic of Ireland|Eire' }],
  ['netherlands', 'Netherlands', 'country', 5, { t: 'open:official_language', dem: 'Dutch', the: true, a: 'Holland|Nederland|The Netherlands' }],
  ['belgium', 'Belgium', 'country', 4, { dem: 'Belgian' }],
  ['luxembourg', 'Luxembourg', 'country', 3, { dem: 'Luxembourgish' }],
  ['switzerland', 'Switzerland', 'country', 5, { dem: 'Swiss', a: 'Schweiz|Suisse|Helvetia' }],
  ['austria', 'Austria', 'country', 5, { t: 'open:official_language', dem: 'Austrian', a: 'Osterreich' }],
  ['poland', 'Poland', 'country', 5, { dem: 'Polish', a: 'Polska' }],
  ['czechia', 'Czechia', 'country', 4, { dem: 'Czech', a: 'Czech Republic|Cesko' }],
  ['slovakia', 'Slovakia', 'country', 3, { dem: 'Slovak', a: 'Slovak Republic' }],
  ['hungary', 'Hungary', 'country', 4, { dem: 'Hungarian', a: 'Magyarorszag' }],
  ['romania', 'Romania', 'country', 4, { t: 'open:official_language', dem: 'Romanian', a: 'Rumania|Roumania' }],
  ['bulgaria', 'Bulgaria', 'country', 3, { dem: 'Bulgarian' }],
  ['serbia', 'Serbia', 'country', 3, { t: 'open:official_language', dem: 'Serbian' }],
  ['croatia', 'Croatia', 'country', 4, { t: 'open:official_language', dem: 'Croatian', a: 'Hrvatska' }],
  ['slovenia', 'Slovenia', 'country', 3, { t: 'open:official_language', dem: 'Slovenian' }],
  ['bosnia', 'Bosnia and Herzegovina', 'country', 3, { dem: 'Bosnian', a: 'Bosnia|Bosnia-Herzegovina|BiH' }],
  ['montenegro', 'Montenegro', 'country', 2, { dem: 'Montenegrin' }],
  ['north_macedonia', 'North Macedonia', 'country', 2, { dem: 'Macedonian', a: 'Macedonia|FYROM' }],
  ['albania', 'Albania', 'country', 3, { dem: 'Albanian' }],
  ['greece', 'Greece', 'country', 5, { dem: 'Greek', a: 'Hellas|Hellenic Republic' }],
  ['ukraine', 'Ukraine', 'country', 4, { dem: 'Ukrainian' }],
  ['belarus', 'Belarus', 'country', 3, { dem: 'Belarusian', a: 'Byelorussia|Belorussia' }],
  ['moldova', 'Moldova', 'country', 2, { dem: 'Moldovan' }],
  ['lithuania', 'Lithuania', 'country', 3, { dem: 'Lithuanian' }],
  ['latvia', 'Latvia', 'country', 3, { dem: 'Latvian' }],
  ['estonia', 'Estonia', 'country', 3, { dem: 'Estonian' }],
  ['finland', 'Finland', 'country', 4, { dem: 'Finnish', a: 'Suomi' }],
  ['sweden', 'Sweden', 'country', 5, { dem: 'Swedish', a: 'Sverige' }],
  ['norway', 'Norway', 'country', 4, { t: 'open:official_language', dem: 'Norwegian', a: 'Norge' }],
  ['denmark', 'Denmark', 'country', 4, { t: 'open:official_language', dem: 'Danish', a: 'Danmark' }],
  ['iceland', 'Iceland', 'country', 4, { dem: 'Icelandic' }],
  ['russia', 'Russia', 'country', 5, { t: 'open:official_language', dem: 'Russian', a: 'Russian Federation' }],
  ['turkey', 'Turkey', 'country', 4, { dem: 'Turkish', a: 'Turkiye' }],
  ['cyprus', 'Cyprus', 'country', 3, { dem: 'Cypriot' }],
  ['malta', 'Malta', 'country', 3, { dem: 'Maltese' }],
  // Asia
  ['china', 'China', 'country', 5, { t: 'open:official_language', dem: 'Chinese', a: "People's Republic of China|PRC" }],
  ['japan', 'Japan', 'country', 5, { dem: 'Japanese', a: 'Nippon|Nihon' }],
  ['south_korea', 'South Korea', 'country', 4, { dem: 'South Korean', a: 'Korea|Republic of Korea' }],
  ['north_korea', 'North Korea', 'country', 4, { dem: 'North Korean', a: 'DPRK' }],
  ['india', 'India', 'country', 5, { t: 'open:official_language', dem: 'Indian', a: 'Bharat' }],
  ['pakistan', 'Pakistan', 'country', 4, { t: 'open:official_language', dem: 'Pakistani' }],
  ['nepal', 'Nepal', 'country', 3, { dem: 'Nepali' }],
  ['bangladesh', 'Bangladesh', 'country', 3, { dem: 'Bangladeshi' }],
  ['afghanistan', 'Afghanistan', 'country', 3, { t: 'open:official_language', dem: 'Afghan' }],
  ['mongolia', 'Mongolia', 'country', 3, { dem: 'Mongolian' }],
  ['kazakhstan', 'Kazakhstan', 'country', 3, { dem: 'Kazakh' }],
  ['iran', 'Iran', 'country', 4, { dem: 'Iranian', a: 'Persia' }],
  ['iraq', 'Iraq', 'country', 4, { dem: 'Iraqi' }],
  ['israel', 'Israel', 'country', 4, { t: 'open:official_language', dem: 'Israeli' }],
  ['saudi_arabia', 'Saudi Arabia', 'country', 4, { dem: 'Saudi' }],
  ['georgia', 'Georgia', 'country', 3, { t: 'open:official_language', dem: 'Georgian', a: 'Sakartvelo' }],
  ['armenia', 'Armenia', 'country', 3, { dem: 'Armenian' }],
  ['azerbaijan', 'Azerbaijan', 'country', 3, { dem: 'Azerbaijani' }],
  ['indonesia', 'Indonesia', 'country', 4, { dem: 'Indonesian' }],
  ['vietnam', 'Vietnam', 'country', 4, { dem: 'Vietnamese', a: 'Viet Nam' }],
  ['thailand', 'Thailand', 'country', 4, { dem: 'Thai', a: 'Siam' }],
  ['philippines', 'Philippines', 'country', 4, { t: 'open:official_language', dem: 'Filipino', the: true }],
  ['sri_lanka', 'Sri Lanka', 'country', 3, { dem: 'Sri Lankan', a: 'Ceylon' }],
  // Africa
  ['egypt', 'Egypt', 'country', 5, { dem: 'Egyptian' }],
  ['sudan', 'Sudan', 'country', 3, { dem: 'Sudanese' }],
  ['libya', 'Libya', 'country', 3, { dem: 'Libyan' }],
  ['tunisia', 'Tunisia', 'country', 3, { dem: 'Tunisian' }],
  ['algeria', 'Algeria', 'country', 3, { dem: 'Algerian' }],
  ['morocco', 'Morocco', 'country', 4, { dem: 'Moroccan' }],
  ['nigeria', 'Nigeria', 'country', 4, { t: 'open:official_language', dem: 'Nigerian' }],
  ['ethiopia', 'Ethiopia', 'country', 4, { t: 'open:official_language', dem: 'Ethiopian', a: 'Abyssinia' }],
  ['kenya', 'Kenya', 'country', 4, { dem: 'Kenyan' }],
  ['tanzania', 'Tanzania', 'country', 3, { dem: 'Tanzanian' }],
  ['madagascar', 'Madagascar', 'country', 4, { dem: 'Malagasy' }],
  ['south_africa', 'South Africa', 'country', 5, { t: 'open:official_language', dem: 'South African', a: 'RSA' }],
  // Americas
  ['usa', 'United States', 'country', 5, { t: 'open:official_language', dem: 'American', the: true, a: 'USA|US|United States of America|America|U.S.|U.S.A.' }],
  ['canada', 'Canada', 'country', 5, { t: 'open:official_language', dem: 'Canadian' }],
  ['mexico', 'Mexico', 'country', 5, { t: 'open:official_language', dem: 'Mexican', a: 'Mejico' }],
  ['cuba', 'Cuba', 'country', 4, { dem: 'Cuban' }],
  ['brazil', 'Brazil', 'country', 5, { dem: 'Brazilian', a: 'Brasil' }],
  ['argentina', 'Argentina', 'country', 5, { dem: 'Argentine', a: 'Argentine Republic' }],
  ['chile', 'Chile', 'country', 4, { dem: 'Chilean' }],
  ['peru', 'Peru', 'country', 4, { t: 'open:official_language', dem: 'Peruvian' }],
  ['bolivia', 'Bolivia', 'country', 3, { t: 'open:official_language', dem: 'Bolivian' }],
  ['colombia', 'Colombia', 'country', 4, { t: 'open:official_language', dem: 'Colombian', a: 'Columbia' }],
  ['venezuela', 'Venezuela', 'country', 4, { t: 'open:official_language', dem: 'Venezuelan' }],
  // Oceania
  ['australia', 'Australia', 'country', 5, { dem: 'Australian' }],
  ['new_zealand', 'New Zealand', 'country', 4, { t: 'open:official_language', dem: 'New Zealand', a: 'Aotearoa|NZ' }],
]);

const capitals = entities('geography', [
  ['berlin', 'Berlin', 'city', 5],
  ['paris', 'Paris', 'city', 5, { wikidataId: 'Q90' }],
  ['rome', 'Rome', 'city', 5, { a: 'Roma' }],
  ['madrid', 'Madrid', 'city', 5],
  ['lisbon', 'Lisbon', 'city', 4, { a: 'Lisboa' }],
  ['london', 'London', 'city', 5],
  ['dublin', 'Dublin', 'city', 4],
  ['amsterdam', 'Amsterdam', 'city', 5],
  ['brussels', 'Brussels', 'city', 4, { a: 'Bruxelles|Brussel' }],
  ['luxembourg_city', 'Luxembourg City', 'city', 2, { a: 'Luxembourg' }],
  ['bern', 'Bern', 'city', 3, { a: 'Berne' }],
  ['vienna', 'Vienna', 'city', 5, { a: 'Wien' }],
  ['warsaw', 'Warsaw', 'city', 4, { a: 'Warszawa' }],
  ['prague', 'Prague', 'city', 5, { a: 'Praha' }],
  ['bratislava', 'Bratislava', 'city', 3, { a: 'Pressburg|Pozsony' }],
  ['budapest', 'Budapest', 'city', 4],
  ['bucharest', 'Bucharest', 'city', 3, { a: 'Bucuresti' }],
  ['sofia', 'Sofia', 'city', 3],
  ['belgrade', 'Belgrade', 'city', 3, { a: 'Beograd' }],
  ['zagreb', 'Zagreb', 'city', 3],
  ['ljubljana', 'Ljubljana', 'city', 2],
  ['sarajevo', 'Sarajevo', 'city', 3],
  ['podgorica', 'Podgorica', 'city', 1],
  ['skopje', 'Skopje', 'city', 2],
  ['tirana', 'Tirana', 'city', 2],
  ['athens', 'Athens', 'city', 5, { a: 'Athina' }],
  ['kyiv', 'Kyiv', 'city', 4, { a: 'Kiev' }],
  ['minsk', 'Minsk', 'city', 3],
  ['chisinau', 'Chisinau', 'city', 1, { a: 'Kishinev' }],
  ['vilnius', 'Vilnius', 'city', 2],
  ['riga', 'Riga', 'city', 3],
  ['tallinn', 'Tallinn', 'city', 3],
  ['helsinki', 'Helsinki', 'city', 4],
  ['stockholm', 'Stockholm', 'city', 4],
  ['oslo', 'Oslo', 'city', 4],
  ['copenhagen', 'Copenhagen', 'city', 4, { a: 'Kobenhavn' }],
  ['reykjavik', 'Reykjavík', 'city', 3],
  ['moscow', 'Moscow', 'city', 5, { a: 'Moskva' }],
  ['ankara', 'Ankara', 'city', 3],
  ['nicosia', 'Nicosia', 'city', 2],
  ['valletta', 'Valletta', 'city', 2],
  ['beijing', 'Beijing', 'city', 5, { a: 'Peking' }],
  ['tokyo', 'Tokyo', 'city', 5, { a: 'Edo' }],
  ['seoul', 'Seoul', 'city', 4],
  ['pyongyang', 'Pyongyang', 'city', 3],
  ['new_delhi', 'New Delhi', 'city', 4, { a: 'Delhi' }],
  ['islamabad', 'Islamabad', 'city', 3],
  ['kathmandu', 'Kathmandu', 'city', 3],
  ['dhaka', 'Dhaka', 'city', 2, { a: 'Dacca' }],
  ['kabul', 'Kabul', 'city', 3],
  ['ulaanbaatar', 'Ulaanbaatar', 'city', 2, { a: 'Ulan Bator' }],
  ['astana', 'Astana', 'city', 2, { a: 'Nur-Sultan' }],
  ['tehran', 'Tehran', 'city', 3, { a: 'Teheran' }],
  ['baghdad', 'Baghdad', 'city', 4],
  ['riyadh', 'Riyadh', 'city', 3],
  ['tbilisi', 'Tbilisi', 'city', 2, { a: 'Tiflis' }],
  ['yerevan', 'Yerevan', 'city', 2],
  ['baku', 'Baku', 'city', 2],
  ['jakarta', 'Jakarta', 'city', 3, { a: 'Batavia' }],
  ['hanoi', 'Hanoi', 'city', 3],
  ['bangkok', 'Bangkok', 'city', 4],
  ['manila', 'Manila', 'city', 3],
  ['sri_jayawardenepura_kotte', 'Sri Jayawardenepura Kotte', 'city', 1, { a: 'Kotte' }],
  ['colombo', 'Colombo', 'city', 2],
  ['cairo', 'Cairo', 'city', 5],
  ['khartoum', 'Khartoum', 'city', 2],
  ['tripoli', 'Tripoli', 'city', 2],
  ['tunis', 'Tunis', 'city', 2],
  ['algiers', 'Algiers', 'city', 2],
  ['rabat', 'Rabat', 'city', 2],
  ['abuja', 'Abuja', 'city', 2],
  ['addis_ababa', 'Addis Ababa', 'city', 2],
  ['nairobi', 'Nairobi', 'city', 3],
  ['dodoma', 'Dodoma', 'city', 1],
  ['antananarivo', 'Antananarivo', 'city', 1],
  ['pretoria', 'Pretoria', 'city', 3, { a: 'Tshwane' }],
  ['cape_town', 'Cape Town', 'city', 4],
  ['bloemfontein', 'Bloemfontein', 'city', 2],
  ['washington_dc', 'Washington, D.C.', 'city', 5, { a: 'Washington|Washington DC|DC' }],
  ['ottawa', 'Ottawa', 'city', 4],
  ['mexico_city', 'Mexico City', 'city', 4, { a: 'Ciudad de Mexico|CDMX' }],
  ['havana', 'Havana', 'city', 4, { a: 'La Habana' }],
  ['brasilia', 'Brasília', 'city', 3],
  ['buenos_aires', 'Buenos Aires', 'city', 4],
  ['santiago', 'Santiago', 'city', 3, { a: 'Santiago de Chile' }],
  ['lima', 'Lima', 'city', 3],
  ['sucre', 'Sucre', 'city', 1],
  ['la_paz', 'La Paz', 'city', 2],
  ['bogota', 'Bogotá', 'city', 3],
  ['caracas', 'Caracas', 'city', 3],
  ['canberra', 'Canberra', 'city', 3],
  ['wellington', 'Wellington', 'city', 3],
]);

const cities = entities('geography', [
  ['munich', 'Munich', 'city', 4, { a: 'Munchen|Muenchen' }],
  ['hamburg', 'Hamburg', 'city', 4],
  ['frankfurt', 'Frankfurt', 'city', 4, { a: 'Frankfurt am Main' }],
  ['cologne', 'Cologne', 'city', 4, { a: 'Koln|Koeln' }],
  ['stuttgart', 'Stuttgart', 'city', 3],
  ['dusseldorf', 'Düsseldorf', 'city', 3, { a: 'Duesseldorf' }],
  ['bonn', 'Bonn', 'city', 3],
  ['ulm', 'Ulm', 'city', 2],
  ['dresden', 'Dresden', 'city', 3],
  ['leipzig', 'Leipzig', 'city', 3],
  ['wolfsburg', 'Wolfsburg', 'city', 2],
  ['ingolstadt', 'Ingolstadt', 'city', 2],
  ['ruesselsheim', 'Russelsheim', 'city', 1, { a: 'Ruesselsheim|Russelsheim am Main' }],
  ['herzogenaurach', 'Herzogenaurach', 'city', 1],
  ['karlsruhe', 'Karlsruhe', 'city', 2],
  ['trier', 'Trier', 'city', 2],
  ['salzburg', 'Salzburg', 'city', 3],
  ['milan', 'Milan', 'city', 4, { a: 'Milano' }],
  ['turin', 'Turin', 'city', 3, { a: 'Torino' }],
  ['florence', 'Florence', 'city', 4, { a: 'Firenze' }],
  ['venice', 'Venice', 'city', 5, { a: 'Venezia' }],
  ['naples', 'Naples', 'city', 4, { a: 'Napoli' }],
  ['pisa', 'Pisa', 'city', 3],
  ['modena', 'Modena', 'city', 2],
  ['maranello', 'Maranello', 'city', 2],
  ['bologna', 'Bologna', 'city', 3],
  ['barcelona', 'Barcelona', 'city', 5],
  ['malaga', 'Málaga', 'city', 3],
  ['marseille', 'Marseille', 'city', 3, { a: 'Marseilles' }],
  ['strasbourg', 'Strasbourg', 'city', 3],
  ['manchester', 'Manchester', 'city', 4],
  ['liverpool', 'Liverpool', 'city', 4],
  ['edinburgh', 'Edinburgh', 'city', 4],
  ['oxford', 'Oxford', 'city', 4],
  ['cambridge_uk', 'Cambridge', 'city', 4],
  ['stratford', 'Stratford-upon-Avon', 'city', 3, { a: 'Stratford|Stratford upon Avon' }],
  ['krakow', 'Kraków', 'city', 3, { a: 'Cracow' }],
  ['gdansk', 'Gdańsk', 'city', 2, { a: 'Danzig' }],
  ['saint_petersburg', 'Saint Petersburg', 'city', 4, { a: 'St Petersburg|Leningrad|Petrograd' }],
  ['kaliningrad', 'Kaliningrad', 'city', 2, { a: 'Konigsberg|Koenigsberg' }],
  ['istanbul', 'Istanbul', 'city', 5, { a: 'Constantinople|Byzantium' }],
  ['new_york', 'New York City', 'city', 5, { a: 'New York|NYC|New Amsterdam' }],
  ['los_angeles', 'Los Angeles', 'city', 5, { a: 'LA|L.A.' }],
  ['san_francisco', 'San Francisco', 'city', 4],
  ['seattle', 'Seattle', 'city', 4],
  ['cupertino', 'Cupertino', 'city', 2],
  ['redmond', 'Redmond', 'city', 2],
  ['mountain_view', 'Mountain View', 'city', 2],
  ['menlo_park', 'Menlo Park', 'city', 2],
  ['detroit', 'Detroit', 'city', 4],
  ['dearborn', 'Dearborn', 'city', 2],
  ['boston', 'Boston', 'city', 4],
  ['princeton', 'Princeton', 'city', 3],
  ['chicago', 'Chicago', 'city', 4],
  ['shanghai', 'Shanghai', 'city', 4],
  ['shenzhen', 'Shenzhen', 'city', 3],
  ['hangzhou', 'Hangzhou', 'city', 2],
  ['kyoto', 'Kyoto', 'city', 4],
  ['osaka', 'Osaka', 'city', 4],
  ['toyota_city', 'Toyota', 'city', 2, { a: 'Toyota City' }],
  ['mumbai', 'Mumbai', 'city', 4, { a: 'Bombay' }],
  ['varanasi', 'Varanasi', 'city', 2, { a: 'Benares' }],
  ['sydney', 'Sydney', 'city', 5],
  ['melbourne', 'Melbourne', 'city', 4],
  ['rio', 'Rio de Janeiro', 'city', 5, { a: 'Rio' }],
  ['sao_paulo', 'São Paulo', 'city', 4],
  ['alexandria', 'Alexandria', 'city', 4],
  ['stone_town', 'Stone Town', 'city', 2, { a: 'Zanzibar|Zanzibar City' }],
  ['johannesburg', 'Johannesburg', 'city', 4],
  ['geneva', 'Geneva', 'city', 4, { a: 'Geneve|Genf' }],
  ['zurich', 'Zurich', 'city', 4, { a: 'Zuerich' }],
  ['basel', 'Basel', 'city', 3, { a: 'Basle|Bale' }],
  ['gothenburg', 'Gothenburg', 'city', 3, { a: 'Goteborg' }],
  ['espoo', 'Espoo', 'city', 2],
  ['mlada_boleslav', 'Mlada Boleslav', 'city', 1],
  ['mioveni', 'Mioveni', 'city', 1],
  ['seville', 'Seville', 'city', 3, { a: 'Sevilla' }],
  ['figueres', 'Figueres', 'city', 1],
  ['rohrau', 'Rohrau', 'city', 1],
  ['eisenach', 'Eisenach', 'city', 2],
  ['zelazowa_wola', 'Żelazowa Wola', 'city', 1],
  ['torun', 'Toruń', 'city', 2],
  ['smiljan', 'Smiljan', 'city', 1],
  ['delft', 'Delft', 'city', 2],
  ['zundert', 'Zundert', 'city', 1],
  ['arles', 'Arles', 'city', 2],
  ['urbino', 'Urbino', 'city', 2],
  ['vinci', 'Vinci', 'city', 2],
  ['caprese', 'Caprese Michelangelo', 'city', 1, { a: 'Caprese' }],
  ['stagira', 'Stagira', 'city', 1, { a: 'Stageira' }],
  ['samos', 'Samos', 'city', 2],
  ['syracuse', 'Syracuse', 'city', 3, { a: 'Siracusa' }],
  ['dinant', 'Dinant', 'city', 1],
  ['padua', 'Padua', 'city', 2, { a: 'Padova' }],
  ['brunswick', 'Brunswick', 'city', 2, { a: 'Braunschweig' }],
  ['erode', 'Erode', 'city', 1],
  ['woolsthorpe', 'Woolsthorpe', 'city', 1, { a: 'Woolsthorpe-by-Colsterworth' }],
  ['shrewsbury', 'Shrewsbury', 'city', 2],
  ['la_haye', 'Descartes', 'city', 1, { a: 'La Haye en Touraine|La Haye' }],
  ['ajaccio', 'Ajaccio', 'city', 2],
  ['gori', 'Gori', 'city', 1],
  ['rouen', 'Rouen', 'city', 3],
  ['clermont_ferrand', 'Clermont-Ferrand', 'city', 2],
  ['genoa', 'Genoa', 'city', 3, { a: 'Genova' }],
  ['wuhan', 'Wuhan', 'city', 3],
  ['new_orleans', 'New Orleans', 'city', 4],
  ['nantes', 'Nantes', 'city', 2],
  ['dayton', 'Dayton', 'city', 2],
  ['hiroshima', 'Hiroshima', 'city', 4],
  ['nagasaki', 'Nagasaki', 'city', 3],
  ['memphis', 'Memphis', 'city', 3],
  ['bayreuth', 'Bayreuth', 'city', 2],
  ['mantua', 'Mantua', 'city', 2, { a: 'Mantova' }],
  ['cremona', 'Cremona', 'city', 2],
  ['busseto', 'Busseto', 'city', 1, { a: 'Le Roncole' }],
  ['lucca', 'Lucca', 'city', 2],
  ['votkinsk', 'Votkinsk', 'city', 1],
  ['maffersdorf', 'Maffersdorf', 'city', 1, { a: 'Vratislavice nad Nisou|Vratislavice' }],
]);

const rivers = entities('geography', [
  ['danube', 'Danube', 'river', 5, { the: true, a: 'Donau|Duna|Dunav|Dunarea' }],
  ['rhine', 'Rhine', 'river', 4, { the: true, a: 'Rhein|Rhin|Rijn' }],
  ['nile', 'Nile', 'river', 5, { the: true }],
  ['amazon_river', 'Amazon', 'river', 5, { the: true, a: 'Amazon River|Amazonas' }],
  ['thames', 'Thames', 'river', 4, { the: true, a: 'River Thames' }],
  ['seine', 'Seine', 'river', 4, { the: true }],
  ['volga', 'Volga', 'river', 4, { the: true }],
  ['elbe', 'Elbe', 'river', 3, { the: true, a: 'Labe' }],
  ['vistula', 'Vistula', 'river', 3, { the: true, a: 'Wisla' }],
  ['vltava', 'Vltava', 'river', 2, { the: true, a: 'Moldau' }],
  ['ganges', 'Ganges', 'river', 4, { the: true, a: 'Ganga' }],
  ['yangtze', 'Yangtze', 'river', 4, { the: true, a: 'Chang Jiang|Yangtze River' }],
  ['mississippi', 'Mississippi', 'river', 4, { the: true }],
  ['tiber', 'Tiber', 'river', 3, { the: true, a: 'Tevere' }],
  ['po', 'Po', 'river', 2, { the: true }],
  ['arno', 'Arno', 'river', 2, { the: true }],
  ['loire', 'Loire', 'river', 3, { the: true }],
  ['tagus', 'Tagus', 'river', 2, { the: true, a: 'Tajo|Tejo' }],
  ['dnipro', 'Dnipro', 'river', 3, { the: true, a: 'Dnieper|Dnepr' }],
  ['tigris', 'Tigris', 'river', 3, { the: true }],
  ['euphrates', 'Euphrates', 'river', 3, { the: true }],
  ['mekong', 'Mekong', 'river', 3, { the: true }],
]);

const mountains = entities('geography', [
  ['everest', 'Mount Everest', 'mountain', 5, { a: 'Everest|Chomolungma|Sagarmatha' }],
  ['k2', 'K2', 'mountain', 4, { a: 'Mount Godwin-Austen|Chhogori' }],
  ['mont_blanc', 'Mont Blanc', 'mountain', 4, { a: 'Monte Bianco' }],
  ['zugspitze', 'Zugspitze', 'mountain', 2],
  ['grossglockner', 'Grossglockner', 'mountain', 2, { a: 'Großglockner' }],
  ['dufourspitze', 'Dufourspitze', 'mountain', 1, { a: 'Monte Rosa' }],
  ['matterhorn', 'Matterhorn', 'mountain', 4, { a: 'Monte Cervino|Mont Cervin' }],
  ['triglav', 'Triglav', 'mountain', 1],
  ['olympus', 'Mount Olympus', 'mountain', 4, { a: 'Olympus|Olympos' }],
  ['elbrus', 'Mount Elbrus', 'mountain', 3, { a: 'Elbrus' }],
  ['ararat', 'Mount Ararat', 'mountain', 3, { a: 'Ararat|Agri Dagi' }],
  ['kilimanjaro', 'Kilimanjaro', 'mountain', 4, { a: 'Mount Kilimanjaro|Kibo' }],
  ['aconcagua', 'Aconcagua', 'mountain', 3],
  ['denali', 'Denali', 'mountain', 3, { a: 'Mount McKinley|McKinley' }],
  ['fuji', 'Mount Fuji', 'mountain', 5, { a: 'Fuji|Fujisan|Fuji-san|Fujiyama' }],
  ['kosciuszko', 'Mount Kosciuszko', 'mountain', 2, { a: 'Kosciuszko|Kosciusko|Mount Kosciusko' }],
  ['aoraki', 'Aoraki / Mount Cook', 'mountain', 2, { a: 'Aoraki|Mount Cook' }],
]);

const blocs = entities('geography', [
  ['eu', 'European Union', 'org', 5, { the: true, a: 'EU|E.U.', d: 'history' }],
  ['nato', 'NATO', 'org', 5, { a: 'North Atlantic Treaty Organization|OTAN|North Atlantic Alliance', d: 'history' }],
]);

const geoLinks = links(`
germany in_continent europe
france in_continent europe
italy in_continent europe
spain in_continent europe
portugal in_continent europe
uk in_continent europe
ireland in_continent europe
netherlands in_continent europe
belgium in_continent europe
luxembourg in_continent europe
switzerland in_continent europe
austria in_continent europe
poland in_continent europe
czechia in_continent europe
slovakia in_continent europe
hungary in_continent europe
romania in_continent europe
bulgaria in_continent europe
serbia in_continent europe
croatia in_continent europe
slovenia in_continent europe
bosnia in_continent europe
montenegro in_continent europe
north_macedonia in_continent europe
albania in_continent europe
greece in_continent europe
ukraine in_continent europe
belarus in_continent europe
moldova in_continent europe
lithuania in_continent europe
latvia in_continent europe
estonia in_continent europe
finland in_continent europe
sweden in_continent europe
norway in_continent europe
denmark in_continent europe
iceland in_continent europe
malta in_continent europe
russia in_continent europe asia
turkey in_continent europe asia
cyprus in_continent europe asia
georgia in_continent asia europe
armenia in_continent asia europe
azerbaijan in_continent asia europe
kazakhstan in_continent asia europe
china in_continent asia
japan in_continent asia
south_korea in_continent asia
north_korea in_continent asia
india in_continent asia
pakistan in_continent asia
nepal in_continent asia
bangladesh in_continent asia
afghanistan in_continent asia
mongolia in_continent asia
iran in_continent asia
iraq in_continent asia
israel in_continent asia
saudi_arabia in_continent asia
indonesia in_continent asia
vietnam in_continent asia
thailand in_continent asia
philippines in_continent asia
sri_lanka in_continent asia
egypt in_continent africa asia
sudan in_continent africa
libya in_continent africa
tunisia in_continent africa
algeria in_continent africa
morocco in_continent africa
nigeria in_continent africa
ethiopia in_continent africa
kenya in_continent africa
tanzania in_continent africa
madagascar in_continent africa
south_africa in_continent africa
usa in_continent north_america
canada in_continent north_america
mexico in_continent north_america
cuba in_continent north_america
brazil in_continent south_america
argentina in_continent south_america
chile in_continent south_america
peru in_continent south_america
bolivia in_continent south_america
colombia in_continent south_america
venezuela in_continent south_america
australia in_continent oceania
new_zealand in_continent oceania

germany capital berlin
france capital paris
italy capital rome
spain capital madrid
portugal capital lisbon
uk capital london
ireland capital dublin
netherlands capital amsterdam
belgium capital brussels
luxembourg capital luxembourg_city
switzerland capital bern
austria capital vienna
poland capital warsaw
czechia capital prague
slovakia capital bratislava
hungary capital budapest
romania capital bucharest
bulgaria capital sofia
serbia capital belgrade
croatia capital zagreb
slovenia capital ljubljana
bosnia capital sarajevo
montenegro capital podgorica
north_macedonia capital skopje
albania capital tirana
greece capital athens
ukraine capital kyiv
belarus capital minsk
moldova capital chisinau
lithuania capital vilnius
latvia capital riga
estonia capital tallinn
finland capital helsinki
sweden capital stockholm
norway capital oslo
denmark capital copenhagen
iceland capital reykjavik
russia capital moscow
turkey capital ankara
cyprus capital nicosia
malta capital valletta
china capital beijing
japan capital tokyo
south_korea capital seoul
north_korea capital pyongyang
india capital new_delhi
pakistan capital islamabad
nepal capital kathmandu
bangladesh capital dhaka
afghanistan capital kabul
mongolia capital ulaanbaatar
kazakhstan capital astana
iran capital tehran
iraq capital baghdad
saudi_arabia capital riyadh
georgia capital tbilisi
armenia capital yerevan
azerbaijan capital baku
indonesia capital jakarta
vietnam capital hanoi
thailand capital bangkok
philippines capital manila
sri_lanka capital sri_jayawardenepura_kotte colombo
egypt capital cairo
sudan capital khartoum
libya capital tripoli
tunisia capital tunis
algeria capital algiers
morocco capital rabat
nigeria capital abuja
ethiopia capital addis_ababa
kenya capital nairobi
tanzania capital dodoma
madagascar capital antananarivo
south_africa capital pretoria cape_town bloemfontein
usa capital washington_dc
canada capital ottawa
mexico capital mexico_city
cuba capital havana
brazil capital brasilia
argentina capital buenos_aires
chile capital santiago
peru capital lima
bolivia capital sucre la_paz
colombia capital bogota
venezuela capital caracas
australia capital canberra
new_zealand capital wellington

munich city_in germany
hamburg city_in germany
frankfurt city_in germany
cologne city_in germany
stuttgart city_in germany
dusseldorf city_in germany
bonn city_in germany
ulm city_in germany
dresden city_in germany
leipzig city_in germany
wolfsburg city_in germany
ingolstadt city_in germany
ruesselsheim city_in germany
herzogenaurach city_in germany
karlsruhe city_in germany
trier city_in germany
eisenach city_in germany
brunswick city_in germany
bayreuth city_in germany
salzburg city_in austria
rohrau city_in austria
milan city_in italy
turin city_in italy
florence city_in italy
venice city_in italy
naples city_in italy
pisa city_in italy
modena city_in italy
maranello city_in italy
bologna city_in italy
urbino city_in italy
vinci city_in italy
caprese city_in italy
syracuse city_in italy
padua city_in italy
genoa city_in italy
mantua city_in italy
cremona city_in italy
busseto city_in italy
lucca city_in italy
barcelona city_in spain
malaga city_in spain
seville city_in spain
figueres city_in spain
marseille city_in france
strasbourg city_in france
arles city_in france
la_haye city_in france
ajaccio city_in france
rouen city_in france
clermont_ferrand city_in france
nantes city_in france
manchester city_in uk
liverpool city_in uk
edinburgh city_in uk
oxford city_in uk
cambridge_uk city_in uk
stratford city_in uk
woolsthorpe city_in uk
shrewsbury city_in uk
krakow city_in poland
gdansk city_in poland
zelazowa_wola city_in poland
torun city_in poland
saint_petersburg city_in russia
kaliningrad city_in russia
votkinsk city_in russia
istanbul city_in turkey
new_york city_in usa
los_angeles city_in usa
san_francisco city_in usa
seattle city_in usa
cupertino city_in usa
redmond city_in usa
mountain_view city_in usa
menlo_park city_in usa
detroit city_in usa
dearborn city_in usa
boston city_in usa
princeton city_in usa
chicago city_in usa
new_orleans city_in usa
dayton city_in usa
memphis city_in usa
shanghai city_in china
shenzhen city_in china
hangzhou city_in china
wuhan city_in china
kyoto city_in japan
osaka city_in japan
toyota_city city_in japan
hiroshima city_in japan
nagasaki city_in japan
mumbai city_in india
varanasi city_in india
erode city_in india
sydney city_in australia
melbourne city_in australia
rio city_in brazil
sao_paulo city_in brazil
alexandria city_in egypt
stone_town city_in tanzania
johannesburg city_in south_africa
geneva city_in switzerland
zurich city_in switzerland
basel city_in switzerland
gothenburg city_in sweden
espoo city_in finland
mlada_boleslav city_in czechia
maffersdorf city_in czechia
mioveni city_in romania
smiljan city_in croatia
delft city_in netherlands
zundert city_in netherlands
dinant city_in belgium
stagira city_in greece
samos city_in greece
gori city_in georgia

# Land borders — exhaustive among countries in the archive (mirrored automatically).
germany borders denmark poland czechia austria switzerland france luxembourg belgium netherlands
france borders belgium luxembourg switzerland italy spain
italy borders switzerland austria slovenia
spain borders portugal morocco
austria borders czechia slovakia hungary slovenia switzerland
poland borders czechia slovakia ukraine belarus lithuania russia
czechia borders slovakia
slovakia borders hungary ukraine
hungary borders romania serbia croatia slovenia ukraine
romania borders ukraine moldova bulgaria serbia
bulgaria borders serbia north_macedonia greece turkey
serbia borders north_macedonia montenegro bosnia croatia
croatia borders slovenia bosnia montenegro
bosnia borders montenegro
montenegro borders albania
north_macedonia borders albania greece
albania borders greece
greece borders turkey
turkey borders georgia armenia azerbaijan iran iraq
ukraine borders moldova belarus russia
belarus borders lithuania latvia russia
lithuania borders latvia russia
latvia borders estonia russia
estonia borders russia
finland borders sweden norway russia
sweden borders norway
norway borders russia
uk borders ireland
belgium borders luxembourg netherlands
russia borders georgia azerbaijan kazakhstan china mongolia north_korea
georgia borders armenia azerbaijan
armenia borders azerbaijan iran
azerbaijan borders iran
kazakhstan borders china
mongolia borders china
china borders north_korea vietnam india nepal pakistan afghanistan
north_korea borders south_korea
india borders pakistan nepal bangladesh
pakistan borders afghanistan iran
afghanistan borders iran
iran borders iraq
iraq borders saudi_arabia
israel borders egypt
egypt borders libya sudan
sudan borders libya ethiopia
libya borders tunisia algeria
tunisia borders algeria
algeria borders morocco
ethiopia borders kenya
kenya borders tanzania
usa borders canada mexico
brazil borders argentina peru colombia bolivia venezuela
argentina borders chile bolivia
chile borders peru bolivia
peru borders bolivia colombia
colombia borders venezuela

danube river_country germany austria slovakia hungary croatia serbia romania bulgaria moldova ukraine
rhine river_country switzerland austria germany france netherlands
nile river_country egypt sudan ethiopia kenya tanzania
amazon_river river_country peru colombia brazil
thames river_country uk
seine river_country france
volga river_country russia
elbe river_country czechia germany
vistula river_country poland
vltava river_country czechia
ganges river_country india bangladesh
yangtze river_country china
mississippi river_country usa
tiber river_country italy
po river_country italy
arno river_country italy
loire river_country france
tagus river_country spain portugal
dnipro river_country russia belarus ukraine
tigris river_country turkey iraq
euphrates river_country turkey iraq
mekong river_country china thailand vietnam

vienna on_river danube
budapest on_river danube
bratislava on_river danube
belgrade on_river danube
ulm on_river danube
cologne on_river rhine
basel on_river rhine
dusseldorf on_river rhine
bonn on_river rhine
cairo on_river nile
khartoum on_river nile
london on_river thames
oxford on_river thames
paris on_river seine
rouen on_river seine
prague on_river vltava
dresden on_river elbe
hamburg on_river elbe
warsaw on_river vistula
krakow on_river vistula
torun on_river vistula
gdansk on_river vistula
rome on_river tiber
turin on_river po
florence on_river arno
pisa on_river arno
nantes on_river loire
lisbon on_river tagus
kyiv on_river dnipro
varanasi on_river ganges
shanghai on_river yangtze
wuhan on_river yangtze
new_orleans on_river mississippi
memphis on_river mississippi
baghdad on_river tigris

nepal highest_peak everest
china highest_peak everest
pakistan highest_peak k2
france highest_peak mont_blanc
italy highest_peak mont_blanc
germany highest_peak zugspitze
austria highest_peak grossglockner
switzerland highest_peak dufourspitze
slovenia highest_peak triglav
greece highest_peak olympus
russia highest_peak elbrus
turkey highest_peak ararat
tanzania highest_peak kilimanjaro
argentina highest_peak aconcagua
usa highest_peak denali
japan highest_peak fuji
australia highest_peak kosciuszko
new_zealand highest_peak aoraki

everest mountain_in nepal china
k2 mountain_in pakistan china
mont_blanc mountain_in france italy
zugspitze mountain_in germany austria
grossglockner mountain_in austria
dufourspitze mountain_in switzerland italy
matterhorn mountain_in switzerland italy
triglav mountain_in slovenia
olympus mountain_in greece
elbrus mountain_in russia
ararat mountain_in turkey
kilimanjaro mountain_in tanzania
aconcagua mountain_in argentina
denali mountain_in usa
fuji mountain_in japan
kosciuszko mountain_in australia
aoraki mountain_in new_zealand

austria member_state eu
belgium member_state eu
bulgaria member_state eu
croatia member_state eu
cyprus member_state eu
czechia member_state eu
denmark member_state eu
estonia member_state eu
finland member_state eu
france member_state eu
germany member_state eu
greece member_state eu
hungary member_state eu
ireland member_state eu
italy member_state eu
latvia member_state eu
lithuania member_state eu
luxembourg member_state eu
malta member_state eu
netherlands member_state eu
poland member_state eu
portugal member_state eu
romania member_state eu
slovakia member_state eu
slovenia member_state eu
spain member_state eu
sweden member_state eu

albania member_state nato
belgium member_state nato
bulgaria member_state nato
canada member_state nato
croatia member_state nato
czechia member_state nato
denmark member_state nato
estonia member_state nato
finland member_state nato
france member_state nato
germany member_state nato
greece member_state nato
hungary member_state nato
iceland member_state nato
italy member_state nato
latvia member_state nato
lithuania member_state nato
luxembourg member_state nato
montenegro member_state nato
netherlands member_state nato
north_macedonia member_state nato
norway member_state nato
poland member_state nato
portugal member_state nato
romania member_state nato
slovakia member_state nato
slovenia member_state nato
spain member_state nato
sweden member_state nato
turkey member_state nato
uk member_state nato
usa member_state nato

eu located_in brussels
nato located_in brussels
`);

const geoFacts = facts([
  ['france', 'borders', 'brazil', { note: 'France and Brazil share a land border through French Guiana.' }],
  ['netherlands', 'borders', 'france', { note: 'The Kingdom of the Netherlands borders France on the island of Saint Martin.' }],
  ['uk', 'borders', 'spain', { note: 'The United Kingdom borders Spain at Gibraltar.' }],
  ['denmark', 'borders', 'canada', { note: 'Since 2022, Denmark (via Greenland) and Canada share a land border on Hans Island.' }],
  ['cyprus', 'borders', 'uk', { note: "Cyprus borders the UK's Sovereign Base Areas of Akrotiri and Dhekelia." }],
  ['brazil', 'borders', 'france', {}],
  ['north_america', 'named_after', 'vespucci', { note: 'The Americas are named after the Florentine navigator Amerigo Vespucci.' }],
  ['south_america', 'named_after', 'vespucci', {}],
  ['colombia', 'named_after', 'columbus', {}],
  ['bolivia', 'named_after', 'bolivar', {}],
  ['venezuela', 'named_after', 'venice', { note: 'Venezuela means "little Venice", after stilt houses that reminded explorers of Venice.' }],
  ['philippines', 'named_after', 'philip_ii', {}],
  ['washington_dc', 'named_after', 'george_washington', {}],
  ['alexandria', 'named_after', 'alexander_the_great', {}],
  ['everest', 'named_after', 'george_everest', { note: 'Mount Everest is named after Sir George Everest, Surveyor General of India.' }],
  ['kosciuszko', 'named_after', 'kosciuszko_t', { note: 'Strzelecki named Mount Kosciuszko after the Polish general Tadeusz Kościuszko.' }],
  ['aoraki', 'named_after', 'james_cook', {}],
  ['denali', 'named_after', 'mckinley', { note: 'The peak was officially named Mount McKinley after President William McKinley.' }],
  ['europe', 'named_after', 'europa_myth', { note: 'Europe takes its name from Europa, the Phoenician princess of Greek myth.' }],

]);

export default module(continents, countries, capitals, cities, rivers, mountains, blocs, geoLinks, geoFacts);
