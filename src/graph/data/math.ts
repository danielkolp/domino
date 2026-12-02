import { entities, facts, links, module } from '../dsl';

const mathematicians = entities('math', [
  ['euclid', 'Euclid', 'person', 5, { t: 'mathematician' }],
  ['pythagoras', 'Pythagoras', 'person', 5, { t: 'mathematician philosopher' }],
  ['euler', 'Leonhard Euler', 'person', 4, { t: 'mathematician physicist', a: 'Euler' }],
  ['gauss', 'Carl Friedrich Gauss', 'person', 4, { t: 'mathematician physicist astronomer', a: 'Gauss' }],
  ['riemann', 'Bernhard Riemann', 'person', 3, { t: 'mathematician', a: 'Riemann' }],
  ['fermat', 'Pierre de Fermat', 'person', 4, { t: 'mathematician', a: 'Fermat' }],
  ['andrew_wiles', 'Andrew Wiles', 'person', 3, { t: 'mathematician', a: 'Wiles|Sir Andrew Wiles' }],
  ['perelman', 'Grigori Perelman', 'person', 3, { t: 'mathematician', a: 'Perelman|Grigory Perelman' }],
  ['poincare', 'Henri Poincare', 'person', 3, { t: 'mathematician physicist', a: 'Poincare' }],
  ['hilbert', 'David Hilbert', 'person', 3, { t: 'mathematician', a: 'Hilbert' }],
  ['godel', 'Kurt Godel', 'person', 3, { t: 'mathematician philosopher', a: 'Godel|Goedel|Kurt Goedel' }],
  ['cantor', 'Georg Cantor', 'person', 3, { t: 'mathematician', a: 'Cantor' }],
  ['noether', 'Emmy Noether', 'person', 3, { t: 'mathematician', a: 'Noether' }],
  ['ramanujan', 'Srinivasa Ramanujan', 'person', 4, { t: 'mathematician', a: 'Ramanujan' }],
  ['hardy', 'G. H. Hardy', 'person', 2, { t: 'mathematician', a: 'Godfrey Harold Hardy|Hardy' }],
  ['fibonacci', 'Fibonacci', 'person', 4, { t: 'mathematician', a: 'Leonardo of Pisa|Leonardo Fibonacci|Leonardo Bonacci' }],
  ['pascal', 'Blaise Pascal', 'person', 4, { t: 'mathematician physicist philosopher', a: 'Pascal' }],
  ['napier', 'John Napier', 'person', 2, { t: 'mathematician', a: 'Napier' }],
  ['boole', 'George Boole', 'person', 3, { t: 'mathematician', a: 'Boole' }],
  ['mobius', 'August Ferdinand Mobius', 'person', 2, { t: 'mathematician astronomer', a: 'Mobius|Moebius|August Mobius' }],
  ['fourier', 'Joseph Fourier', 'person', 3, { t: 'mathematician physicist', a: 'Fourier' }],
  ['john_nash', 'John Nash', 'person', 4, { t: 'mathematician economist', a: 'John Forbes Nash' }],
  ['mandelbrot', 'Benoit Mandelbrot', 'person', 3, { t: 'mathematician', a: 'Mandelbrot' }],
  ['hypatia', 'Hypatia', 'person', 3, { t: 'mathematician astronomer philosopher' }],
  ['al_khwarizmi', 'Muhammad ibn Musa al-Khwarizmi', 'person', 3, { t: 'mathematician astronomer', a: 'Al-Khwarizmi|Khwarizmi|Al Khwarizmi' }],
  ['lagrange', 'Joseph-Louis Lagrange', 'person', 3, { t: 'mathematician', a: 'Lagrange' }],
  ['laplace', 'Pierre-Simon Laplace', 'person', 3, { t: 'mathematician astronomer', a: 'Laplace' }],
  ['galois', 'Evariste Galois', 'person', 3, { t: 'mathematician', a: 'Galois' }],
  ['erdos', 'Paul Erdos', 'person', 3, { t: 'mathematician', a: 'Erdos|Pal Erdos' }],
  ['von_neumann', 'John von Neumann', 'person', 4, { t: 'mathematician physicist programmer', a: 'von Neumann|Neumann Janos' }],
  ['grothendieck', 'Alexander Grothendieck', 'person', 2, { t: 'mathematician', a: 'Grothendieck' }],
]);

