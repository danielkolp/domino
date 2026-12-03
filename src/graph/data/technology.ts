import { entities, facts, links, module } from '../dsl';

const companies = entities('technology', [
  // automotive
  ['porsche', 'Porsche', 'company', 5, { t: 'automaker', a: 'Porsche AG|Dr. Ing. h.c. F. Porsche AG' }],
  ['volkswagen', 'Volkswagen', 'company', 5, { t: 'automaker', a: 'VW|Volkswagen Group|Volkswagen AG' }],
  ['audi', 'Audi', 'company', 5, { t: 'automaker', a: 'Audi AG' }],
  ['bmw', 'BMW', 'company', 5, { t: 'automaker', a: 'Bayerische Motoren Werke|BMW Group' }],
  ['mercedes', 'Mercedes-Benz', 'company', 5, { t: 'automaker', a: 'Mercedes|Daimler|Daimler-Benz|Mercedes Benz' }],
  ['opel', 'Opel', 'company', 4, { t: 'automaker', a: 'Adam Opel AG|Vauxhall' }],
  ['ferrari', 'Ferrari', 'company', 5, { t: 'automaker' }],
  ['lamborghini', 'Lamborghini', 'company', 4, { t: 'automaker', a: 'Automobili Lamborghini' }],
  ['fiat', 'Fiat', 'company', 4, { t: 'automaker', a: 'FIAT|Fabbrica Italiana Automobili Torino' }],
  ['alfa_romeo', 'Alfa Romeo', 'company', 4, { t: 'automaker' }],
  ['ducati', 'Ducati', 'company', 3, { t: 'automaker' }],
  ['renault', 'Renault', 'company', 4, { t: 'automaker', a: 'Groupe Renault' }],
  ['citroen', 'Citroen', 'company', 4, { t: 'automaker' }],
  ['dacia', 'Dacia', 'company', 3, { t: 'automaker', a: 'Automobile Dacia' }],
  ['skoda', 'Skoda', 'company', 3, { t: 'automaker', a: 'Skoda Auto|Laurin & Klement' }],
  ['volvo_cars', 'Volvo Cars', 'company', 4, { t: 'automaker', a: 'Volvo' }],
  ['geely', 'Geely', 'company', 2, { t: 'automaker', a: 'Zhejiang Geely Holding Group|Geely Holding' }],
  ['ford', 'Ford', 'company', 5, { t: 'automaker', a: 'Ford Motor Company' }],
  ['general_motors', 'General Motors', 'company', 4, { t: 'automaker', a: 'GM' }],
  ['tesla_inc', 'Tesla, Inc.', 'company', 5, { t: 'automaker', a: 'Tesla Motors|Tesla Inc' }],
  ['toyota', 'Toyota', 'company', 5, { t: 'automaker', a: 'Toyota Motor Corporation' }],
  ['honda', 'Honda', 'company', 5, { t: 'automaker', a: 'Honda Motor Company' }],
  ['hyundai', 'Hyundai', 'company', 4, { t: 'automaker', a: 'Hyundai Motor Company' }],
  ['tata_motors', 'Tata Motors', 'company', 3, { t: 'automaker' }],
  ['jlr', 'Jaguar Land Rover', 'company', 4, { t: 'automaker', a: 'Jaguar|Land Rover|JLR' }],
  ['byd', 'BYD', 'company', 3, { t: 'automaker', a: 'BYD Auto|Build Your Dreams' }],
  ['bentley', 'Bentley', 'company', 4, { t: 'automaker', a: 'Bentley Motors' }],
  ['mini', 'Mini', 'company', 4, { t: 'automaker', a: 'MINI' }],
  // tech & electronics
  ['apple', 'Apple', 'company', 5, { t: 'tech electronics', a: 'Apple Inc|Apple Computer' }],
  ['microsoft', 'Microsoft', 'company', 5, { t: 'tech', a: 'MSFT' }],
  ['google', 'Google', 'company', 5, { t: 'tech', a: 'Alphabet|Alphabet Inc' }],
  ['amazon', 'Amazon', 'company', 5, { t: 'tech retail', a: 'Amazon.com' }],
  ['meta', 'Meta Platforms', 'company', 5, { t: 'tech social', a: 'Meta|Facebook' }],
  ['spacex', 'SpaceX', 'company', 4, { t: 'aerospace', a: 'Space Exploration Technologies' }],
  ['nokia', 'Nokia', 'company', 4, { t: 'telecom electronics' }],
  ['samsung', 'Samsung', 'company', 5, { t: 'electronics', a: 'Samsung Electronics|Samsung Group' }],
  ['sony', 'Sony', 'company', 5, { t: 'electronics games', a: 'Sony Group|Tokyo Tsushin Kogyo' }],
  ['nintendo', 'Nintendo', 'company', 5, { t: 'games' }],
  ['siemens', 'Siemens', 'company', 4, { t: 'electronics', a: 'Siemens AG' }],
  ['philips', 'Philips', 'company', 4, { t: 'electronics', a: 'Royal Philips|Koninklijke Philips' }],
  ['spotify', 'Spotify', 'company', 4, { t: 'tech media' }],
  ['netflix', 'Netflix', 'company', 5, { t: 'tech media' }],
  ['alibaba', 'Alibaba', 'company', 4, { t: 'tech retail', a: 'Alibaba Group' }],
  ['tencent', 'Tencent', 'company', 4, { t: 'tech games' }],
  ['huawei', 'Huawei', 'company', 4, { t: 'telecom electronics' }],
  ['instagram', 'Instagram', 'company', 5, { t: 'social' }],
  ['whatsapp', 'WhatsApp', 'company', 5, { t: 'social' }],
  ['youtube', 'YouTube', 'company', 5, { t: 'social media' }],
  ['linkedin', 'LinkedIn', 'company', 4, { t: 'social' }],
  ['github', 'GitHub', 'company', 3, { t: 'tech' }],
  ['boeing', 'Boeing', 'company', 4, { t: 'aerospace' }],
  // consumer
  ['lego', 'Lego', 'company', 5, { t: 'games', a: 'LEGO|The Lego Group' }],
  ['adidas', 'Adidas', 'company', 5, { t: 'fashion' }],
  ['puma', 'Puma', 'company', 4, { t: 'fashion', a: 'PUMA' }],
  ['nestle', 'Nestle', 'company', 4, { t: 'food' }],
  ['rolex', 'Rolex', 'company', 4, { t: 'fashion' }],
  ['disney', 'The Walt Disney Company', 'company', 5, { t: 'studio media', a: 'Disney|Walt Disney Company|Walt Disney Studios' }],
  ['pixar', 'Pixar', 'company', 4, { t: 'studio', a: 'Pixar Animation Studios' }],
]);

