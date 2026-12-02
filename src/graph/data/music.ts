import { entities, facts, links, module } from '../dsl';

const composers = entities('music', [
  ['bach', 'Johann Sebastian Bach', 'person', 5, { t: 'composer', a: 'Bach|J. S. Bach|JS Bach' }],
  ['mozart', 'Wolfgang Amadeus Mozart', 'person', 5, { t: 'composer', a: 'Mozart' }],
  ['beethoven', 'Ludwig van Beethoven', 'person', 5, { t: 'composer', a: 'Beethoven' }],
  ['haydn', 'Joseph Haydn', 'person', 4, { t: 'composer', a: 'Haydn|Franz Joseph Haydn' }],
  ['schubert', 'Franz Schubert', 'person', 4, { t: 'composer', a: 'Schubert' }],
  ['brahms', 'Johannes Brahms', 'person', 4, { t: 'composer', a: 'Brahms' }],
  ['wagner', 'Richard Wagner', 'person', 5, { t: 'composer', a: 'Wagner' }],
  ['verdi', 'Giuseppe Verdi', 'person', 5, { t: 'composer', a: 'Verdi' }],
  ['puccini', 'Giacomo Puccini', 'person', 4, { t: 'composer', a: 'Puccini' }],
  ['vivaldi', 'Antonio Vivaldi', 'person', 5, { t: 'composer', a: 'Vivaldi' }],
  ['chopin', 'Frédéric Chopin', 'person', 5, { t: 'composer', a: 'Chopin|Fryderyk Chopin' }],
  ['liszt', 'Franz Liszt', 'person', 4, { t: 'composer', a: 'Liszt|Liszt Ferenc' }],
  ['tchaikovsky', 'Pyotr Ilyich Tchaikovsky', 'person', 5, { t: 'composer', a: 'Tchaikovsky|Peter Tchaikovsky|Chaikovsky' }],
  ['rachmaninoff', 'Sergei Rachmaninoff', 'person', 4, { t: 'composer', a: 'Rachmaninoff|Rachmaninov' }],
  ['stravinsky', 'Igor Stravinsky', 'person', 4, { t: 'composer', a: 'Stravinsky' }],
  ['mahler', 'Gustav Mahler', 'person', 4, { t: 'composer', a: 'Mahler' }],
  ['dvorak', 'Antonín Dvořák', 'person', 4, { t: 'composer', a: 'Dvorak' }],
  ['smetana', 'Bedrich Smetana', 'person', 3, { t: 'composer', a: 'Smetana' }],
  ['grieg', 'Edvard Grieg', 'person', 4, { t: 'composer', a: 'Grieg' }],
  ['sibelius', 'Jean Sibelius', 'person', 4, { t: 'composer', a: 'Sibelius' }],
  ['debussy', 'Claude Debussy', 'person', 4, { t: 'composer', a: 'Debussy' }],
  ['ravel', 'Maurice Ravel', 'person', 4, { t: 'composer', a: 'Ravel' }],
  ['bizet', 'Georges Bizet', 'person', 4, { t: 'composer', a: 'Bizet' }],
  ['richard_strauss', 'Richard Strauss', 'person', 4, { t: 'composer' }],
  ['johann_strauss', 'Johann Strauss II', 'person', 4, { t: 'composer', a: 'Johann Strauss|Johann Strauss the Younger|The Waltz King' }],
  ['prokofiev', 'Sergei Prokofiev', 'person', 4, { t: 'composer', a: 'Prokofiev' }],
  ['shostakovich', 'Dmitri Shostakovich', 'person', 4, { t: 'composer', a: 'Shostakovich' }],
  ['bartok', 'Béla Bartók', 'person', 4, { t: 'composer', a: 'Bartok' }],
  ['handel', 'George Frideric Handel', 'person', 5, { t: 'composer', a: 'Handel|Georg Friedrich Handel' }],
  ['monteverdi', 'Claudio Monteverdi', 'person', 3, { t: 'composer', a: 'Monteverdi' }],
  ['rossini', 'Gioachino Rossini', 'person', 4, { t: 'composer', a: 'Rossini' }],
  ['mendelssohn', 'Felix Mendelssohn', 'person', 4, { t: 'composer', a: 'Mendelssohn' }],
  ['holst', 'Gustav Holst', 'person', 3, { t: 'composer', a: 'Holst' }],
  ['orff', 'Carl Orff', 'person', 3, { t: 'composer', a: 'Orff' }],
  ['gounod', 'Charles Gounod', 'person', 2, { t: 'composer', a: 'Gounod' }],
  ['kurt_weill', 'Kurt Weill', 'person', 3, { t: 'composer', a: 'Weill' }],
  ['morricone', 'Ennio Morricone', 'person', 4, { t: 'composer', a: 'Morricone' }],
]);

