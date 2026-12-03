import { entities, facts, links, module } from '../dsl';

const hubs = entities('science', [
  ['periodic_table', 'Periodic table', 'hub', 5, { the: true, noun: 'chemical element', complete: true, a: 'Periodic table of elements' }],
  ['solar_system', 'Solar System', 'hub', 5, { the: true, noun: 'planet in the Solar System', complete: true, d: 'space' }],
  ['nobel_physics', 'Nobel Prize in Physics', 'hub', 4, { the: true, a: 'Physics Nobel' }],
  ['nobel_chemistry', 'Nobel Prize in Chemistry', 'hub', 4, { the: true, a: 'Chemistry Nobel' }],
  ['nobel_literature', 'Nobel Prize in Literature', 'hub', 4, { the: true, a: 'Literature Nobel', d: 'literature' }],
  ['nobel_medicine', 'Nobel Prize in Physiology or Medicine', 'hub', 3, { the: true, a: 'Nobel Prize in Medicine|Medicine Nobel' }],
]);

const planets = entities('space', [
  ['mercury_planet', 'Mercury', 'planet', 5],
  ['venus_planet', 'Venus', 'planet', 5],
  ['earth', 'Earth', 'planet', 5, { a: 'the Earth|Terra|World' }],
  ['mars_planet', 'Mars', 'planet', 5],
  ['jupiter_planet', 'Jupiter', 'planet', 5],
  ['saturn_planet', 'Saturn', 'planet', 5],
  ['uranus_planet', 'Uranus', 'planet', 5],
  ['neptune_planet', 'Neptune', 'planet', 5],
]);