const founders = entities('technology', [
  ['ferdinand_porsche', 'Ferdinand Porsche', 'person', 3, { t: 'engineer entrepreneur' }],
  ['ferry_porsche', 'Ferry Porsche', 'person', 2, { t: 'engineer entrepreneur', a: 'Ferdinand Anton Ernst Porsche' }],
  ['august_horch', 'August Horch', 'person', 2, { t: 'engineer entrepreneur', a: 'Horch' }],
  ['adam_opel', 'Adam Opel', 'person', 2, { t: 'entrepreneur' }],
  ['enzo_ferrari', 'Enzo Ferrari', 'person', 4, { t: 'entrepreneur' }],
  ['ferruccio_lamborghini', 'Ferruccio Lamborghini', 'person', 3, { t: 'entrepreneur' }],
  ['louis_renault', 'Louis Renault', 'person', 2, { t: 'entrepreneur engineer' }],
  ['andre_citroen', 'Andre Citroen', 'person', 2, { t: 'entrepreneur engineer', a: 'Citroen' }],
  ['henry_ford', 'Henry Ford', 'person', 5, { t: 'entrepreneur' }],
  ['elon_musk', 'Elon Musk', 'person', 5, { t: 'entrepreneur', a: 'Musk' }],
  ['martin_eberhard', 'Martin Eberhard', 'person', 1, { t: 'entrepreneur engineer', a: 'Eberhard' }],
  ['marc_tarpenning', 'Marc Tarpenning', 'person', 1, { t: 'entrepreneur engineer', a: 'Tarpenning' }],
  ['kiichiro_toyoda', 'Kiichiro Toyoda', 'person', 2, { t: 'entrepreneur engineer', a: 'Toyoda' }],
  ['soichiro_honda', 'Soichiro Honda', 'person', 3, { t: 'entrepreneur engineer' }],
  ['steve_jobs', 'Steve Jobs', 'person', 5, { t: 'entrepreneur', a: 'Jobs|Steven Jobs' }],
  ['wozniak', 'Steve Wozniak', 'person', 4, { t: 'entrepreneur engineer', a: 'Wozniak|Woz' }],
  ['ronald_wayne', 'Ronald Wayne', 'person', 2, { t: 'entrepreneur' }],
  ['bill_gates', 'Bill Gates', 'person', 5, { t: 'entrepreneur programmer', a: 'Gates|William Gates' }],
  ['paul_allen', 'Paul Allen', 'person', 3, { t: 'entrepreneur programmer' }],
  ['larry_page', 'Larry Page', 'person', 4, { t: 'entrepreneur programmer', a: 'Page' }],
  ['sergey_brin', 'Sergey Brin', 'person', 4, { t: 'entrepreneur programmer', a: 'Brin' }],
  ['jeff_bezos', 'Jeff Bezos', 'person', 5, { t: 'entrepreneur', a: 'Bezos' }],
  ['zuckerberg', 'Mark Zuckerberg', 'person', 5, { t: 'entrepreneur programmer', a: 'Zuckerberg' }],
  ['akio_morita', 'Akio Morita', 'person', 2, { t: 'entrepreneur' }],
  ['masaru_ibuka', 'Masaru Ibuka', 'person', 1, { t: 'entrepreneur engineer' }],
  ['fusajiro_yamauchi', 'Fusajiro Yamauchi', 'person', 1, { t: 'entrepreneur' }],
  ['lee_byung_chul', 'Lee Byung-chul', 'person', 2, { t: 'entrepreneur' }],
  ['werner_siemens', 'Werner von Siemens', 'person', 3, { t: 'inventor entrepreneur engineer', a: 'Werner Siemens' }],
  ['daniel_ek', 'Daniel Ek', 'person', 2, { t: 'entrepreneur' }],
  ['reed_hastings', 'Reed Hastings', 'person', 3, { t: 'entrepreneur' }],
  ['jack_ma', 'Jack Ma', 'person', 4, { t: 'entrepreneur', a: 'Ma Yun' }],
  ['ren_zhengfei', 'Ren Zhengfei', 'person', 2, { t: 'entrepreneur' }],
  ['kevin_systrom', 'Kevin Systrom', 'person', 2, { t: 'entrepreneur programmer' }],
  ['jan_koum', 'Jan Koum', 'person', 2, { t: 'entrepreneur programmer' }],
  ['jawed_karim', 'Jawed Karim', 'person', 1, { t: 'entrepreneur programmer' }],
  ['chad_hurley', 'Chad Hurley', 'person', 1, { t: 'entrepreneur' }],
  ['william_boeing', 'William Boeing', 'person', 2, { t: 'entrepreneur' }],
  ['ole_kirk', 'Ole Kirk Christiansen', 'person', 2, { t: 'entrepreneur' }],
  ['adi_dassler', 'Adolf Dassler', 'person', 3, { t: 'entrepreneur', a: 'Adi Dassler' }],
  ['rudolf_dassler', 'Rudolf Dassler', 'person', 2, { t: 'entrepreneur' }],
  ['henri_nestle', 'Henri Nestle', 'person', 2, { t: 'entrepreneur', a: 'Heinrich Nestle' }],
  ['hans_wilsdorf', 'Hans Wilsdorf', 'person', 1, { t: 'entrepreneur' }],
  ['walt_disney', 'Walt Disney', 'person', 5, { t: 'entrepreneur director', d: 'film' }],
  ['ed_catmull', 'Ed Catmull', 'person', 2, { t: 'programmer entrepreneur' }],
  ['guido', 'Guido van Rossum', 'person', 3, { t: 'programmer', a: 'van Rossum' }],
  ['torvalds', 'Linus Torvalds', 'person', 4, { t: 'programmer', a: 'Torvalds' }],
  ['dennis_ritchie', 'Dennis Ritchie', 'person', 3, { t: 'programmer', a: 'Ritchie' }],
  ['ken_thompson', 'Ken Thompson', 'person', 2, { t: 'programmer' }],
  ['james_gosling', 'James Gosling', 'person', 2, { t: 'programmer', a: 'Gosling' }],
  ['brendan_eich', 'Brendan Eich', 'person', 2, { t: 'programmer', a: 'Eich' }],
  ['bjarne', 'Bjarne Stroustrup', 'person', 2, { t: 'programmer', a: 'Stroustrup' }],
  ['alan_turing', 'Alan Turing', 'person', 5, { t: 'mathematician programmer', a: 'Turing' }],
]);