const works = entities('music', [
  ['brandenburg', 'Brandenburg Concertos', 'composition', 4, { the: true }],
  ['magic_flute', 'The Magic Flute', 'opera', 5, { a: 'Die Zauberflote|Magic Flute' }],
  ['don_giovanni', 'Don Giovanni', 'opera', 4],
  ['marriage_figaro', 'The Marriage of Figaro', 'opera', 4, { a: 'Le nozze di Figaro|Marriage of Figaro' }],
  ['ninth_symphony', 'Symphony No. 9', 'composition', 5, { a: "Beethoven's Ninth|Ninth Symphony|Choral Symphony|Symphony No 9" }],
  ['fur_elise', 'Fur Elise', 'composition', 5, { a: 'Für Elise' }],
  ['moonlight_sonata', 'Moonlight Sonata', 'composition', 5, { the: true, a: 'Piano Sonata No. 14' }],
  ['ring_cycle', 'Der Ring des Nibelungen', 'opera', 4, { a: 'The Ring Cycle|Ring Cycle|The Ring of the Nibelung|Ring of the Nibelung' }],
  ['valkyrie', 'Die Walkure', 'opera', 4, { a: 'The Valkyrie|Ride of the Valkyries|Die Walküre' }],
  ['la_traviata', 'La traviata', 'opera', 4, { a: 'Traviata' }],
  ['aida', 'Aida', 'opera', 4],
  ['otello', 'Otello', 'opera', 3],
  ['la_boheme', 'La boheme', 'opera', 4, { a: 'Boheme' }],
  ['tosca', 'Tosca', 'opera', 4],
  ['madama_butterfly', 'Madama Butterfly', 'opera', 4, { a: 'Madame Butterfly' }],
  ['four_seasons', 'The Four Seasons', 'composition', 5, { a: 'Four Seasons|Le quattro stagioni' }],
  ['swan_lake', 'Swan Lake', 'composition', 5],
  ['nutcracker', 'The Nutcracker', 'composition', 5, { a: 'Nutcracker' }],
  ['onegin_opera', 'Eugene Onegin', 'opera', 3],
  ['overture_1812', '1812 Overture', 'composition', 4, { the: true, a: 'The 1812 Overture|Year 1812' }],
  ['rite_of_spring', 'The Rite of Spring', 'composition', 4, { a: 'Rite of Spring|Le Sacre du printemps' }],
  ['new_world', 'Symphony No. 9 "From the New World"', 'composition', 4, { a: 'New World Symphony|From the New World' }],
  ['ma_vlast', 'Ma vlast', 'composition', 3, { a: 'Má vlast|My Homeland|Vltava|The Moldau' }],
  ['peer_gynt_suite', 'Peer Gynt Suite', 'composition', 4, { the: true, a: 'In the Hall of the Mountain King|Morning Mood' }],
  ['finlandia', 'Finlandia', 'composition', 4],
  ['clair_de_lune', 'Clair de lune', 'composition', 5],
  ['bolero', 'Bolero', 'composition', 5, { a: 'Boléro' }],
  ['carmen_opera', 'Carmen', 'opera', 5],
  ['zarathustra_strauss', 'Also sprach Zarathustra', 'composition', 4, { a: 'Thus Spoke Zarathustra (Strauss)' }],
  ['blue_danube', 'The Blue Danube', 'composition', 5, { a: 'Blue Danube|An der schonen blauen Donau' }],
  ['peter_wolf', 'Peter and the Wolf', 'composition', 4],
  ['romeo_ballet', 'Romeo and Juliet (Prokofiev)', 'composition', 3, { a: 'Dance of the Knights' }],
  ['messiah', 'Messiah', 'composition', 5, { a: 'Hallelujah Chorus|The Messiah' }],
  ['barber_seville', 'The Barber of Seville', 'opera', 4, { a: 'Il barbiere di Siviglia|Barber of Seville' }],
  ['william_tell_opera', 'William Tell', 'opera', 4, { a: 'Guillaume Tell|William Tell Overture' }],
  ['midsummer_music', "A Midsummer Night's Dream (Mendelssohn)", 'composition', 3, { a: 'Wedding March' }],
  ['the_planets', 'The Planets', 'composition', 4, { a: 'Planets Suite' }],
  ['carmina_burana', 'Carmina Burana', 'composition', 4, { a: 'O Fortuna' }],
  ['orfeo', "L'Orfeo", 'opera', 2, { a: 'Orfeo' }],
  ['faust_opera', 'Faust (Gounod)', 'opera', 2],
  ['hungarian_rhapsodies', 'Hungarian Rhapsodies', 'composition', 4, { the: true, a: 'Hungarian Rhapsody No. 2|Hungarian Rhapsody' }],
  ['dollar_trilogy_score', 'The Ecstasy of Gold', 'composition', 3],
]);

