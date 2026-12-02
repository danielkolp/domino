import { entities, links, module } from '../dsl';

const writers = entities('literature', [
  ['shakespeare', 'William Shakespeare', 'person', 5, { t: 'playwright poet writer', a: 'Shakespeare|The Bard' }],
  ['cervantes', 'Miguel de Cervantes', 'person', 5, { t: 'writer', a: 'Cervantes' }],
  ['dante', 'Dante Alighieri', 'person', 5, { t: 'poet writer', a: 'Dante' }],
  ['goethe', 'Johann Wolfgang von Goethe', 'person', 5, { t: 'writer poet playwright', a: 'Goethe' }],
  ['schiller', 'Friedrich Schiller', 'person', 4, { t: 'poet playwright', a: 'Schiller|Friedrich von Schiller' }],
  ['kafka', 'Franz Kafka', 'person', 5, { t: 'writer', a: 'Kafka' }],
  ['tolstoy', 'Leo Tolstoy', 'person', 5, { t: 'writer', a: 'Tolstoy|Lev Tolstoy' }],
  ['dostoevsky', 'Fyodor Dostoevsky', 'person', 5, { t: 'writer', a: 'Dostoevsky|Dostoyevsky' }],
  ['pushkin', 'Alexander Pushkin', 'person', 4, { t: 'poet writer', a: 'Pushkin' }],
  ['chekhov', 'Anton Chekhov', 'person', 4, { t: 'playwright writer', a: 'Chekhov' }],
  ['victor_hugo', 'Victor Hugo', 'person', 5, { t: 'writer poet', a: 'Hugo' }],
  ['flaubert', 'Gustave Flaubert', 'person', 4, { t: 'writer', a: 'Flaubert' }],
  ['proust', 'Marcel Proust', 'person', 4, { t: 'writer', a: 'Proust' }],
  ['jules_verne', 'Jules Verne', 'person', 5, { t: 'writer', a: 'Verne' }],
  ['dumas', 'Alexandre Dumas', 'person', 4, { t: 'writer', a: 'Dumas' }],
  ['homer', 'Homer', 'person', 5, { t: 'poet' }],
  ['sophocles', 'Sophocles', 'person', 4, { t: 'playwright' }],
  ['virgil', 'Virgil', 'person', 4, { t: 'poet', a: 'Vergil|Publius Vergilius Maro' }],
  ['ovid', 'Ovid', 'person', 4, { t: 'poet', a: 'Publius Ovidius Naso' }],
  ['dickens', 'Charles Dickens', 'person', 5, { t: 'writer', a: 'Dickens' }],
  ['austen', 'Jane Austen', 'person', 5, { t: 'writer', a: 'Austen' }],
  ['orwell', 'George Orwell', 'person', 5, { t: 'writer', a: 'Orwell|Eric Arthur Blair|Eric Blair' }],
  ['tolkien', 'J. R. R. Tolkien', 'person', 5, { t: 'writer', a: 'Tolkien|JRR Tolkien|John Ronald Reuel Tolkien' }],
  ['joyce', 'James Joyce', 'person', 4, { t: 'writer', a: 'Joyce' }],
  ['wilde', 'Oscar Wilde', 'person', 5, { t: 'writer playwright', a: 'Wilde' }],
  ['beckett', 'Samuel Beckett', 'person', 4, { t: 'playwright writer', a: 'Beckett' }],
  ['mary_shelley', 'Mary Shelley', 'person', 4, { t: 'writer', a: 'Mary Wollstonecraft Shelley' }],
  ['byron', 'Lord Byron', 'person', 4, { t: 'poet', a: 'Byron|George Gordon Byron' }],
  ['poe', 'Edgar Allan Poe', 'person', 5, { t: 'writer poet', a: 'Poe|Edgar Poe' }],
  ['twain', 'Mark Twain', 'person', 5, { t: 'writer', a: 'Twain|Samuel Clemens|Samuel Langhorne Clemens' }],
  ['hemingway', 'Ernest Hemingway', 'person', 5, { t: 'writer', a: 'Hemingway' }],
  ['steinbeck', 'John Steinbeck', 'person', 4, { t: 'writer', a: 'Steinbeck' }],
  ['garcia_marquez', 'Gabriel García Márquez', 'person', 5, { t: 'writer', a: 'Garcia Marquez|Marquez|Gabo' }],
  ['borges', 'Jorge Luis Borges', 'person', 4, { t: 'writer poet', a: 'Borges' }],
  ['neruda', 'Pablo Neruda', 'person', 4, { t: 'poet', a: 'Neruda' }],
  ['murakami', 'Haruki Murakami', 'person', 4, { t: 'writer', a: 'Murakami' }],
  ['solzhenitsyn', 'Aleksandr Solzhenitsyn', 'person', 4, { t: 'writer', a: 'Solzhenitsyn|Alexander Solzhenitsyn' }],
  ['nabokov', 'Vladimir Nabokov', 'person', 4, { t: 'writer', a: 'Nabokov' }],
  ['eco', 'Umberto Eco', 'person', 4, { t: 'writer philosopher', a: 'Eco' }],
  ['ibsen', 'Henrik Ibsen', 'person', 4, { t: 'playwright', a: 'Ibsen' }],
  ['strindberg', 'August Strindberg', 'person', 3, { t: 'playwright writer', a: 'Strindberg' }],
  ['andersen', 'Hans Christian Andersen', 'person', 5, { t: 'writer', a: 'H. C. Andersen|HC Andersen|Andersen' }],
  ['lindgren', 'Astrid Lindgren', 'person', 4, { t: 'writer', a: 'Lindgren' }],
  ['christie', 'Agatha Christie', 'person', 5, { t: 'writer', a: 'Christie' }],
  ['conan_doyle', 'Arthur Conan Doyle', 'person', 5, { t: 'writer', a: 'Conan Doyle|Sir Arthur Conan Doyle' }],
  ['stevenson', 'Robert Louis Stevenson', 'person', 4, { t: 'writer', a: 'R. L. Stevenson|RL Stevenson' }],
  ['rowling', 'J. K. Rowling', 'person', 5, { t: 'writer', a: 'JK Rowling|Rowling|Joanne Rowling' }],
  ['rilke', 'Rainer Maria Rilke', 'person', 3, { t: 'poet', a: 'Rilke' }],
  ['brecht', 'Bertolt Brecht', 'person', 4, { t: 'playwright poet', a: 'Brecht' }],
  ['thomas_mann', 'Thomas Mann', 'person', 4, { t: 'writer' }],
  ['hesse', 'Hermann Hesse', 'person', 4, { t: 'writer poet', a: 'Hesse' }],
  ['boccaccio', 'Giovanni Boccaccio', 'person', 3, { t: 'writer poet', a: 'Boccaccio' }],
  ['chaucer', 'Geoffrey Chaucer', 'person', 4, { t: 'poet', a: 'Chaucer' }],
  ['milton', 'John Milton', 'person', 4, { t: 'poet', a: 'Milton' }],
  ['lewis_carroll', 'Lewis Carroll', 'person', 5, { t: 'writer mathematician', a: 'Charles Lutwidge Dodgson|Carroll' }],
  ['bram_stoker', 'Bram Stoker', 'person', 4, { t: 'writer', a: 'Stoker' }],
  ['stephen_king', 'Stephen King', 'person', 5, { t: 'writer' }],
  ['anthony_burgess', 'Anthony Burgess', 'person', 3, { t: 'writer composer', a: 'Burgess' }],
  ['mario_puzo', 'Mario Puzo', 'person', 3, { t: 'writer', a: 'Puzo' }],
  ['crichton', 'Michael Crichton', 'person', 3, { t: 'writer', a: 'Crichton' }],
  ['conrad', 'Joseph Conrad', 'person', 4, { t: 'writer', a: 'Conrad|Jozef Teodor Konrad Korzeniowski' }],
  ['lem', 'Stanislaw Lem', 'person', 3, { t: 'writer', a: 'Lem' }],
  ['pasternak', 'Boris Pasternak', 'person', 3, { t: 'writer poet', a: 'Pasternak' }],
  ['philip_k_dick', 'Philip K. Dick', 'person', 4, { t: 'writer', a: 'Philip Dick|PKD' }],
  ['frank_herbert', 'Frank Herbert', 'person', 3, { t: 'writer', a: 'Herbert' }],
  ['keneally', 'Thomas Keneally', 'person', 2, { t: 'writer', a: 'Keneally' }],
  ['huxley', 'Aldous Huxley', 'person', 4, { t: 'writer', a: 'Huxley' }],
  ['merimee', 'Prosper Merimee', 'person', 2, { t: 'writer', a: 'Merimee' }],
  ['arthur_c_clarke', 'Arthur C. Clarke', 'person', 4, { t: 'writer', a: 'Arthur Clarke|Clarke' }],
  ['kundera', 'Milan Kundera', 'person', 3, { t: 'writer', a: 'Kundera' }],
]);