const software = entities('technology', [
  ['tech_chatgpt', 'ChatGPT', 'software', 5, { a: 'Chat GPT', qid: 'Q115227873' }],
  ['artificial_intelligence', 'Artificial intelligence', 'concept', 5, { a: 'AI|A.I.', qid: 'Q11660' }],
  ['python', 'Python', 'software', 5, { a: 'Python programming language' }],
  ['linux', 'Linux', 'software', 5, { a: 'Linux kernel' }],
  ['git', 'Git', 'software', 4],
  ['c_lang', 'C', 'software', 4, { a: 'C programming language|C language' }],
  ['unix', 'Unix', 'software', 4, { a: 'UNIX' }],
  ['java', 'Java', 'software', 4, { a: 'Java programming language' }],
  ['javascript', 'JavaScript', 'software', 5, { a: 'JS|ECMAScript' }],
  ['cpp', 'C++', 'software', 4, { a: 'Cplusplus|CPP' }],
  ['windows', 'Microsoft Windows', 'software', 5, { a: 'Windows' }],
  ['iphone', 'iPhone', 'invention', 5],
  ['playstation', 'PlayStation', 'invention', 5, { the: true, a: 'PS1|Sony PlayStation' }],
  ['walkman', 'Walkman', 'invention', 4, { the: true, a: 'Sony Walkman' }],
  ['game_boy', 'Game Boy', 'invention', 4, { the: true, a: 'Gameboy' }],
  ['turing_machine', 'Turing machine', 'concept', 4, { the: true, d: 'math' }],
  ['turing_test', 'Turing test', 'concept', 4, { the: true }],
  ['enigma', 'Enigma machine', 'invention', 4, { the: true, a: 'Enigma', d: 'history' }],
  ['monty_python', 'Monty Python', 'band', 4, { a: "Monty Python's Flying Circus", d: 'film' }],
]);