const bands = entities('music', [
  ['beatles', 'The Beatles', 'band', 5, { a: 'Beatles' }],
  ['rolling_stones', 'The Rolling Stones', 'band', 5, { a: 'Rolling Stones|The Stones' }],
  ['queen', 'Queen', 'band', 5],
  ['pink_floyd', 'Pink Floyd', 'band', 5],
  ['led_zeppelin', 'Led Zeppelin', 'band', 5],
  ['kraftwerk', 'Kraftwerk', 'band', 4],
  ['abba', 'ABBA', 'band', 5],
  ['daft_punk', 'Daft Punk', 'band', 5],
  ['u2', 'U2', 'band', 5],
  ['radiohead', 'Radiohead', 'band', 5],
  ['nirvana', 'Nirvana', 'band', 5],
  ['the_doors', 'The Doors', 'band', 4, { a: 'Doors' }],
  ['steppenwolf_band', 'Steppenwolf', 'band', 3],
]);

const musicians = entities('music', [
  ['lennon', 'John Lennon', 'person', 5, { t: 'musician', a: 'Lennon' }],
  ['mccartney', 'Paul McCartney', 'person', 5, { t: 'musician', a: 'McCartney' }],
  ['harrison', 'George Harrison', 'person', 4, { t: 'musician' }],
  ['ringo', 'Ringo Starr', 'person', 4, { t: 'musician', a: 'Ringo|Richard Starkey' }],
  ['jagger', 'Mick Jagger', 'person', 5, { t: 'musician', a: 'Jagger' }],
  ['keith_richards', 'Keith Richards', 'person', 4, { t: 'musician' }],
  ['freddie_mercury', 'Freddie Mercury', 'person', 5, { t: 'musician', a: 'Farrokh Bulsara|Mercury' }],
  ['brian_may', 'Brian May', 'person', 4, { t: 'musician astronomer' }],
  ['roger_taylor', 'Roger Taylor', 'person', 3, { t: 'musician' }],
  ['john_deacon', 'John Deacon', 'person', 3, { t: 'musician' }],
  ['roger_waters', 'Roger Waters', 'person', 4, { t: 'musician' }],
  ['david_gilmour', 'David Gilmour', 'person', 4, { t: 'musician', a: 'Gilmour' }],
  ['syd_barrett', 'Syd Barrett', 'person', 3, { t: 'musician' }],
  ['jimmy_page', 'Jimmy Page', 'person', 4, { t: 'musician' }],
  ['robert_plant', 'Robert Plant', 'person', 4, { t: 'musician' }],
  ['ralf_hutter', 'Ralf Hutter', 'person', 2, { t: 'musician', a: 'Ralf Huetter' }],
  ['florian_schneider', 'Florian Schneider', 'person', 2, { t: 'musician' }],
  ['agnetha', 'Agnetha Faltskog', 'person', 3, { t: 'musician', a: 'Agnetha' }],
  ['bjorn', 'Bjorn Ulvaeus', 'person', 3, { t: 'musician', a: 'Bjorn' }],
  ['benny', 'Benny Andersson', 'person', 3, { t: 'musician', a: 'Benny' }],
  ['frida', 'Anni-Frid Lyngstad', 'person', 3, { t: 'musician', a: 'Frida|Anni-Frid' }],
  ['bangalter', 'Thomas Bangalter', 'person', 3, { t: 'musician' }],
  ['guy_manuel', 'Guy-Manuel de Homem-Christo', 'person', 2, { t: 'musician', a: 'Guy-Man' }],
  ['bono', 'Bono', 'person', 5, { t: 'musician', a: 'Paul Hewson' }],
  ['the_edge', 'The Edge', 'person', 3, { t: 'musician', a: 'Edge|David Evans' }],
  ['thom_yorke', 'Thom Yorke', 'person', 4, { t: 'musician' }],
  ['kurt_cobain', 'Kurt Cobain', 'person', 5, { t: 'musician', a: 'Cobain' }],
  ['dave_grohl', 'Dave Grohl', 'person', 4, { t: 'musician', a: 'Grohl' }],
  ['jim_morrison', 'Jim Morrison', 'person', 4, { t: 'musician', a: 'Morrison' }],
  ['john_kay', 'John Kay', 'person', 1, { t: 'musician' }],
  ['bob_dylan', 'Bob Dylan', 'person', 5, { t: 'musician poet', a: 'Dylan|Robert Zimmerman' }],
]);

