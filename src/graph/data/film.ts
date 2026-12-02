import { entities, facts, links, module } from '../dsl';

const directors = entities('film', [
  ['kubrick', 'Stanley Kubrick', 'person', 5, { t: 'director', a: 'Kubrick' }],
  ['hitchcock', 'Alfred Hitchcock', 'person', 5, { t: 'director', a: 'Hitchcock' }],
  ['spielberg', 'Steven Spielberg', 'person', 5, { t: 'director', a: 'Spielberg' }],
  ['coppola', 'Francis Ford Coppola', 'person', 5, { t: 'director', a: 'Coppola' }],
  ['scorsese', 'Martin Scorsese', 'person', 5, { t: 'director', a: 'Scorsese' }],
  ['tarantino', 'Quentin Tarantino', 'person', 5, { t: 'director', a: 'Tarantino' }],
  ['kurosawa', 'Akira Kurosawa', 'person', 4, { t: 'director', a: 'Kurosawa' }],
  ['miyazaki', 'Hayao Miyazaki', 'person', 5, { t: 'director', a: 'Miyazaki' }],
  ['fellini', 'Federico Fellini', 'person', 4, { t: 'director', a: 'Fellini' }],
  ['bergman', 'Ingmar Bergman', 'person', 4, { t: 'director', a: 'Bergman' }],
  ['tarkovsky', 'Andrei Tarkovsky', 'person', 4, { t: 'director', a: 'Tarkovsky' }],
  ['eisenstein', 'Sergei Eisenstein', 'person', 4, { t: 'director', a: 'Eisenstein' }],
  ['fritz_lang', 'Fritz Lang', 'person', 4, { t: 'director' }],
  ['murnau', 'F. W. Murnau', 'person', 3, { t: 'director', a: 'Murnau|Friedrich Wilhelm Murnau' }],
  ['chaplin', 'Charlie Chaplin', 'person', 5, { t: 'director actor', a: 'Chaplin|Charles Chaplin' }],
  ['george_lucas', 'George Lucas', 'person', 5, { t: 'director', a: 'Lucas' }],
  ['james_cameron', 'James Cameron', 'person', 5, { t: 'director', a: 'Cameron' }],
  ['nolan', 'Christopher Nolan', 'person', 5, { t: 'director', a: 'Nolan' }],
  ['peter_jackson', 'Peter Jackson', 'person', 4, { t: 'director' }],
  ['almodovar', 'Pedro Almodóvar', 'person', 4, { t: 'director', a: 'Almodovar' }],
  ['truffaut', 'Francois Truffaut', 'person', 4, { t: 'director', a: 'Truffaut' }],
  ['godard', 'Jean-Luc Godard', 'person', 4, { t: 'director', a: 'Godard' }],
  ['leone', 'Sergio Leone', 'person', 4, { t: 'director', a: 'Leone' }],
  ['annaud', 'Jean-Jacques Annaud', 'person', 2, { t: 'director', a: 'Annaud' }],
  ['david_lean', 'David Lean', 'person', 4, { t: 'director', a: 'Lean' }],
  ['orson_welles', 'Orson Welles', 'person', 5, { t: 'director actor', a: 'Welles' }],
  ['billy_wilder', 'Billy Wilder', 'person', 4, { t: 'director', a: 'Wilder' }],
  ['kieslowski', 'Krzysztof Kieslowski', 'person', 3, { t: 'director', a: 'Kieslowski' }],
  ['bong_joon_ho', 'Bong Joon-ho', 'person', 4, { t: 'director', a: 'Bong Joon Ho|Bong' }],
  ['ridley_scott', 'Ridley Scott', 'person', 5, { t: 'director' }],
  ['villeneuve', 'Denis Villeneuve', 'person', 4, { t: 'director', a: 'Villeneuve' }],
  ['david_lynch', 'David Lynch', 'person', 4, { t: 'director', a: 'Lynch' }],
  ['james_whale', 'James Whale', 'person', 2, { t: 'director' }],
  ['ron_clements', 'Ron Clements', 'person', 1, { t: 'director' }],
  ['john_musker', 'John Musker', 'person', 1, { t: 'director' }],
  ['isao_takahata', 'Isao Takahata', 'person', 3, { t: 'director', a: 'Takahata' }],
]);