const works = entities('literature', [
  ['hamlet', 'Hamlet', 'play', 5],
  ['macbeth', 'Macbeth', 'play', 5],
  ['romeo_and_juliet', 'Romeo and Juliet', 'play', 5, { a: 'Romeo & Juliet' }],
  ['othello', 'Othello', 'play', 4],
  ['king_lear', 'King Lear', 'play', 4],
  ['midsummer', "A Midsummer Night's Dream", 'play', 4, { a: 'Midsummer Nights Dream' }],
  ['the_tempest', 'The Tempest', 'play', 4],
  ['julius_caesar_play', 'Julius Caesar', 'play', 3],
  ['don_quixote', 'Don Quixote', 'novel', 5, { a: 'Don Quijote' }],
  ['divine_comedy', 'Divine Comedy', 'poem', 5, { the: true, a: 'The Divine Comedy|Inferno|Divina Commedia' }],
  ['faust', 'Faust', 'play', 4],
  ['the_trial', 'The Trial', 'novel', 4, { a: 'Der Process|Der Prozess' }],
  ['metamorphosis', 'The Metamorphosis', 'novel', 5, { a: 'Metamorphosis|Die Verwandlung' }],
  ['war_and_peace', 'War and Peace', 'novel', 5],
  ['anna_karenina', 'Anna Karenina', 'novel', 5],
  ['crime_and_punishment', 'Crime and Punishment', 'novel', 5],
  ['brothers_karamazov', 'The Brothers Karamazov', 'novel', 4, { a: 'Brothers Karamazov' }],
  ['eugene_onegin', 'Eugene Onegin', 'poem', 3, { a: 'Yevgeny Onegin' }],
  ['the_seagull', 'The Seagull', 'play', 3],
  ['les_miserables', 'Les Miserables', 'novel', 5, { a: 'Les Mis' }],
  ['hunchback', 'The Hunchback of Notre-Dame', 'novel', 4, { a: 'Notre-Dame de Paris|Hunchback of Notre Dame' }],
  ['madame_bovary', 'Madame Bovary', 'novel', 4],
  ['lost_time', 'In Search of Lost Time', 'novel', 3, { a: 'Remembrance of Things Past|A la recherche du temps perdu' }],
  ['twenty_thousand', 'Twenty Thousand Leagues Under the Seas', 'novel', 4, { a: '20000 Leagues Under the Sea|Twenty Thousand Leagues Under the Sea' }],
  ['eighty_days', 'Around the World in Eighty Days', 'novel', 4, { a: 'Around the World in 80 Days' }],
  ['three_musketeers', 'The Three Musketeers', 'novel', 5, { a: 'Three Musketeers' }],
  ['monte_cristo', 'The Count of Monte Cristo', 'novel', 5, { a: 'Count of Monte Cristo' }],
  ['iliad', 'Iliad', 'poem', 5, { the: true, a: 'The Iliad' }],
  ['odyssey', 'Odyssey', 'poem', 5, { the: true, a: 'The Odyssey' }],
  ['oedipus_rex', 'Oedipus Rex', 'play', 4, { a: 'Oedipus the King|Oedipus Tyrannus' }],
  ['aeneid', 'Aeneid', 'poem', 4, { the: true, a: 'The Aeneid' }],
  ['metamorphoses', 'Metamorphoses', 'poem', 3],
  ['oliver_twist', 'Oliver Twist', 'novel', 5],
  ['christmas_carol', 'A Christmas Carol', 'novel', 5],
  ['pride_prejudice', 'Pride and Prejudice', 'novel', 5],
  ['nineteen_eighty_four', 'Nineteen Eighty-Four', 'novel', 5, { a: '1984|Nineteen Eighty Four' }],
  ['animal_farm', 'Animal Farm', 'novel', 5],
  ['the_hobbit', 'The Hobbit', 'novel', 5, { a: 'Hobbit' }],
  ['lotr', 'The Lord of the Rings', 'novel', 5, { a: 'Lord of the Rings|LOTR' }],
  ['ulysses', 'Ulysses', 'novel', 4],
  ['dorian_gray', 'The Picture of Dorian Gray', 'novel', 4, { a: 'Dorian Gray|Picture of Dorian Gray' }],
  ['godot', 'Waiting for Godot', 'play', 4],
  ['frankenstein', 'Frankenstein', 'novel', 5, { a: 'Frankenstein; or, The Modern Prometheus|The Modern Prometheus' }],
  ['dracula', 'Dracula', 'novel', 5],
  ['the_raven', 'The Raven', 'poem', 4],
  ['tom_sawyer', 'The Adventures of Tom Sawyer', 'novel', 4, { a: 'Tom Sawyer' }],
  ['old_man_sea', 'The Old Man and the Sea', 'novel', 4, { a: 'Old Man and the Sea' }],
  ['grapes_of_wrath', 'The Grapes of Wrath', 'novel', 4],
  ['solitude', 'One Hundred Years of Solitude', 'novel', 5, { a: '100 Years of Solitude|Cien anos de soledad' }],
  ['gulag', 'The Gulag Archipelago', 'book', 3, { a: 'Gulag Archipelago' }],
  ['lolita', 'Lolita', 'novel', 4],
  ['name_of_rose', 'The Name of the Rose', 'novel', 4, { a: 'Name of the Rose|Il nome della rosa' }],
  ['dolls_house', "A Doll's House", 'play', 4, { a: 'Dolls House' }],
  ['peer_gynt', 'Peer Gynt', 'play', 3],
  ['little_mermaid', 'The Little Mermaid', 'book', 4, { a: 'Little Mermaid' }],
  ['pippi', 'Pippi Longstocking', 'novel', 4, { a: 'Pippi' }],
  ['orient_express', 'Murder on the Orient Express', 'novel', 4],
  ['treasure_island', 'Treasure Island', 'novel', 5],
  ['jekyll_hyde', 'Strange Case of Dr Jekyll and Mr Hyde', 'novel', 4, { a: 'Dr Jekyll and Mr Hyde|Jekyll and Hyde' }],
  ['harry_potter', "Harry Potter and the Philosopher's Stone", 'novel', 5, { a: "Harry Potter and the Sorcerer's Stone|Harry Potter|Philosopher's Stone" }],
  ['magic_mountain', 'The Magic Mountain', 'novel', 3, { a: 'Der Zauberberg' }],
  ['steppenwolf_novel', 'Steppenwolf', 'novel', 4],
  ['siddhartha', 'Siddhartha', 'novel', 4],
  ['threepenny', 'The Threepenny Opera', 'play', 3, { a: 'Threepenny Opera|Die Dreigroschenoper' }],
  ['alice', "Alice's Adventures in Wonderland", 'novel', 5, { a: 'Alice in Wonderland' }],
  ['paradise_lost', 'Paradise Lost', 'poem', 4],
  ['canterbury_tales', 'The Canterbury Tales', 'poem', 4, { a: 'Canterbury Tales' }],
  ['decameron', 'The Decameron', 'book', 3, { a: 'Decameron' }],
  ['the_shining_novel', 'The Shining', 'novel', 4],
  ['clockwork_orange_novel', 'A Clockwork Orange', 'novel', 4],
  ['godfather_novel', 'The Godfather', 'novel', 4],
  ['jurassic_park_novel', 'Jurassic Park', 'novel', 4],
  ['heart_of_darkness', 'Heart of Darkness', 'novel', 4],
  ['solaris_novel', 'Solaris', 'novel', 3],
  ['doctor_zhivago', 'Doctor Zhivago', 'novel', 4, { a: 'Dr Zhivago' }],
  ['androids_dream', 'Do Androids Dream of Electric Sheep?', 'novel', 3, { a: 'Do Androids Dream of Electric Sheep' }],
  ['dune_novel', 'Dune', 'novel', 5],
  ['schindlers_ark', "Schindler's Ark", 'novel', 2, { a: "Schindler's List" }],
  ['brave_new_world', 'Brave New World', 'novel', 5],
  ['doors_perception', 'The Doors of Perception', 'book', 3, { a: 'Doors of Perception' }],
  ['carmen_novella', 'Carmen', 'novel', 3],
  ['ode_to_joy', 'Ode to Joy', 'poem', 4, { a: 'An die Freude' }],
  ['william_tell', 'William Tell', 'play', 3, { a: 'Wilhelm Tell' }],
  ['unbearable', 'The Unbearable Lightness of Being', 'novel', 3, { a: 'Unbearable Lightness of Being' }],
  ['odyssey_2001_novel', '2001: A Space Odyssey', 'novel', 3, { a: '2001 novel' }],
  ['study_scarlet', 'A Study in Scarlet', 'novel', 3],
]);