const albums = entities('music', [
  ['abbey_road', 'Abbey Road', 'album', 5],
  ['sgt_pepper', "Sgt. Pepper's Lonely Hearts Club Band", 'album', 5, { a: 'Sgt Pepper|Sgt. Pepper' }],
  ['revolver', 'Revolver', 'album', 4],
  ['dark_side', 'The Dark Side of the Moon', 'album', 5, { a: 'Dark Side of the Moon' }],
  ['the_wall', 'The Wall', 'album', 5],
  ['wish_you_were_here', 'Wish You Were Here', 'album', 4],
  ['night_opera', 'A Night at the Opera', 'album', 4],
  ['led_zep_iv', 'Led Zeppelin IV', 'album', 4, { a: 'Untitled|Four Symbols' }],
  ['man_machine', 'The Man-Machine', 'album', 3, { a: 'Man Machine|Die Mensch-Maschine' }],
  ['autobahn', 'Autobahn', 'album', 3],
  ['discovery', 'Discovery', 'album', 4],
  ['random_access', 'Random Access Memories', 'album', 4],
  ['arrival', 'Arrival', 'album', 3],
  ['joshua_tree', 'The Joshua Tree', 'album', 4, { a: 'Joshua Tree' }],
  ['ok_computer', 'OK Computer', 'album', 5],
  ['kid_a', 'Kid A', 'album', 4],
  ['nevermind', 'Nevermind', 'album', 5],
  ['highway_61', 'Highway 61 Revisited', 'album', 4],
  ['sticky_fingers', 'Sticky Fingers', 'album', 3],
]);

const placesMu = entities('geography', [
  ['raiding', 'Raiding', 'city', 1, { a: 'Doborjan' }],
  ['semyonovo', 'Semyonovo', 'city', 1],
  ['oranienbaum', 'Lomonosov', 'city', 1, { a: 'Oranienbaum' }],
  ['kaliste', 'Kaliste', 'city', 1],
  ['nelahozeves', 'Nelahozeves', 'city', 1],
  ['litomysl', 'Litomysl', 'city', 1],
  ['bergen', 'Bergen', 'city', 3],
  ['hameenlinna', 'Hameenlinna', 'city', 1],
  ['ciboure', 'Ciboure', 'city', 1],
  ['sontsivka', 'Sontsivka', 'city', 1],
  ['nagyszentmiklos', 'Sânnicolau Mare', 'city', 1, { a: 'Nagyszentmiklos' }],
  ['halle', 'Halle', 'city', 2],
  ['pesaro', 'Pesaro', 'city', 2],
  ['cheltenham', 'Cheltenham', 'city', 2],
  ['dessau', 'Dessau', 'city', 2],
  ['duluth', 'Duluth', 'city', 1],
  ['aberdeen_wa', 'Aberdeen, Washington', 'city', 1],
  ['abingdon', 'Abingdon', 'city', 1],
  ['melbourne_fl', 'Melbourne, Florida', 'city', 1],
  ['tilsit', 'Sovetsk', 'city', 1, { a: 'Tilsit' }],
]);