const techCities = entities('geography', [
  ['sant_agata', "Sant'Agata Bolognese", 'city', 1, { a: 'Sant Agata Bolognese' }],
  ['boulogne_billancourt', 'Boulogne-Billancourt', 'city', 1],
  ['austin', 'Austin', 'city', 3],
  ['hawthorne', 'Hawthorne', 'city', 1],
  ['billund', 'Billund', 'city', 2],
  ['vevey', 'Vevey', 'city', 2],
  ['burbank', 'Burbank', 'city', 2],
  ['emeryville', 'Emeryville', 'city', 1],
  ['los_gatos', 'Los Gatos', 'city', 1],
  ['haarlem', 'Haarlem', 'city', 2],
  ['albuquerque', 'Albuquerque', 'city', 2],
  ['wiener_neustadt', 'Wiener Neustadt', 'city', 1],
  ['winningen', 'Winningen', 'city', 1],
  ['milton_keynes', 'Milton Keynes', 'city', 2],
  ['renazzo', 'Renazzo', 'city', 1],
  ['nagoya', 'Nagoya', 'city', 3],
  ['kulmbach', 'Kulmbach', 'city', 1],
  ['merseburg', 'Merseburg', 'city', 1],
  ['white_plains', 'White Plains', 'city', 1],
  ['san_jose', 'San Jose', 'city', 3],
  ['bletchley_park', 'Bletchley Park', 'org', 3, { d: 'history', a: 'Government Code and Cypher School|GC&CS' }],
]);