const scientists = entities('science', [
  ['einstein', 'Albert Einstein', 'person', 5, { t: 'physicist', a: 'Einstein' }],
  ['newton', 'Isaac Newton', 'person', 5, { t: 'physicist mathematician', a: 'Newton|Sir Isaac Newton' }],
  ['galileo', 'Galileo Galilei', 'person', 5, { t: 'astronomer physicist', a: 'Galileo', d: 'space' }],
  ['marie_curie', 'Marie Curie', 'person', 5, { t: 'physicist chemist', a: 'Maria Sklodowska|Marie Sklodowska-Curie|Madame Curie|Maria Sklodowska-Curie' }],
  ['pierre_curie', 'Pierre Curie', 'person', 3, { t: 'physicist' }],
  ['darwin', 'Charles Darwin', 'person', 5, { t: 'biologist', a: 'Darwin', d: 'nature' }],
  ['wallace', 'Alfred Russel Wallace', 'person', 3, { t: 'biologist', a: 'Wallace|Alfred Russell Wallace', d: 'nature' }],
  ['mendeleev', 'Dmitri Mendeleev', 'person', 4, { t: 'chemist', a: 'Mendeleev|Dmitry Mendeleyev|Mendeleyev' }],
  ['tesla', 'Nikola Tesla', 'person', 5, { t: 'inventor engineer', a: 'Tesla', d: 'technology' }],
  ['edison', 'Thomas Edison', 'person', 5, { t: 'inventor', a: 'Edison|Thomas Alva Edison', d: 'technology' }],
  ['bell', 'Alexander Graham Bell', 'person', 4, { t: 'inventor', a: 'Graham Bell', d: 'technology' }],
  ['marconi', 'Guglielmo Marconi', 'person', 4, { t: 'inventor engineer', a: 'Marconi', d: 'technology' }],
  ['gutenberg', 'Johannes Gutenberg', 'person', 4, { t: 'inventor', a: 'Gutenberg', d: 'technology' }],
  ['copernicus', 'Nicolaus Copernicus', 'person', 5, { t: 'astronomer', a: 'Copernicus|Mikolaj Kopernik', d: 'space' }],
  ['kepler', 'Johannes Kepler', 'person', 4, { t: 'astronomer mathematician', a: 'Kepler', d: 'space' }],
  ['heisenberg', 'Werner Heisenberg', 'person', 4, { t: 'physicist', a: 'Heisenberg' }],
  ['schrodinger', 'Erwin Schrodinger', 'person', 4, { t: 'physicist', a: 'Schroedinger|Schrodinger' }],
  ['bohr', 'Niels Bohr', 'person', 4, { t: 'physicist', a: 'Bohr' }],
  ['planck', 'Max Planck', 'person', 4, { t: 'physicist', a: 'Planck' }],
  ['faraday', 'Michael Faraday', 'person', 4, { t: 'physicist chemist', a: 'Faraday' }],
  ['maxwell', 'James Clerk Maxwell', 'person', 4, { t: 'physicist', a: 'Maxwell|Clerk Maxwell' }],
  ['hubble', 'Edwin Hubble', 'person', 4, { t: 'astronomer', a: 'Hubble', d: 'space' }],
  ['hawking', 'Stephen Hawking', 'person', 5, { t: 'physicist', a: 'Hawking' }],
  ['coanda', 'Henri Coandă', 'person', 2, { t: 'inventor engineer', a: 'Coanda|Henri Marie Coanda', d: 'technology' }],
  ['alfred_nobel', 'Alfred Nobel', 'person', 4, { t: 'chemist inventor', a: 'Nobel' }],
  ['pasteur', 'Louis Pasteur', 'person', 4, { t: 'chemist biologist', a: 'Pasteur' }],
  ['mendel', 'Gregor Mendel', 'person', 4, { t: 'biologist', a: 'Mendel|Johann Gregor Mendel', d: 'nature' }],
  ['freud', 'Sigmund Freud', 'person', 5, { t: 'psychologist', a: 'Freud', d: 'philosophy' }],
  ['fleming', 'Alexander Fleming', 'person', 4, { t: 'biologist', a: 'Fleming|Sir Alexander Fleming' }],
  ['lavoisier', 'Antoine Lavoisier', 'person', 3, { t: 'chemist', a: 'Lavoisier' }],
  ['rutherford', 'Ernest Rutherford', 'person', 4, { t: 'physicist', a: 'Rutherford' }],
  ['becquerel', 'Henri Becquerel', 'person', 3, { t: 'physicist', a: 'Becquerel', wikidataId: 'Q41269' }],
  ['roentgen', 'Wilhelm Rontgen', 'person', 3, { t: 'physicist', a: 'Roentgen|Rontgen|Wilhelm Conrad Rontgen|Wilhelm Roentgen' }],
  ['watson', 'James Watson', 'person', 3, { t: 'biologist' }],
  ['crick', 'Francis Crick', 'person', 3, { t: 'biologist', a: 'Crick' }],
  ['rosalind_franklin', 'Rosalind Franklin', 'person', 3, { t: 'chemist' }],
  ['herschel', 'William Herschel', 'person', 3, { t: 'astronomer', a: 'Herschel|Friedrich Wilhelm Herschel', d: 'space' }],
  ['le_verrier', 'Urbain Le Verrier', 'person', 2, { t: 'astronomer mathematician', a: 'Le Verrier|Leverrier', d: 'space' }],
  ['galle', 'Johann Gottfried Galle', 'person', 1, { t: 'astronomer', a: 'Galle|Johann Galle', d: 'space' }],
  ['adams_jc', 'John Couch Adams', 'person', 1, { t: 'astronomer mathematician', a: 'Couch Adams', d: 'space' }],
  ['huygens', 'Christiaan Huygens', 'person', 3, { t: 'physicist astronomer mathematician', a: 'Huygens|Christian Huygens' }],
  ['jenner', 'Edward Jenner', 'person', 3, { t: 'biologist', a: 'Jenner' }],
  ['volta', 'Alessandro Volta', 'person', 3, { t: 'physicist chemist', a: 'Volta' }],
  ['lemaitre', 'Georges Lemaitre', 'person', 2, { t: 'physicist astronomer', a: 'Lemaitre' }],
  ['archimedes', 'Archimedes', 'person', 5, { t: 'mathematician physicist inventor', d: 'math' }],
  ['ptolemy', 'Ptolemy', 'person', 3, { t: 'astronomer mathematician', a: 'Claudius Ptolemy', d: 'space' }],
  ['tycho', 'Tycho Brahe', 'person', 3, { t: 'astronomer', a: 'Brahe|Tycho', d: 'space' }],
  ['bernoulli_d', 'Daniel Bernoulli', 'person', 2, { t: 'mathematician physicist', a: 'Bernoulli' }],
]);