const muLinks = links(`
raiding city_in austria
semyonovo city_in russia
oranienbaum city_in russia
kaliste city_in czechia
nelahozeves city_in czechia
litomysl city_in czechia
bergen city_in norway
hameenlinna city_in finland
ciboure city_in france
sontsivka city_in ukraine
nagyszentmiklos city_in romania
halle city_in germany
pesaro city_in italy
cheltenham city_in uk
dessau city_in germany
duluth city_in usa
aberdeen_wa city_in usa
abingdon city_in uk
melbourne_fl city_in usa
tilsit city_in russia

bach born_city eisenach
mozart born_city salzburg
mozart born_state holy_roman_empire
mozart died_city vienna
beethoven born_city bonn
beethoven born_state holy_roman_empire
beethoven died_city vienna
beethoven student_of haydn
haydn born_city rohrau
haydn born_state holy_roman_empire
schubert born_city vienna
brahms born_city hamburg
wagner born_city leipzig
wagner died_city venice
verdi born_city busseto
puccini born_city lucca
vivaldi born_city venice
chopin born_city zelazowa_wola
chopin died_city paris
liszt born_city raiding
liszt born_state austrian_empire
tchaikovsky born_city votkinsk
rachmaninoff born_city semyonovo
stravinsky born_city oranienbaum
mahler born_city kaliste
mahler born_state austrian_empire
dvorak born_city nelahozeves
dvorak born_state austrian_empire
smetana born_city litomysl
smetana born_state austrian_empire
grieg born_city bergen
sibelius born_city hameenlinna
debussy born_city saint_germain_en_laye
ravel born_city ciboure
bizet born_city paris
richard_strauss born_city munich
johann_strauss born_city vienna
prokofiev born_city sontsivka
shostakovich born_city saint_petersburg
bartok born_city nagyszentmiklos
bartok born_state austria_hungary
handel born_city halle
handel died_city london
monteverdi born_city cremona
rossini born_city pesaro
mendelssohn born_city hamburg
holst born_city cheltenham
orff born_city munich
gounod born_city paris
kurt_weill born_city dessau
morricone born_city rome

brandenburg composer bach
magic_flute composer mozart
don_giovanni composer mozart
marriage_figaro composer mozart
ninth_symphony composer beethoven
fur_elise composer beethoven
moonlight_sonata composer beethoven
ring_cycle composer wagner
valkyrie composer wagner
la_traviata composer verdi
aida composer verdi
otello composer verdi
la_boheme composer puccini
tosca composer puccini
madama_butterfly composer puccini
four_seasons composer vivaldi
swan_lake composer tchaikovsky
nutcracker composer tchaikovsky
onegin_opera composer tchaikovsky
overture_1812 composer tchaikovsky
rite_of_spring composer stravinsky
new_world composer dvorak
ma_vlast composer smetana
peer_gynt_suite composer grieg
finlandia composer sibelius
clair_de_lune composer debussy
bolero composer ravel
carmen_opera composer bizet
zarathustra_strauss composer richard_strauss
blue_danube composer johann_strauss
peter_wolf composer prokofiev
romeo_ballet composer prokofiev
messiah composer handel
barber_seville composer rossini
william_tell_opera composer rossini
midsummer_music composer mendelssohn
the_planets composer holst
carmina_burana composer orff
orfeo composer monteverdi
faust_opera composer gounod
hungarian_rhapsodies composer liszt
dollar_trilogy_score composer morricone

onegin_opera adapted_from eugene_onegin
otello adapted_from othello
peer_gynt_suite adapted_from peer_gynt
carmen_opera adapted_from carmen_novella
romeo_ballet adapted_from romeo_and_juliet
midsummer_music adapted_from midsummer
faust_opera adapted_from faust
william_tell_opera adapted_from william_tell
zarathustra_strauss based_on zarathustra
ninth_symphony based_on ode_to_joy

lennon band_member beatles
mccartney band_member beatles
harrison band_member beatles
ringo band_member beatles
jagger band_member rolling_stones
keith_richards band_member rolling_stones
freddie_mercury band_member queen
brian_may band_member queen
roger_taylor band_member queen
john_deacon band_member queen
roger_waters band_member pink_floyd
david_gilmour band_member pink_floyd
syd_barrett band_member pink_floyd
jimmy_page band_member led_zeppelin
robert_plant band_member led_zeppelin
ralf_hutter band_member kraftwerk
florian_schneider band_member kraftwerk
agnetha band_member abba
bjorn band_member abba
benny band_member abba
frida band_member abba
bangalter band_member daft_punk
guy_manuel band_member daft_punk
bono band_member u2
the_edge band_member u2
thom_yorke band_member radiohead
kurt_cobain band_member nirvana
dave_grohl band_member nirvana
jim_morrison band_member the_doors
john_kay band_member steppenwolf_band

beatles founded_by lennon mccartney
the_doors named_after doors_perception
steppenwolf_band named_after steppenwolf_novel

abbey_road performed_by beatles
sgt_pepper performed_by beatles
revolver performed_by beatles
dark_side performed_by pink_floyd
the_wall performed_by pink_floyd
wish_you_were_here performed_by pink_floyd
night_opera performed_by queen
led_zep_iv performed_by led_zeppelin
man_machine performed_by kraftwerk
autobahn performed_by kraftwerk
discovery performed_by daft_punk
random_access performed_by daft_punk
arrival performed_by abba
joshua_tree performed_by u2
ok_computer performed_by radiohead
kid_a performed_by radiohead
nevermind performed_by nirvana
highway_61 performed_by bob_dylan
sticky_fingers performed_by rolling_stones

lennon born_city liverpool
mccartney born_city liverpool
harrison born_city liverpool
ringo born_city liverpool
jagger born_country uk
freddie_mercury born_city stone_town
brian_may born_country uk
roger_waters born_country uk
david_gilmour born_city cambridge_uk
syd_barrett born_city cambridge_uk
jimmy_page born_country uk
robert_plant born_country uk
ralf_hutter born_country germany
florian_schneider born_country germany
agnetha born_country sweden
bjorn born_city gothenburg
benny born_city stockholm
frida born_country norway
bangalter born_city paris
guy_manuel born_country france
bono born_city dublin
the_edge born_country uk
thom_yorke born_country uk
kurt_cobain born_city aberdeen_wa
dave_grohl born_country usa
jim_morrison born_city melbourne_fl
john_kay born_city tilsit
bob_dylan born_city duluth
bob_dylan won nobel_literature
`);

const muFacts = facts([
  ['freddie_mercury', 'born_city', 'stone_town', {
    note: 'Freddie Mercury was born Farrokh Bulsara in 1946 in Stone Town, Zanzibar (now Tanzania).',
  }],
  ['ninth_symphony', 'based_on', 'ode_to_joy', { note: "The finale of Beethoven's Ninth sets Schiller's poem Ode to Joy." }],
  ['zarathustra_strauss', 'based_on', 'zarathustra', { note: "Strauss's tone poem (1896) was inspired by Nietzsche's Thus Spoke Zarathustra." }],
  ['the_doors', 'named_after', 'doors_perception', { note: "The Doors took their name from Aldous Huxley's The Doors of Perception." }],
  ['steppenwolf_band', 'named_after', 'steppenwolf_novel', { note: "Steppenwolf named themselves after Hermann Hesse's novel." }],
]);

export default module(composers, works, bands, musicians, albums, placesMu, muLinks, muFacts);