const placesL = entities('geography', [
  ['alcala', 'Alcala de Henares', 'city', 2],
  ['marbach', 'Marbach am Neckar', 'city', 1, { a: 'Marbach' }],
  ['yasnaya', 'Yasnaya Polyana', 'city', 1],
  ['taganrog', 'Taganrog', 'city', 1],
  ['besancon', 'Besancon', 'city', 2],
  ['villers', 'Villers-Cotterets', 'city', 1],
  ['sulmona', 'Sulmona', 'city', 1],
  ['portsmouth', 'Portsmouth', 'city', 3],
  ['steventon', 'Steventon', 'city', 1],
  ['motihari', 'Motihari', 'city', 1],
  ['florida_mo', 'Florida, Missouri', 'city', 1],
  ['oak_park', 'Oak Park', 'city', 1],
  ['salinas', 'Salinas', 'city', 1],
  ['aracataca', 'Aracataca', 'city', 2],
  ['parral', 'Parral', 'city', 1],
  ['kislovodsk', 'Kislovodsk', 'city', 1],
  ['alessandria', 'Alessandria', 'city', 1],
  ['skien', 'Skien', 'city', 1],
  ['odense', 'Odense', 'city', 2],
  ['vimmerby', 'Vimmerby', 'city', 1],
  ['torquay', 'Torquay', 'city', 1],
  ['yate', 'Yate', 'city', 1],
  ['augsburg', 'Augsburg', 'city', 2],
  ['lubeck', 'Lubeck', 'city', 2, { a: 'Luebeck' }],
  ['calw', 'Calw', 'city', 1],
  ['certaldo', 'Certaldo', 'city', 1],
  ['daresbury', 'Daresbury', 'city', 1],
  ['portland_me', 'Portland', 'city', 2],
  ['berdychiv', 'Berdychiv', 'city', 1, { a: 'Berdichev' }],
  ['lviv', 'Lviv', 'city', 3, { a: 'Lwow|Lemberg|Lvov' }],
  ['tacoma', 'Tacoma', 'city', 2],
  ['minehead', 'Minehead', 'city', 1],
]);