const films = entities('film', [
  ['space_odyssey', '2001: A Space Odyssey', 'film', 5, { a: '2001|2001 A Space Odyssey' }],
  ['clockwork_orange', 'A Clockwork Orange', 'film', 5],
  ['the_shining', 'The Shining', 'film', 5],
  ['lolita_film', 'Lolita', 'film', 3],
  ['dr_strangelove', 'Dr. Strangelove', 'film', 4, { a: 'Dr Strangelove|Doctor Strangelove' }],
  ['psycho', 'Psycho', 'film', 5],
  ['vertigo', 'Vertigo', 'film', 5],
  ['the_birds', 'The Birds', 'film', 4],
  ['jaws', 'Jaws', 'film', 5],
  ['jurassic_park', 'Jurassic Park', 'film', 5],
  ['schindlers_list', "Schindler's List", 'film', 5],
  ['et', 'E.T. the Extra-Terrestrial', 'film', 5, { a: 'E.T.|ET' }],
  ['the_godfather', 'The Godfather', 'film', 5, { a: 'Godfather' }],
  ['apocalypse_now', 'Apocalypse Now', 'film', 5],
  ['taxi_driver', 'Taxi Driver', 'film', 5],
  ['pulp_fiction', 'Pulp Fiction', 'film', 5],
  ['seven_samurai', 'Seven Samurai', 'film', 5],
  ['rashomon', 'Rashomon', 'film', 4],
  ['throne_of_blood', 'Throne of Blood', 'film', 3, { a: 'Kumonosu-jo' }],
  ['ran', 'Ran', 'film', 3],
  ['spirited_away', 'Spirited Away', 'film', 5],
  ['totoro', 'My Neighbor Totoro', 'film', 4, { a: 'Totoro' }],
  ['la_dolce_vita', 'La Dolce Vita', 'film', 4],
  ['seventh_seal', 'The Seventh Seal', 'film', 4],
  ['solaris_film', 'Solaris', 'film', 3],
  ['stalker', 'Stalker', 'film', 3],
  ['potemkin', 'Battleship Potemkin', 'film', 4],
  ['metropolis_film', 'Metropolis', 'film', 4],
  ['m_film', 'M', 'film', 3],
  ['nosferatu', 'Nosferatu', 'film', 4],
  ['great_dictator', 'The Great Dictator', 'film', 4],
  ['modern_times', 'Modern Times', 'film', 4],
  ['indiana_crystal_skull', 'Indiana Jones and the Kingdom of the Crystal Skull', 'film', 4, { a: 'Kingdom of the Crystal Skull|Crystal Skull|Indiana Jones 4', qid: 'Q20793139' }],
  ['indiana_dial_of_destiny', 'Indiana Jones and the Dial of Destiny', 'film', 4, { a: 'Dial of Destiny|Indiana Jones 5', qid: 'Q24278982' }],
  ['star_wars', 'Star Wars', 'film', 5, { a: 'A New Hope|Star Wars: A New Hope|Star Wars Episode IV' }],
  ['titanic', 'Titanic', 'film', 5],
  ['avatar', 'Avatar', 'film', 5],
  ['inception', 'Inception', 'film', 5],
  ['interstellar', 'Interstellar', 'film', 5],
  ['fellowship', 'The Lord of the Rings: The Fellowship of the Ring', 'film', 5, { a: 'The Fellowship of the Ring|Fellowship of the Ring' }],
  ['all_about_my_mother', 'All About My Mother', 'film', 3],
  ['four_hundred_blows', 'The 400 Blows', 'film', 4, { a: '400 Blows|Les Quatre Cents Coups' }],
  ['breathless', 'Breathless', 'film', 4, { a: 'A bout de souffle' }],
  ['good_bad_ugly', 'The Good, the Bad and the Ugly', 'film', 5, { a: 'Good the Bad and the Ugly' }],
  ['name_of_rose_film', 'The Name of the Rose', 'film', 3],
  ['lawrence', 'Lawrence of Arabia', 'film', 5],
  ['zhivago_film', 'Doctor Zhivago', 'film', 4],
  ['citizen_kane', 'Citizen Kane', 'film', 5],
  ['some_like_it_hot', 'Some Like It Hot', 'film', 4],
  ['sunset_boulevard', 'Sunset Boulevard', 'film', 4, { a: 'Sunset Blvd.' }],
  ['three_colours_blue', 'Three Colours: Blue', 'film', 3, { a: 'Three Colors Blue|Blue' }],
  ['parasite', 'Parasite', 'film', 5],
  ['blade_runner', 'Blade Runner', 'film', 5],
  ['alien', 'Alien', 'film', 5],
  ['gladiator', 'Gladiator', 'film', 5],
  ['dune_film', 'Dune', 'film', 5, { a: 'Dune Part One' }],
  ['dune_1984', 'Dune (1984)', 'film', 2],
  ['frankenstein_film', 'Frankenstein (1931)', 'film', 3],
  ['little_mermaid_film', 'The Little Mermaid (1989)', 'film', 4],
  ['studio_ghibli', 'Studio Ghibli', 'company', 4, { t: 'studio' }],
  ['lucasfilm', 'Lucasfilm', 'company', 3, { t: 'studio' }],
]);