const concepts = entities('science', [
  ['relativity', 'Theory of relativity', 'concept', 5, { the: true, a: 'Relativity|General relativity|Special relativity|General theory of relativity' }],
  ['laws_of_motion', "Newton's laws of motion", 'law', 5, { a: 'Laws of motion|Newtons laws' }],
  ['gravitation', 'Law of universal gravitation', 'law', 4, { the: true, a: "Newton's law of universal gravitation|Universal gravitation|Gravity" }],
  ['kepler_laws', "Kepler's laws of planetary motion", 'law', 3, { a: "Kepler's laws|Laws of planetary motion", d: 'space' }],
  ['heliocentrism', 'Heliocentrism', 'concept', 4, { a: 'Heliocentric model|Copernican system|Heliocentric theory', d: 'space' }],
  ['natural_selection', 'Natural selection', 'concept', 5, { a: 'Evolution by natural selection|Theory of evolution|Evolution', d: 'nature' }],
  ['uncertainty_principle', 'Uncertainty principle', 'concept', 4, { the: true, a: "Heisenberg's uncertainty principle|Heisenberg uncertainty principle" }],
  ['schrodinger_cat', "Schrodinger's cat", 'concept', 4, { a: 'Schroedingers cat' }],
  ['maxwell_equations', "Maxwell's equations", 'law', 3, { a: 'Maxwell equations' }],
  ['em_induction', 'Electromagnetic induction', 'concept', 3, { a: "Faraday's law|Induction" }],
  ['penicillin', 'Penicillin', 'concept', 5],
  ['radioactivity', 'Radioactivity', 'concept', 4, { a: 'Radioactive decay' }],
  ['x_rays', 'X-rays', 'concept', 5, { a: 'X-ray|X rays|Rontgen rays' }],
  ['dna_structure', 'Double helix structure of DNA', 'concept', 4, { the: true, a: 'DNA|Double helix|DNA double helix|Structure of DNA' }],
  ['archimedes_principle', "Archimedes' principle", 'law', 4, { a: 'Archimedes principle|Buoyancy' }],
  ['hubble_law', "Hubble's law", 'law', 3, { a: 'Hubble-Lemaitre law|Hubbles law', d: 'space' }],
  ['big_bang', 'Big Bang theory', 'concept', 5, { the: true, a: 'Big Bang', d: 'space' }],
  ['psychoanalysis', 'Psychoanalysis', 'concept', 4, { d: 'philosophy' }],
  ['oedipus_complex', 'Oedipus complex', 'concept', 3, { the: true, d: 'philosophy' }],
  ['coanda_effect', 'Coandă effect', 'concept', 2, { the: true, a: 'Coanda effect' }],
  ['mendelian_inheritance', 'Mendelian inheritance', 'law', 3, { a: "Mendel's laws|Laws of inheritance|Mendelian genetics", d: 'nature' }],
  ['bohr_model', 'Bohr model', 'concept', 3, { the: true, a: 'Bohr atom' }],
  ['hawking_radiation', 'Hawking radiation', 'concept', 3, { d: 'space' }],
  ['planck_constant', 'Planck constant', 'concept', 3, { the: true, a: "Planck's constant" }],
  ['rutherford_model', 'Rutherford model', 'concept', 2, { the: true, a: 'Atomic nucleus|Nucleus|Rutherford atom' }],
  ['bernoulli_principle', "Bernoulli's principle", 'law', 3, { a: 'Bernoulli principle' }],
  ['pasteurization', 'Pasteurization', 'invention', 4, { a: 'Pasteurisation' }],
  ['smallpox_vaccine', 'Smallpox vaccine', 'invention', 3, { the: true, a: 'Vaccination|Vaccine' }],
]);