const litLinks = links(`
alcala city_in spain
marbach city_in germany
yasnaya city_in russia
taganrog city_in russia
besancon city_in france
villers city_in france
sulmona city_in italy
portsmouth city_in uk
steventon city_in uk
motihari city_in india
florida_mo city_in usa
oak_park city_in usa
salinas city_in usa
aracataca city_in colombia
parral city_in chile
kislovodsk city_in russia
alessandria city_in italy
skien city_in norway
odense city_in denmark
vimmerby city_in sweden
torquay city_in uk
yate city_in uk
augsburg city_in germany
lubeck city_in germany
calw city_in germany
certaldo city_in italy
daresbury city_in uk
portland_me city_in usa
berdychiv city_in ukraine
lviv city_in ukraine
tacoma city_in usa
minehead city_in uk

shakespeare born_city stratford
cervantes born_city alcala
dante born_city florence
goethe born_city frankfurt
schiller born_city marbach
kafka born_city prague
kafka born_state austria_hungary
tolstoy born_city yasnaya
dostoevsky born_city moscow
pushkin born_city moscow
chekhov born_city taganrog
victor_hugo born_city besancon
flaubert born_city rouen
proust born_city paris
jules_verne born_city nantes
dumas born_city villers
sophocles born_city athens
virgil born_city mantua
ovid born_city sulmona
dickens born_city portsmouth
austen born_city steventon
orwell born_city motihari
tolkien born_city bloemfontein
joyce born_city dublin
wilde born_city dublin
beckett born_city dublin
mary_shelley born_city london
byron born_city london
poe born_city boston
twain born_city florida_mo
hemingway born_city oak_park
steinbeck born_city salinas
garcia_marquez born_city aracataca
borges born_city buenos_aires
neruda born_city parral
murakami born_city kyoto
solzhenitsyn born_city kislovodsk
nabokov born_city saint_petersburg
eco born_city alessandria
ibsen born_city skien
strindberg born_city stockholm
andersen born_city odense
lindgren born_city vimmerby
christie born_city torquay
conan_doyle born_city edinburgh
stevenson born_city edinburgh
rowling born_city yate
rilke born_city prague
rilke born_state austria_hungary
brecht born_city augsburg
thomas_mann born_city lubeck
hesse born_city calw
boccaccio born_city certaldo
chaucer born_city london
milton born_city london
lewis_carroll born_city daresbury
bram_stoker born_city dublin
stephen_king born_city portland_me
anthony_burgess born_city manchester
mario_puzo born_city new_york
crichton born_city chicago
conrad born_city berdychiv
conrad born_state russian_empire
lem born_city lviv
pasternak born_city moscow
philip_k_dick born_city chicago
frank_herbert born_city tacoma
keneally born_city sydney
huxley born_country uk
merimee born_city paris
arthur_c_clarke born_city minehead
kundera born_city brno
ada_lovelace child_of byron
hamlet author shakespeare
macbeth author shakespeare
romeo_and_juliet author shakespeare
othello author shakespeare
king_lear author shakespeare
midsummer author shakespeare
the_tempest author shakespeare
julius_caesar_play author shakespeare
don_quixote author cervantes
divine_comedy author dante
faust author goethe
the_trial author kafka
metamorphosis author kafka
war_and_peace author tolstoy
anna_karenina author tolstoy
crime_and_punishment author dostoevsky
brothers_karamazov author dostoevsky
eugene_onegin author pushkin
the_seagull author chekhov
les_miserables author victor_hugo
hunchback author victor_hugo
madame_bovary author flaubert
lost_time author proust
twenty_thousand author jules_verne
eighty_days author jules_verne
three_musketeers author dumas
monte_cristo author dumas
iliad author homer
odyssey author homer
oedipus_rex author sophocles
aeneid author virgil
metamorphoses author ovid
oliver_twist author dickens
christmas_carol author dickens
pride_prejudice author austen
nineteen_eighty_four author orwell
animal_farm author orwell
the_hobbit author tolkien
lotr author tolkien
ulysses author joyce
dorian_gray author wilde
godot author beckett
frankenstein author mary_shelley
dracula author bram_stoker
the_raven author poe
tom_sawyer author twain
old_man_sea author hemingway
grapes_of_wrath author steinbeck
solitude author garcia_marquez
gulag author solzhenitsyn
lolita author nabokov
name_of_rose author eco
dolls_house author ibsen
peer_gynt author ibsen
little_mermaid author andersen
pippi author lindgren
orient_express author christie
study_scarlet author conan_doyle
treasure_island author stevenson
jekyll_hyde author stevenson
harry_potter author rowling
magic_mountain author thomas_mann
steppenwolf_novel author hesse
siddhartha author hesse
threepenny author brecht
alice author lewis_carroll
paradise_lost author milton
canterbury_tales author chaucer
decameron author boccaccio
the_shining_novel author stephen_king
clockwork_orange_novel author anthony_burgess
godfather_novel author mario_puzo
jurassic_park_novel author crichton
heart_of_darkness author conrad
solaris_novel author lem
doctor_zhivago author pasternak
androids_dream author philip_k_dick
dune_novel author frank_herbert
schindlers_ark author keneally
brave_new_world author huxley
doors_perception author huxley
carmen_novella author merimee
ode_to_joy author schiller
william_tell author schiller
unbearable author kundera
odyssey_2001_novel author arthur_c_clarke

ulysses based_on odyssey
oedipus_rex based_on oedipus
julius_caesar_play based_on julius_caesar

hemingway won nobel_literature
steinbeck won nobel_literature
garcia_marquez won nobel_literature
neruda won nobel_literature
solzhenitsyn won nobel_literature
beckett won nobel_literature
thomas_mann won nobel_literature
hesse won nobel_literature
pasternak won nobel_literature
`);

export default module(writers, works, placesL, litLinks);