const actors = entities('film', [
  ['de_niro', 'Robert De Niro', 'person', 5, { t: 'actor', a: 'De Niro' }],
  ['brando', 'Marlon Brando', 'person', 5, { t: 'actor', a: 'Brando' }],
  ['al_pacino', 'Al Pacino', 'person', 5, { t: 'actor', a: 'Pacino' }],
  ['nicholson', 'Jack Nicholson', 'person', 5, { t: 'actor', a: 'Nicholson' }],
  ['marilyn', 'Marilyn Monroe', 'person', 5, { t: 'actor', a: 'Norma Jeane Mortenson' }],
  ['sean_connery', 'Sean Connery', 'person', 5, { t: 'actor', a: 'Connery' }],
  ['mifune', 'Toshiro Mifune', 'person', 4, { t: 'actor', a: 'Mifune' }],
  ['dicaprio', 'Leonardo DiCaprio', 'person', 5, { t: 'actor', a: 'DiCaprio' }],
  ['harrison_ford', 'Harrison Ford', 'person', 5, { t: 'actor' }],
  ['sigourney', 'Sigourney Weaver', 'person', 4, { t: 'actor' }],
  ['omar_sharif', 'Omar Sharif', 'person', 4, { t: 'actor', a: 'Sharif' }],
  ['peter_otoole', "Peter O'Toole", 'person', 4, { t: 'actor', a: 'OToole' }],
  ['von_sydow', 'Max von Sydow', 'person', 3, { t: 'actor', a: 'von Sydow' }],
  ['mastroianni', 'Marcello Mastroianni', 'person', 4, { t: 'actor', a: 'Mastroianni' }],
  ['anita_ekberg', 'Anita Ekberg', 'person', 3, { t: 'actor', a: 'Ekberg' }],
  ['eastwood', 'Clint Eastwood', 'person', 5, { t: 'actor director', a: 'Eastwood' }],
  ['binoche', 'Juliette Binoche', 'person', 4, { t: 'actor', a: 'Binoche' }],
  ['chalamet', 'Timothee Chalamet', 'person', 4, { t: 'actor', a: 'Chalamet' }],
  ['song_kang_ho', 'Song Kang-ho', 'person', 2, { t: 'actor' }],
  ['uma_thurman', 'Uma Thurman', 'person', 4, { t: 'actor' }],
  ['travolta', 'John Travolta', 'person', 5, { t: 'actor', a: 'Travolta' }],
  ['mcdowell', 'Malcolm McDowell', 'person', 3, { t: 'actor' }],
  ['james_stewart', 'James Stewart', 'person', 4, { t: 'actor', a: 'Jimmy Stewart' }],
  ['perkins', 'Anthony Perkins', 'person', 3, { t: 'actor' }],
  ['mcconaughey', 'Matthew McConaughey', 'person', 4, { t: 'actor', a: 'McConaughey' }],
  ['russell_crowe', 'Russell Crowe', 'person', 4, { t: 'actor' }],
  ['kate_winslet', 'Kate Winslet', 'person', 4, { t: 'actor' }],
  ['mark_hamill', 'Mark Hamill', 'person', 4, { t: 'actor' }],
  ['carrie_fisher', 'Carrie Fisher', 'person', 4, { t: 'actor' }],
  ['elijah_wood', 'Elijah Wood', 'person', 4, { t: 'actor' }],
  ['ian_mckellen', 'Ian McKellen', 'person', 4, { t: 'actor' }],
  ['peter_lorre', 'Peter Lorre', 'person', 3, { t: 'actor', a: 'Lorre' }],
  ['boris_karloff', 'Boris Karloff', 'person', 3, { t: 'actor', a: 'Karloff' }],
  ['max_schreck', 'Max Schreck', 'person', 2, { t: 'actor' }],
]);