const techLinks = links(`
sant_agata city_in italy
boulogne_billancourt city_in france
austin city_in usa
hawthorne city_in usa
billund city_in denmark
vevey city_in switzerland
burbank city_in usa
emeryville city_in usa
los_gatos city_in usa
haarlem city_in netherlands
albuquerque city_in usa
wiener_neustadt city_in austria
winningen city_in germany
milton_keynes city_in uk
renazzo city_in italy
nagoya city_in japan
kulmbach city_in germany
merseburg city_in germany
white_plains city_in usa
san_jose city_in usa
bletchley_park located_in milton_keynes

porsche founded_by ferdinand_porsche ferry_porsche
audi founded_by august_horch
opel founded_by adam_opel
mercedes founded_by karl_benz gottlieb_daimler
ferrari founded_by enzo_ferrari
lamborghini founded_by ferruccio_lamborghini
renault founded_by louis_renault
citroen founded_by andre_citroen
ford founded_by henry_ford
tesla_inc founded_by martin_eberhard marc_tarpenning elon_musk
toyota founded_by kiichiro_toyoda
honda founded_by soichiro_honda
apple founded_by steve_jobs wozniak ronald_wayne
microsoft founded_by bill_gates paul_allen
google founded_by larry_page sergey_brin
amazon founded_by jeff_bezos
meta founded_by zuckerberg
spacex founded_by elon_musk
sony founded_by akio_morita masaru_ibuka
nintendo founded_by fusajiro_yamauchi
samsung founded_by lee_byung_chul
siemens founded_by werner_siemens
spotify founded_by daniel_ek
netflix founded_by reed_hastings
alibaba founded_by jack_ma
huawei founded_by ren_zhengfei
instagram founded_by kevin_systrom
whatsapp founded_by jan_koum
youtube founded_by jawed_karim chad_hurley
boeing founded_by william_boeing
lego founded_by ole_kirk
adidas founded_by adi_dassler
puma founded_by rudolf_dassler
nestle founded_by henri_nestle
rolex founded_by hans_wilsdorf
disney founded_by walt_disney
pixar founded_by ed_catmull steve_jobs

porsche hq_city stuttgart
volkswagen hq_city wolfsburg
audi hq_city ingolstadt
bmw hq_city munich
mercedes hq_city stuttgart
opel hq_city ruesselsheim
ferrari hq_city maranello
lamborghini hq_city sant_agata
fiat hq_city turin
alfa_romeo hq_city turin
ducati hq_city bologna
renault hq_city boulogne_billancourt
dacia hq_city mioveni
skoda hq_city mlada_boleslav
volvo_cars hq_city gothenburg
geely hq_city hangzhou
ford hq_city dearborn
general_motors hq_city detroit
tesla_inc hq_city austin
toyota hq_city toyota_city
honda hq_city tokyo
hyundai hq_city seoul
tata_motors hq_city mumbai
byd hq_city shenzhen
apple hq_city cupertino
microsoft hq_city redmond
google hq_city mountain_view
amazon hq_city seattle
meta hq_city menlo_park
spacex hq_city hawthorne
nokia hq_city espoo
sony hq_city tokyo
nintendo hq_city kyoto
siemens hq_city munich
philips hq_city amsterdam
spotify hq_city stockholm
netflix hq_city los_gatos
alibaba hq_city hangzhou
tencent hq_city shenzhen
huawei hq_city shenzhen
lego hq_city billund
adidas hq_city herzogenaurach
puma hq_city herzogenaurach
nestle hq_city vevey
rolex hq_city geneva
disney hq_city burbank
pixar hq_city emeryville
citroen hq_country france
samsung hq_country south_korea
jlr hq_country uk
bentley hq_country uk
mini hq_country uk
boeing hq_country usa
instagram hq_country usa
whatsapp hq_country usa
youtube hq_country usa
linkedin hq_country usa
github hq_country usa

lamborghini owned_by audi
audi owned_by volkswagen
ducati owned_by audi
bentley owned_by volkswagen
skoda owned_by volkswagen
dacia owned_by renault
mini owned_by bmw
volvo_cars owned_by geely
jlr owned_by tata_motors
instagram owned_by meta
whatsapp owned_by meta
youtube owned_by google
linkedin owned_by microsoft
github owned_by microsoft
pixar owned_by disney

tesla_inc named_after tesla
python named_after monty_python

python developed_by guido
linux developed_by torvalds
git developed_by torvalds
c_lang developed_by dennis_ritchie
unix developed_by ken_thompson dennis_ritchie
java developed_by james_gosling
javascript developed_by brendan_eich
cpp developed_by bjarne
turing_machine developed_by alan_turing
turing_test developed_by alan_turing
turing_machine named_after alan_turing
turing_test named_after alan_turing

windows product_of microsoft
iphone product_of apple
playstation product_of sony
walkman product_of sony
game_boy product_of nintendo
c_lang product_of bell_labs
unix product_of bell_labs

ferdinand_porsche born_city maffersdorf
ferry_porsche born_city wiener_neustadt
august_horch born_city winningen
adam_opel born_city ruesselsheim
enzo_ferrari born_city modena
ferruccio_lamborghini born_city renazzo
louis_renault born_city paris
andre_citroen born_city paris
henry_ford born_city dearborn
elon_musk born_city pretoria
kiichiro_toyoda born_country japan
soichiro_honda born_country japan
steve_jobs born_city san_francisco
wozniak born_city san_jose
bill_gates born_city seattle
paul_allen born_city seattle
larry_page born_country usa
sergey_brin born_city moscow
jeff_bezos born_city albuquerque
zuckerberg born_city white_plains
akio_morita born_city nagoya
masaru_ibuka born_country japan
fusajiro_yamauchi born_city kyoto
lee_byung_chul born_country south_korea
werner_siemens born_country germany
daniel_ek born_city stockholm
reed_hastings born_city boston
jack_ma born_city hangzhou
ren_zhengfei born_country china
kevin_systrom born_country usa
jan_koum born_country ukraine
jawed_karim born_city merseburg
william_boeing born_city detroit
ole_kirk born_country denmark
adi_dassler born_city herzogenaurach
rudolf_dassler born_city herzogenaurach
henri_nestle born_city frankfurt
hans_wilsdorf born_city kulmbach
walt_disney born_city chicago
guido born_city haarlem
torvalds born_city helsinki
dennis_ritchie born_country usa
ken_thompson born_country usa
james_gosling born_country canada
brendan_eich born_country usa
bjarne born_country denmark
alan_turing born_city london
alan_turing studied_at cambridge_uni princeton_uni
alan_turing worked_at bletchley_park
dennis_ritchie worked_at bell_labs
ken_thompson worked_at bell_labs
`);