const inventions = entities('technology', [
  ['telephone', 'Telephone', 'invention', 5, { the: true, a: 'Phone' }],
  ['phonograph', 'Phonograph', 'invention', 4, { the: true, a: 'Gramophone' }],
  ['radio', 'Radio', 'invention', 5, { a: 'Wireless telegraphy|Radiotelegraphy' }],
  ['printing_press', 'Printing press', 'invention', 5, { the: true, a: 'Movable type printing press|Movable type' }],
  ['airplane', 'Airplane', 'invention', 5, { the: true, a: 'Aeroplane|Wright Flyer|Powered aircraft' }],
  ['dynamite', 'Dynamite', 'invention', 4],
  ['reflecting_telescope', 'Reflecting telescope', 'invention', 3, { the: true, a: 'Newtonian telescope' }],
  ['tesla_coil', 'Tesla coil', 'invention', 4, { the: true }],
  ['coanda_1910', 'Coandă-1910', 'invention', 1, { the: true, a: 'Coanda 1910' }],
  ['voltaic_pile', 'Voltaic pile', 'invention', 3, { the: true, a: 'Battery|Electric battery' }],
  ['pendulum_clock', 'Pendulum clock', 'invention', 3, { the: true }],
  ['ballpoint_pen', 'Ballpoint pen', 'invention', 4, { the: true, a: 'Biro|Ballpoint' }],
  ['rubiks_cube', "Rubik's Cube", 'invention', 5, { the: true, a: 'Rubiks cube|Magic Cube' }],
  ['zeppelin', 'Zeppelin', 'invention', 4, { the: true, a: 'Rigid airship|Airship' }],
  ['diesel_engine', 'Diesel engine', 'invention', 4, { the: true }],
  ['jet_engine', 'Jet engine', 'invention', 4, { the: true, a: 'Turbojet' }],
  ['television', 'Television', 'invention', 5, { a: 'TV' }],
  ['lightning_rod', 'Lightning rod', 'invention', 3, { the: true, a: 'Lightning conductor' }],
  ['analytical_engine', 'Analytical Engine', 'invention', 3, { the: true }],
  ['motorwagen', 'Benz Patent-Motorwagen', 'invention', 3, { the: true, a: 'Patent-Motorwagen|Motorwagen|Benz Motorwagen' }],
  ['beetle', 'Volkswagen Beetle', 'invention', 5, { the: true, a: 'VW Beetle|Beetle|Kafer|Type 1' }],
  ['www', 'World Wide Web', 'invention', 5, { the: true, a: 'WWW|The Web|Web' }],
]);

const people2 = entities('technology', [
  ['wright_brothers', 'Wright brothers', 'person', 5, { t: 'inventor', the: true, a: 'Orville Wright|Wilbur Wright|Wrights|Orville and Wilbur Wright' }],
  ['laszlo_biro', 'Laszlo Biro', 'person', 2, { t: 'inventor', a: 'Biro|Laszlo Jozsef Biro' }],
  ['erno_rubik', 'Ernő Rubik', 'person', 3, { t: 'inventor architect', a: 'Rubik' }],
  ['count_zeppelin', 'Ferdinand von Zeppelin', 'person', 3, { t: 'inventor', a: 'Count Zeppelin|Graf Zeppelin|Zeppelin' }],
  ['rudolf_diesel', 'Rudolf Diesel', 'person', 3, { t: 'inventor engineer', a: 'Diesel' }],
  ['frank_whittle', 'Frank Whittle', 'person', 2, { t: 'inventor engineer', a: 'Whittle' }],
  ['von_ohain', 'Hans von Ohain', 'person', 1, { t: 'engineer', a: 'Ohain' }],
  ['logie_baird', 'John Logie Baird', 'person', 3, { t: 'inventor engineer', a: 'Baird|Logie Baird' }],
  ['farnsworth', 'Philo Farnsworth', 'person', 2, { t: 'inventor', a: 'Farnsworth' }],
  ['ben_franklin', 'Benjamin Franklin', 'person', 5, { t: 'inventor', a: 'Ben Franklin|Franklin', d: 'history' }],
  ['babbage', 'Charles Babbage', 'person', 3, { t: 'mathematician inventor', a: 'Babbage' }],
  ['ada_lovelace', 'Ada Lovelace', 'person', 4, { t: 'mathematician programmer', a: 'Lovelace|Augusta Ada King|Ada King' }],
  ['karl_benz', 'Carl Benz', 'person', 4, { t: 'inventor engineer entrepreneur', a: 'Karl Benz|Benz' }],
  ['gottlieb_daimler', 'Gottlieb Daimler', 'person', 3, { t: 'engineer entrepreneur', a: 'Daimler' }],
  ['berners_lee', 'Tim Berners-Lee', 'person', 4, { t: 'programmer', a: 'Berners-Lee|Sir Tim Berners-Lee|Tim Berners Lee' }],
]);