const placesF = entities('geography', [
  ['cincinnati', 'Cincinnati', 'city', 3],
  ['knoxville', 'Knoxville', 'city', 2],
  ['rimini', 'Rimini', 'city', 2],
  ['uppsala', 'Uppsala', 'city', 2],
  ['zavrazhye', 'Zavrazhye', 'city', 1],
  ['bielefeld', 'Bielefeld', 'city', 2],
  ['modesto', 'Modesto', 'city', 1],
  ['kapuskasing', 'Kapuskasing', 'city', 1],
  ['pukerua_bay', 'Pukerua Bay', 'city', 1],
  ['calzada', 'Calzada de Calatrava', 'city', 1],
  ['juvisy', 'Juvisy-sur-Orge', 'city', 1],
  ['croydon', 'Croydon', 'city', 2],
  ['kenosha', 'Kenosha', 'city', 1],
  ['sucha', 'Sucha Beskidzka', 'city', 1],
  ['daegu', 'Daegu', 'city', 2],
  ['south_shields', 'South Shields', 'city', 1],
  ['missoula', 'Missoula', 'city', 1],
  ['qingdao', 'Qingdao', 'city', 2, { a: 'Tsingtao' }],
  ['lund', 'Lund', 'city', 2],
  ['malmo', 'Malmö', 'city', 3],
  ['fontana_liri', 'Fontana Liri', 'city', 1],
  ['ruzomberok', 'Ruzomberok', 'city', 1],
]);