const results = entities('math', [
  ['pythagorean_theorem', 'Pythagorean theorem', 'theorem', 5, { the: true, a: "Pythagoras' theorem|Pythagoras theorem" }],
  ['fermats_last', "Fermat's Last Theorem", 'theorem', 4, { a: 'Fermats last theorem|FLT' }],
  ['poincare_conjecture', 'Poincaré conjecture', 'theorem', 3, { the: true }],
  ['riemann_hypothesis', 'Riemann hypothesis', 'theorem', 4, { the: true }],
  ['incompleteness', "Godel's incompleteness theorems", 'theorem', 3, { a: 'Incompleteness theorems|Incompleteness theorem' }],
  ['eulers_identity', "Euler's identity", 'theorem', 4, { a: 'Eulers identity|e^(i pi) + 1 = 0' }],
  ['noethers_theorem', "Noether's theorem", 'theorem', 2 ],
  ['continuum_hypothesis', 'Continuum hypothesis', 'theorem', 2, { the: true }],
  ['hilberts_problems', "Hilbert's problems", 'concept', 3, { a: "Hilbert's 23 problems|Hilberts problems" }],
  ['fibonacci_sequence', 'Fibonacci sequence', 'concept', 5, { the: true, a: 'Fibonacci numbers' }],
  ['pascals_triangle', "Pascal's triangle", 'concept', 4, { a: 'Pascals triangle' }],
  ['cartesian_coordinates', 'Cartesian coordinate system', 'concept', 4, { the: true, a: 'Cartesian coordinates|Cartesian plane' }],
  ['boolean_algebra', 'Boolean algebra', 'concept', 4, { a: 'Boolean logic' }],
  ['mobius_strip', 'Mobius strip', 'concept', 4, { the: true, a: 'Moebius strip|Mobius band' }],
  ['fourier_transform', 'Fourier transform', 'concept', 3, { the: true }],
  ['mandelbrot_set', 'Mandelbrot set', 'concept', 4, { the: true }],
  ['nash_equilibrium', 'Nash equilibrium', 'concept', 3, { the: true }],
  ['logarithm', 'Logarithm', 'concept', 4, { a: 'Logarithms|Natural logarithm' }],
  ['calculus', 'Calculus', 'concept', 5, { a: 'Infinitesimal calculus|Differential calculus' }],
  ['algorithm', 'Algorithm', 'concept', 5, { a: 'Algorithms' }],
  ['galois_theory', 'Galois theory', 'concept', 2 ],
  ['game_theory', 'Game theory', 'concept', 4 ],
  ['euclidean_geometry', 'Euclidean geometry', 'concept', 4 ],
  ['elements_euclid', 'Elements', 'book', 4, { a: "Euclid's Elements|The Elements" }],
  ['liber_abaci', 'Liber Abaci', 'book', 2 ],
  ['gauss_law', "Gauss's law", 'law', 3, { a: 'Gauss law' }],
  ['laplace_demon', "Laplace's demon", 'concept', 2 ],
  ['erdos_number', 'Erdos number', 'concept', 3, { the: true }],
  ['ramanujan_hardy', 'Hardy-Ramanujan number', 'concept', 3, { the: true, a: '1729|Taxicab number' }],
  ['millennium_problems', 'Millennium Prize Problems', 'hub', 3, { the: true, noun: 'Millennium Prize Problem', complete: false }],
  ['fields_medal', 'Fields Medal', 'hub', 3, { the: true }],
]);

const placesM = entities('geography', [
  ['beaumont', 'Beaumont-de-Lomagne', 'city', 1],
  ['breselenz', 'Breselenz', 'city', 1],
  ['nancy', 'Nancy', 'city', 2],
  ['brno', 'Brno', 'city', 3, { a: 'Brunn' }],
  ['erlangen', 'Erlangen', 'city', 2],
  ['cranleigh', 'Cranleigh', 'city', 1],
  ['merchiston', 'Merchiston', 'city', 1],
  ['lincoln', 'Lincoln', 'city', 2],
  ['schulpforta', 'Schulpforta', 'city', 1],
  ['auxerre', 'Auxerre', 'city', 2],
  ['bluefield', 'Bluefield', 'city', 1],
  ['bourg_la_reine', 'Bourg-la-Reine', 'city', 1],
  ['beaumont_auge', 'Beaumont-en-Auge', 'city', 1],
]);