const places = entities('geography', [
  ['mainz', 'Mainz', 'city', 3],
  ['tobolsk', 'Tobolsk', 'city', 1],
  ['dole', 'Dole', 'city', 1],
  ['darvel', 'Darvel', 'city', 1],
  ['como', 'Como', 'city', 3],
  ['kiel', 'Kiel', 'city', 2],
  ['wurzburg', 'Wurzburg', 'city', 2, { a: 'Wuerzburg' }],
  ['pribor', 'Příbor', 'city', 1, { a: 'Freiberg in Mahren' }],
  ['hyncice', 'Hynčice', 'city', 1, { a: 'Heinzendorf' }],
  ['konstanz', 'Konstanz', 'city', 2, { a: 'Constance' }],
  ['coventry', 'Coventry', 'city', 2],
  ['helensburgh', 'Helensburgh', 'city', 1],
  ['the_hague', 'The Hague', 'city', 3, { a: 'Den Haag|s-Gravenhage' }],
  ['berkeley_glos', 'Berkeley, Gloucestershire', 'city', 1],
  ['geneva_cern', 'Meyrin', 'city', 1],
  ['schorndorf', 'Schorndorf', 'city', 1],
  ['charleroi', 'Charleroi', 'city', 2],
  ['knudstrup', 'Knutstorp', 'city', 1, { a: 'Knudstrup' }],
]);

const institutions = entities('science', [
  ['cambridge_uni', 'University of Cambridge', 'university', 5, { the: true, a: 'Cambridge|Cambridge University' }],
  ['oxford_uni', 'University of Oxford', 'university', 5, { the: true, a: 'Oxford|Oxford University' }],
  ['eth_zurich', 'ETH Zurich', 'university', 3, { a: 'ETH|Swiss Federal Institute of Technology|Zurich Polytechnic' }],
  ['princeton_ias', 'Institute for Advanced Study', 'org', 2, { the: true, a: 'IAS|Princeton IAS' }],
  ['princeton_uni', 'Princeton University', 'university', 4, { a: 'Princeton' }],
  ['sorbonne', 'University of Paris', 'university', 3, { the: true, a: 'Sorbonne|La Sorbonne|Paris University' }],
  ['cern', 'CERN', 'org', 4, { a: 'European Organization for Nuclear Research' }],
  ['bell_labs', 'Bell Labs', 'company', 3, { a: 'Bell Laboratories|Bell Telephone Laboratories', t: 'tech' }],
  ['mit', 'Massachusetts Institute of Technology', 'university', 4, { the: true, a: 'MIT' }],
  ['harvard', 'Harvard University', 'university', 5, { a: 'Harvard' }],
  ['charles_uni', 'Charles University', 'university', 2, { a: 'Charles University in Prague|University of Prague' }],
  ['bologna_uni', 'University of Bologna', 'university', 3, { the: true }],
  ['padua_uni', 'University of Padua', 'university', 3, { the: true, a: 'University of Padova' }],
  ['copenhagen_uni', 'University of Copenhagen', 'university', 3, { the: true }],
  ['manchester_uni', 'University of Manchester', 'university', 3, { the: true, a: 'Victoria University of Manchester|Owens College' }],
  ['hubble_telescope', 'Hubble Space Telescope', 'invention', 5, { the: true, a: 'Hubble telescope|HST', d: 'space' }],
]);