const techFacts = facts([
  ['tech_chatgpt', 'archive_fact', 'artificial_intelligence', {
    q: 'What kind of technology lets ChatGPT generate replies?',
    qi: 'Which OpenAI chatbot launched in 2022 and made conversational AI widely familiar?',
    note: 'ChatGPT uses a language model, a type of generative AI, to respond in conversation.',
    objectAliases: ['Generative AI', 'Artificial intelligence model', 'Language model', 'Large language model', 'LLM', 'Machine learning', 'Neural network', 'Neural networks'],
    clueBase: 1,
  }],
  ['artificial_intelligence', 'archive_fact', 'alan_turing', {
    q: 'Which British computer scientist proposed the imitation game as a test of machine intelligence?',
    note: 'Alan Turing described the imitation game in his 1950 paper Computing Machinery and Intelligence.',
  }],
  ['ferdinand_porsche', 'born_country', 'czechia', {}],
  ['porsche', 'founded_by', 'ferdinand_porsche', {
    note: 'Ferdinand Porsche founded the company in Stuttgart in 1931; his son Ferry built its first car.',
  }],
  ['beetle', 'designed_by', 'ferdinand_porsche', { note: 'Ferdinand Porsche designed the Volkswagen Beetle in the 1930s.' }],
  ['adi_dassler', 'born_city', 'herzogenaurach', { note: 'Adidas and Puma were founded by the feuding Dassler brothers, both from Herzogenaurach.' }],
]);

export default module(companies, founders, software, techCities, techLinks, techFacts);