const filmLinks = links(`
cincinnati city_in usa
knoxville city_in usa
rimini city_in italy
uppsala city_in sweden
zavrazhye city_in russia
bielefeld city_in germany
modesto city_in usa
kapuskasing city_in canada
pukerua_bay city_in new_zealand
calzada city_in spain
juvisy city_in france
croydon city_in uk
kenosha city_in usa
sucha city_in poland
daegu city_in south_korea
south_shields city_in uk
missoula city_in usa
qingdao city_in china
lund city_in sweden
malmo city_in sweden
fontana_liri city_in italy
ruzomberok city_in slovakia

kubrick born_city new_york
hitchcock born_city london
spielberg born_city cincinnati
coppola born_city detroit
scorsese born_city new_york
tarantino born_city knoxville
kurosawa born_city tokyo
miyazaki born_city tokyo
fellini born_city rimini
bergman born_city uppsala
tarkovsky born_city zavrazhye
eisenstein born_city riga
fritz_lang born_city vienna
murnau born_city bielefeld
chaplin born_city london
george_lucas born_city modesto
james_cameron born_city kapuskasing
nolan born_city london
peter_jackson born_city pukerua_bay
almodovar born_city calzada
truffaut born_city paris
godard born_city paris
leone born_city rome
annaud born_city juvisy
david_lean born_city croydon
orson_welles born_city kenosha
billy_wilder born_city sucha
billy_wilder born_state austria_hungary
kieslowski born_city warsaw
bong_joon_ho born_city daegu
ridley_scott born_city south_shields
villeneuve born_country canada
david_lynch born_city missoula
james_whale born_country uk
isao_takahata born_country japan
sean_connery born_city edinburgh
mifune born_city qingdao
omar_sharif born_city alexandria
von_sydow born_city lund
mastroianni born_city fontana_liri
anita_ekberg born_city malmo
de_niro born_city new_york
al_pacino born_city new_york
marilyn born_city los_angeles
dicaprio born_city los_angeles
peter_lorre born_city ruzomberok
peter_lorre born_state austria_hungary
boris_karloff born_city london
russell_crowe born_city wellington
kate_winslet born_country uk
binoche born_city paris
chalamet born_city new_york

space_odyssey director kubrick
clockwork_orange director kubrick
the_shining director kubrick
lolita_film director kubrick
dr_strangelove director kubrick
psycho director hitchcock
vertigo director hitchcock
the_birds director hitchcock
jaws director spielberg
jurassic_park director spielberg
schindlers_list director spielberg
et director spielberg
the_godfather director coppola
apocalypse_now director coppola
taxi_driver director scorsese
pulp_fiction director tarantino
seven_samurai director kurosawa
rashomon director kurosawa
throne_of_blood director kurosawa
ran director kurosawa
spirited_away director miyazaki
totoro director miyazaki
la_dolce_vita director fellini
seventh_seal director bergman
solaris_film director tarkovsky
stalker director tarkovsky
potemkin director eisenstein
metropolis_film director fritz_lang
m_film director fritz_lang
nosferatu director murnau
great_dictator director chaplin
modern_times director chaplin
star_wars director george_lucas
titanic director james_cameron
avatar director james_cameron
inception director nolan
interstellar director nolan
fellowship director peter_jackson
all_about_my_mother director almodovar
four_hundred_blows director truffaut
breathless director godard
good_bad_ugly director leone
name_of_rose_film director annaud
lawrence director david_lean
zhivago_film director david_lean
citizen_kane director orson_welles
some_like_it_hot director billy_wilder
sunset_boulevard director billy_wilder
three_colours_blue director kieslowski
parasite director bong_joon_ho
blade_runner director ridley_scott
alien director ridley_scott
gladiator director ridley_scott
dune_film director villeneuve
dune_1984 director david_lynch
frankenstein_film director james_whale
little_mermaid_film director ron_clements john_musker

clockwork_orange adapted_from clockwork_orange_novel
the_shining adapted_from the_shining_novel
lolita_film adapted_from lolita
jurassic_park adapted_from jurassic_park_novel
schindlers_list adapted_from schindlers_ark
the_godfather adapted_from godfather_novel
apocalypse_now adapted_from heart_of_darkness
throne_of_blood adapted_from macbeth
ran adapted_from king_lear
solaris_film adapted_from solaris_novel
nosferatu adapted_from dracula
fellowship adapted_from lotr
name_of_rose_film adapted_from name_of_rose
zhivago_film adapted_from doctor_zhivago
blade_runner adapted_from androids_dream
dune_film adapted_from dune_novel
dune_1984 adapted_from dune_novel
frankenstein_film adapted_from frankenstein
little_mermaid_film adapted_from little_mermaid

space_odyssey features_music zarathustra_strauss blue_danube
apocalypse_now features_music valkyrie
clockwork_orange features_music ninth_symphony
good_bad_ugly features_music dollar_trilogy_score

taxi_driver starring de_niro
the_godfather starring brando al_pacino
apocalypse_now starring brando
the_shining starring nicholson
some_like_it_hot starring marilyn
name_of_rose_film starring sean_connery
seven_samurai starring mifune
rashomon starring mifune
throne_of_blood starring mifune
titanic starring dicaprio kate_winslet
inception starring dicaprio
star_wars starring harrison_ford mark_hamill carrie_fisher
indiana_crystal_skull starring harrison_ford
indiana_dial_of_destiny starring harrison_ford
blade_runner starring harrison_ford
alien starring sigourney
avatar starring sigourney
lawrence starring peter_otoole omar_sharif
zhivago_film starring omar_sharif
seventh_seal starring von_sydow
la_dolce_vita starring mastroianni anita_ekberg
good_bad_ugly starring eastwood
three_colours_blue starring binoche
dune_film starring chalamet
parasite starring song_kang_ho
pulp_fiction starring uma_thurman travolta
clockwork_orange starring mcdowell
vertigo starring james_stewart
psycho starring perkins
interstellar starring mcconaughey
gladiator starring russell_crowe
fellowship starring elijah_wood ian_mckellen
m_film starring peter_lorre
frankenstein_film starring boris_karloff
nosferatu starring max_schreck
great_dictator starring chaplin
modern_times starring chaplin
citizen_kane starring orson_welles

studio_ghibli founded_by miyazaki isao_takahata
studio_ghibli hq_city tokyo
lucasfilm founded_by george_lucas
lucasfilm owned_by disney
lucasfilm hq_city san_francisco
`);

const filmFacts = facts([
  ['space_odyssey', 'features_music', 'zarathustra_strauss', {
    note: "Kubrick opened 2001: A Space Odyssey with Strauss's Also sprach Zarathustra.",
  }],
  ['apocalypse_now', 'adapted_from', 'heart_of_darkness', {
    note: "Apocalypse Now transposes Joseph Conrad's Heart of Darkness to the Vietnam War.",
  }],
  ['throne_of_blood', 'adapted_from', 'macbeth', { note: "Kurosawa's Throne of Blood (1957) relocates Macbeth to feudal Japan." }],
  ['ran', 'adapted_from', 'king_lear', { note: "Kurosawa's Ran (1985) is based on King Lear." }],
  ['nosferatu', 'adapted_from', 'dracula', { note: "Nosferatu (1922) was an unauthorised adaptation of Bram Stoker's Dracula." }],
]);

export default module(directors, films, actors, placesF, filmLinks, filmFacts);