const sciLinks = links(`
mercury_planet member_of solar_system
venus_planet member_of solar_system
earth member_of solar_system
mars_planet member_of solar_system
jupiter_planet member_of solar_system
saturn_planet member_of solar_system
uranus_planet member_of solar_system
neptune_planet member_of solar_system

mercury_planet named_after mercury_god
venus_planet named_after venus_god
mars_planet named_after mars_god
jupiter_planet named_after jupiter_god
saturn_planet named_after saturn_god
neptune_planet named_after neptune_god
uranus_planet named_after uranus_god

uranus_planet discovered_by herschel
neptune_planet discovered_by le_verrier galle adams_jc

periodic_table developed_by mendeleev
nobel_physics founded_by alfred_nobel
nobel_chemistry founded_by alfred_nobel
nobel_literature founded_by alfred_nobel
nobel_medicine founded_by alfred_nobel

einstein born_city ulm
einstein studied_at eth_zurich
einstein worked_at princeton_ias
einstein died_city princeton
einstein won nobel_physics
newton born_city woolsthorpe
newton studied_at cambridge_uni
newton worked_at cambridge_uni
galileo born_city pisa
galileo worked_at padua_uni
marie_curie born_city warsaw
marie_curie studied_at sorbonne
marie_curie won nobel_physics nobel_chemistry
pierre_curie born_city paris
pierre_curie won nobel_physics
darwin born_city shrewsbury
darwin studied_at cambridge_uni
mendeleev born_city tobolsk
tesla born_city smiljan
tesla born_state austrian_empire
tesla died_city new_york
tesla studied_at charles_uni
edison born_country usa
bell born_city edinburgh
marconi born_city bologna
marconi won nobel_physics
gutenberg born_city mainz
copernicus born_city torun
copernicus studied_at bologna_uni padua_uni krakow_uni
kepler born_country germany
heisenberg born_city wurzburg
heisenberg won nobel_physics
schrodinger born_city vienna
schrodinger won nobel_physics
bohr born_city copenhagen
bohr studied_at copenhagen_uni
bohr won nobel_physics
planck born_city kiel
planck won nobel_physics
faraday born_city london
maxwell born_city edinburgh
maxwell studied_at cambridge_uni
hubble born_country usa
hawking born_city oxford
hawking studied_at oxford_uni cambridge_uni
hawking worked_at cambridge_uni
coanda born_city bucharest
alfred_nobel born_city stockholm
pasteur born_city dole
mendel born_city hyncice
mendel born_state austrian_empire
freud born_city pribor
freud born_state austrian_empire
freud died_city london
fleming born_city darvel
fleming won nobel_medicine
lavoisier born_city paris
rutherford born_country new_zealand
rutherford worked_at manchester_uni cambridge_uni
rutherford won nobel_chemistry
becquerel born_city paris
becquerel won nobel_physics
roentgen won nobel_physics
watson won nobel_medicine
crick won nobel_medicine
herschel born_city hanover
huygens born_city the_hague
jenner born_city berkeley_glos
volta born_city como
lemaitre born_city charleroi
archimedes born_city syracuse
tycho born_city knudstrup
bernoulli_d born_city groningen
watson born_city chicago
crick born_country uk
rosalind_franklin born_city london
le_verrier born_country france
galle born_country germany
adams_jc born_country uk
ptolemy born_country egypt

relativity formulated_by einstein
laws_of_motion formulated_by newton
gravitation formulated_by newton
kepler_laws formulated_by kepler
heliocentrism formulated_by copernicus
natural_selection formulated_by darwin wallace
uncertainty_principle formulated_by heisenberg
schrodinger_cat formulated_by schrodinger
maxwell_equations formulated_by maxwell
em_induction discovered_by faraday
penicillin discovered_by fleming
radioactivity discovered_by becquerel
x_rays discovered_by roentgen
dna_structure discovered_by watson crick rosalind_franklin
archimedes_principle formulated_by archimedes
hubble_law formulated_by hubble lemaitre
big_bang formulated_by lemaitre
psychoanalysis developed_by freud
oedipus_complex formulated_by freud
coanda_effect discovered_by coanda
mendelian_inheritance formulated_by mendel
bohr_model formulated_by bohr
hawking_radiation formulated_by hawking
rutherford_model formulated_by rutherford
bernoulli_principle formulated_by bernoulli_d

schrodinger_cat named_after schrodinger
coanda_effect named_after coanda
hawking_radiation named_after hawking
planck_constant named_after planck
planck_constant discovered_by planck
bohr_model named_after bohr
rutherford_model named_after rutherford
kepler_laws named_after kepler
hubble_law named_after hubble
bernoulli_principle named_after bernoulli_d
archimedes_principle named_after archimedes
oedipus_complex named_after oedipus

telephone invented_by bell
phonograph invented_by edison
radio invented_by marconi
printing_press invented_by gutenberg
airplane invented_by wright_brothers
dynamite invented_by alfred_nobel
reflecting_telescope invented_by newton
tesla_coil invented_by tesla
coanda_1910 designed_by coanda
voltaic_pile invented_by volta
pendulum_clock invented_by huygens
ballpoint_pen invented_by laszlo_biro
rubiks_cube invented_by erno_rubik
zeppelin invented_by count_zeppelin
diesel_engine invented_by rudolf_diesel
jet_engine invented_by frank_whittle von_ohain
television invented_by logie_baird farnsworth
lightning_rod invented_by ben_franklin
analytical_engine designed_by babbage
motorwagen designed_by karl_benz
beetle designed_by ferdinand_porsche
www invented_by berners_lee
pasteurization invented_by pasteur
smallpox_vaccine invented_by jenner
hubble_telescope named_after hubble

tesla_coil named_after tesla
zeppelin named_after count_zeppelin
diesel_engine named_after rudolf_diesel
rubiks_cube named_after erno_rubik
pasteurization named_after pasteur

laszlo_biro born_city budapest
erno_rubik born_city budapest
count_zeppelin born_city konstanz
rudolf_diesel born_city paris
frank_whittle born_city coventry
von_ohain born_country germany
logie_baird born_city helensburgh
farnsworth born_country usa
ben_franklin born_city boston
babbage born_city london
ada_lovelace born_city london
ada_lovelace child_of byron
karl_benz born_city karlsruhe
gottlieb_daimler born_city schorndorf
berners_lee born_city london
berners_lee worked_at cern
wright_brothers born_city dayton

cambridge_uni located_in cambridge_uk
oxford_uni located_in oxford
eth_zurich located_in zurich
princeton_ias located_in princeton
princeton_uni located_in princeton
sorbonne located_in paris
cern located_in geneva_cern
mit located_in boston
harvard located_in boston
charles_uni located_in prague
bologna_uni located_in bologna
padua_uni located_in padua
copenhagen_uni located_in copenhagen
manchester_uni located_in manchester
krakow_uni located_in krakow
bell_labs hq_city murray_hill

mainz city_in germany
tobolsk city_in russia
dole city_in france
darvel city_in uk
como city_in italy
kiel city_in germany
wurzburg city_in germany
pribor city_in czechia
hyncice city_in czechia
konstanz city_in germany
coventry city_in uk
helensburgh city_in uk
the_hague city_in netherlands
berkeley_glos city_in uk
geneva_cern city_in switzerland
schorndorf city_in germany
charleroi city_in belgium
knudstrup city_in sweden
hanover city_in germany
groningen city_in netherlands
murray_hill city_in usa
`);