const mathLinks = links(`
beaumont city_in france
breselenz city_in germany
nancy city_in france
brno city_in czechia
erlangen city_in germany
cranleigh city_in uk
merchiston city_in uk
lincoln city_in uk
schulpforta city_in germany
auxerre city_in france
bluefield city_in usa
bourg_la_reine city_in france
beaumont_auge city_in france

pythagoras born_city samos
euler born_city basel
euler died_city saint_petersburg
gauss born_city brunswick
riemann born_city breselenz
fermat born_city beaumont
andrew_wiles born_city cambridge_uk
perelman born_city saint_petersburg
poincare born_city nancy
hilbert born_city kaliningrad
godel born_city brno
godel born_state austria_hungary
godel worked_at princeton_ias
cantor born_city saint_petersburg
noether born_city erlangen
ramanujan born_city erode
ramanujan worked_at cambridge_uni
hardy born_city cranleigh
hardy worked_at cambridge_uni
fibonacci born_city pisa
pascal born_city clermont_ferrand
napier born_city merchiston
boole born_city lincoln
mobius born_city schulpforta
fourier born_city auxerre
john_nash born_city bluefield
john_nash worked_at princeton_uni
mandelbrot born_city warsaw
hypatia born_city alexandria
lagrange born_city turin
laplace born_city beaumont_auge
galois born_city bourg_la_reine
erdos born_city budapest
von_neumann born_city budapest
von_neumann worked_at princeton_ias
grothendieck born_city berlin

ramanujan student_of hardy
riemann student_of gauss
noether worked_at gottingen_uni
hilbert worked_at gottingen_uni
gauss worked_at gottingen_uni
riemann worked_at gottingen_uni

pythagorean_theorem named_after pythagoras
fermats_last formulated_by fermat
fermats_last proved_by andrew_wiles
fermats_last named_after fermat
poincare_conjecture formulated_by poincare
poincare_conjecture proved_by perelman
poincare_conjecture named_after poincare
poincare_conjecture member_of millennium_problems
riemann_hypothesis formulated_by riemann
riemann_hypothesis named_after riemann
riemann_hypothesis member_of millennium_problems
incompleteness proved_by godel
incompleteness named_after godel
eulers_identity named_after euler
noethers_theorem proved_by noether
noethers_theorem named_after noether
continuum_hypothesis formulated_by cantor
hilberts_problems formulated_by hilbert
hilberts_problems named_after hilbert
fibonacci_sequence named_after fibonacci
pascals_triangle named_after pascal
cartesian_coordinates named_after descartes
cartesian_coordinates developed_by descartes
boolean_algebra named_after boole
boolean_algebra developed_by boole
mobius_strip named_after mobius
mobius_strip discovered_by mobius
fourier_transform named_after fourier
mandelbrot_set named_after mandelbrot
nash_equilibrium named_after john_nash
nash_equilibrium formulated_by john_nash
logarithm invented_by napier
calculus developed_by newton leibniz
algorithm named_after al_khwarizmi
galois_theory named_after galois
game_theory developed_by von_neumann
euclidean_geometry named_after euclid
elements_euclid author euclid
liber_abaci author fibonacci
gauss_law named_after gauss
gauss_law formulated_by gauss
laplace_demon formulated_by laplace
erdos_number named_after erdos
ramanujan_hardy named_after ramanujan hardy

perelman won fields_medal
grothendieck won fields_medal
`);

const gottingen = entities('math', [
  ['gottingen_uni', 'University of Göttingen', 'university', 3, { the: true, a: 'Gottingen|Goettingen|University of Goettingen' }],
  ['gottingen', 'Göttingen', 'city', 2, { a: 'Goettingen', d: 'geography' }],
]);
const gottLinks = links(`
gottingen city_in germany
gottingen_uni located_in gottingen
`);

const mathFacts = facts([
  ['perelman', 'won', 'fields_medal', { note: 'Perelman was awarded the Fields Medal in 2006 and declined it.' }],
  ['algorithm', 'named_after', 'al_khwarizmi', { note: 'The word "algorithm" derives from the Latinised name of al-Khwarizmi.' }],
  ['fermats_last', 'proved_by', 'andrew_wiles', { note: "Andrew Wiles proved Fermat's Last Theorem in 1994, 358 years after Fermat stated it." }],
]);

export default module(mathematicians, results, placesM, gottingen, mathLinks, gottLinks, mathFacts);