const moreUnis = entities('science', [
  ['krakow_uni', 'Jagiellonian University', 'university', 3, { the: true, a: 'University of Krakow|Krakow Academy' }],
]);
const moreCities = entities('geography', [
  ['hanover', 'Hanover', 'city', 3, { a: 'Hannover' }],
  ['groningen', 'Groningen', 'city', 2],
  ['murray_hill', 'Murray Hill', 'city', 1],
]);

const sciFacts = facts([
  ['coanda', 'born_country', 'romania', {}],
  ['radio', 'invented_by', 'tesla', { note: 'Marconi built the first practical radio system; Tesla\'s earlier patents were upheld by the US Supreme Court in 1943.' }],
  ['dna_structure', 'discovered_by', 'watson', { note: 'Watson and Crick proposed the double helix in 1953, building on X-ray work by Rosalind Franklin.' }],
  ['neptune_planet', 'discovered_by', 'galle', { note: 'Neptune was predicted mathematically by Le Verrier (and Adams) and first observed by Galle in 1846.' }],
  ['tesla', 'born_state', 'austrian_empire', { note: 'Tesla was born in 1856 in Smiljan, in the Military Frontier of the Austrian Empire (now Croatia).' }],
  ['coanda_1910', 'designed_by', 'coanda', { note: 'The Coandă-1910 was an experimental aircraft built by Henri Coandă.' }],
  ['coanda_effect', 'discovered_by', 'coanda', { note: 'The tendency of a fluid jet to follow a nearby curved surface is named after Henri Coandă.' }],
]);

export default module(hubs, planets, scientists, concepts, inventions, people2, places, institutions, moreUnis, moreCities, sciLinks, sciFacts);
