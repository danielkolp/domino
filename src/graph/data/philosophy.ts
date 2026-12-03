import { entities, facts, links, module } from '../dsl';

const philosophers = entities('philosophy', [
  ['socrates', 'Socrates', 'person', 5, { t: 'philosopher' }],
  ['plato', 'Plato', 'person', 5, { t: 'philosopher' }],
  ['aristotle', 'Aristotle', 'person', 5, { t: 'philosopher' }],
  ['confucius', 'Confucius', 'person', 5, { t: 'philosopher', a: 'Kong Fuzi|Kongzi' }],
  ['descartes', 'René Descartes', 'person', 5, { t: 'philosopher mathematician', a: 'Descartes' }],
  ['kant', 'Immanuel Kant', 'person', 5, { t: 'philosopher', a: 'Kant' }],
  ['hegel', 'Georg Wilhelm Friedrich Hegel', 'person', 4, { t: 'philosopher', a: 'Hegel|G. W. F. Hegel' }],
  ['marx', 'Karl Marx', 'person', 5, { t: 'philosopher economist', a: 'Marx' }],
  ['engels', 'Friedrich Engels', 'person', 4, { t: 'philosopher economist', a: 'Engels' }],
  ['nietzsche', 'Friedrich Nietzsche', 'person', 5, { t: 'philosopher', a: 'Nietzsche' }],
  ['schopenhauer', 'Arthur Schopenhauer', 'person', 4, { t: 'philosopher', a: 'Schopenhauer' }],
  ['kierkegaard', 'Søren Kierkegaard', 'person', 4, { t: 'philosopher', a: 'Kierkegaard' }],
  ['sartre', 'Jean-Paul Sartre', 'person', 5, { t: 'philosopher writer', a: 'Sartre' }],
  ['beauvoir', 'Simone de Beauvoir', 'person', 4, { t: 'philosopher writer', a: 'de Beauvoir|Beauvoir' }],
  ['camus', 'Albert Camus', 'person', 5, { t: 'philosopher writer', a: 'Camus', wikidataId: 'Q34670' }],
  ['gilles_deleuze', 'Gilles Deleuze', 'person', 4, { t: 'philosopher', a: 'Deleuze' }],
  ['simone_weil', 'Simone Weil', 'person', 4, { t: 'philosopher writer', a: 'Simone Adolphine Weil' }],
  ['gabriel_marcel', 'Gabriel Marcel', 'person', 3, { t: 'philosopher playwright', a: 'Gabriel Honoré Marcel' }],
  ['voltaire', 'Voltaire', 'person', 5, { t: 'philosopher writer', a: 'Francois-Marie Arouet' }],
  ['rousseau', 'Jean-Jacques Rousseau', 'person', 5, { t: 'philosopher writer', a: 'Rousseau' }],
  ['locke', 'John Locke', 'person', 4, { t: 'philosopher', a: 'Locke' }],
  ['hobbes', 'Thomas Hobbes', 'person', 4, { t: 'philosopher', a: 'Hobbes' }],
  ['hume', 'David Hume', 'person', 4, { t: 'philosopher', a: 'Hume' }],
  ['adam_smith', 'Adam Smith', 'person', 5, { t: 'economist philosopher' }],
  ['machiavelli', 'Niccolo Machiavelli', 'person', 5, { t: 'philosopher writer', a: 'Machiavelli' }],
  ['spinoza', 'Baruch Spinoza', 'person', 4, { t: 'philosopher', a: 'Spinoza|Benedict de Spinoza|Benedictus de Spinoza|Baruch de Spinoza', wikidataId: 'Q35802' }],
  ['leibniz', 'Gottfried Wilhelm Leibniz', 'person', 4, { t: 'philosopher mathematician', a: 'Leibniz|Gottfried Leibniz' }],
  ['wittgenstein', 'Ludwig Wittgenstein', 'person', 4, { t: 'philosopher', a: 'Wittgenstein' }],
  ['russell', 'Bertrand Russell', 'person', 4, { t: 'philosopher mathematician writer', a: 'Russell' }],
  ['mill', 'John Stuart Mill', 'person', 4, { t: 'philosopher economist', a: 'J. S. Mill|JS Mill' }],
  ['bentham', 'Jeremy Bentham', 'person', 3, { t: 'philosopher', a: 'Bentham' }],
  ['heidegger', 'Martin Heidegger', 'person', 4, { t: 'philosopher', a: 'Heidegger' }],
  ['seneca', 'Seneca the Younger', 'person', 4, { t: 'philosopher playwright', a: 'Seneca|Lucius Annaeus Seneca' }],
  ['marcus_aurelius', 'Marcus Aurelius', 'person', 5, { t: 'philosopher ruler' }],
  ['aquinas', 'Thomas Aquinas', 'person', 4, { t: 'philosopher', a: 'Aquinas|Saint Thomas Aquinas' }],
  ['augustine', 'Augustine of Hippo', 'person', 4, { t: 'philosopher', a: 'Saint Augustine|Augustine' }],
  ['ockham', 'William of Ockham', 'person', 3, { t: 'philosopher', a: 'Ockham|Occam|William of Occam' }],
  ['erasmus', 'Erasmus', 'person', 4, { t: 'philosopher writer', a: 'Desiderius Erasmus|Erasmus of Rotterdam' }],
  ['montesquieu', 'Montesquieu', 'person', 3, { t: 'philosopher', a: 'Charles de Montesquieu' }],
  ['zeno_citium', 'Zeno of Citium', 'person', 2, { t: 'philosopher', a: 'Zeno' }],
  ['diogenes', 'Diogenes', 'person', 4, { t: 'philosopher', a: 'Diogenes of Sinope|Diogenes the Cynic' }],
  ['laozi', 'Laozi', 'person', 4, { t: 'philosopher', a: 'Lao Tzu|Lao-Tze|Lao Tse' }],
]);

const works = entities('philosophy', [
  ['the_republic', 'The Republic', 'book', 4, { a: 'Republic|Politeia' }],
  ['nicomachean_ethics', 'Nicomachean Ethics', 'book', 3, { the: true }],
  ['meditations_descartes', 'Meditations on First Philosophy', 'book', 3 ],
  ['discourse_method', 'Discourse on the Method', 'book', 3, { a: 'Discourse on Method' }],
  ['critique_pure_reason', 'Critique of Pure Reason', 'book', 4 ],
  ['das_kapital', 'Das Kapital', 'book', 5, { a: 'Capital|Kapital' }],
  ['communist_manifesto', 'The Communist Manifesto', 'book', 5, { a: 'Communist Manifesto|Manifesto of the Communist Party' }],
  ['zarathustra', 'Thus Spoke Zarathustra', 'book', 4, { a: 'Also sprach Zarathustra|Thus Spake Zarathustra' }],
  ['being_and_nothingness', 'Being and Nothingness', 'book', 3 ],
  ['myth_of_sisyphus', 'The Myth of Sisyphus', 'book', 3, { a: 'Myth of Sisyphus' }],
  ['the_stranger', 'The Stranger', 'novel', 4, { a: "L'Etranger|The Outsider", d: 'literature' }],
  ['the_plague', 'The Plague', 'novel', 3, { a: 'La Peste', d: 'literature' }],
  ['candide', 'Candide', 'novel', 4, { d: 'literature' }],
  ['social_contract', 'The Social Contract', 'book', 4, { a: 'Social Contract|Du contrat social' }],
  ['leviathan', 'Leviathan', 'book', 4 ],
  ['wealth_of_nations', 'The Wealth of Nations', 'book', 4, { a: 'Wealth of Nations|An Inquiry into the Nature and Causes of the Wealth of Nations' }],
  ['the_prince', 'The Prince', 'book', 5, { a: 'Il Principe' }],
  ['tractatus', 'Tractatus Logico-Philosophicus', 'book', 3, { a: 'Tractatus' }],
  ['meditations_marcus', 'Meditations', 'book', 4 ],
  ['being_and_time', 'Being and Time', 'book', 3, { a: 'Sein und Zeit' }],
  ['on_liberty', 'On Liberty', 'book', 3 ],
  ['the_second_sex', 'The Second Sex', 'book', 3, { a: 'Le Deuxieme Sexe' }],
  ['fear_and_trembling', 'Fear and Trembling', 'book', 2 ],
  ['phenomenology_spirit', 'The Phenomenology of Spirit', 'book', 2, { a: 'Phenomenology of Spirit|Phenomenology of Mind' }],
  ['world_as_will', 'The World as Will and Representation', 'book', 2, { a: 'The World as Will and Idea' }],
  ['praise_of_folly', 'In Praise of Folly', 'book', 3, { a: 'The Praise of Folly|Praise of Folly' }],
  ['spirit_of_laws', 'The Spirit of Law', 'book', 2, { a: 'The Spirit of the Laws|De l esprit des lois' }],
  ['confessions_augustine', 'Confessions', 'book', 3 ],
  ['summa', 'Summa Theologica', 'book', 3, { a: 'Summa Theologiae' }],
  ['analects', 'The Analects', 'book', 3, { a: 'Analects' }],
  ['tao_te_ching', 'Tao Te Ching', 'book', 4, { a: 'Daodejing|Dao De Jing' }],
  ['principia_math', 'Principia Mathematica', 'book', 3, { d: 'math' }],
  ['principia_newton', 'Philosophiae Naturalis Principia Mathematica', 'book', 4, { a: 'Principia|Newtons Principia|Mathematical Principles of Natural Philosophy', d: 'science' }],
  ['origin_of_species', 'On the Origin of Species', 'book', 5, { a: 'The Origin of Species|Origin of Species', d: 'nature' }],
  ['interpretation_of_dreams', 'The Interpretation of Dreams', 'book', 4, { a: 'Interpretation of Dreams', d: 'science' }],
]);

const ideas = entities('philosophy', [
  ['categorical_imperative', 'Categorical imperative', 'concept', 4, { the: true }],
  ['cogito', 'Cogito, ergo sum', 'concept', 5, { a: 'I think therefore I am|Cogito|Cogito ergo sum' }],
  ['ubermensch', 'Ubermensch', 'concept', 4, { the: true, a: 'Overman|Superman|Uebermensch' }],
  ['will_to_power', 'Will to power', 'concept', 3, { the: true }],
  ['eternal_recurrence', 'Eternal recurrence', 'concept', 3, { a: 'Eternal return' }],
  ['occams_razor', "Occam's razor", 'concept', 4, { a: "Ockham's razor|Occams razor|Law of parsimony" }],
  ['tabula_rasa', 'Tabula rasa', 'concept', 3, { a: 'Blank slate' }],
  ['invisible_hand', 'Invisible hand', 'concept', 4, { the: true }],
  ['theory_of_forms', 'Theory of Forms', 'concept', 3, { the: true, a: 'Platonic forms|Theory of Ideas|Forms' }],
  ['allegory_cave', 'Allegory of the cave', 'concept', 4, { the: true, a: "Plato's cave|The cave|Allegory of the Cave" }],
  ['socratic_method', 'Socratic method', 'concept', 4, { the: true, a: 'Elenchus' }],
  ['leap_of_faith', 'Leap of faith', 'concept', 3, { the: true }],
  ['absurdism', 'Absurdism', 'concept', 3, { a: 'The absurd' }],
  ['golden_mean', 'Golden mean', 'concept', 3, { the: true, a: 'Doctrine of the mean' }],
  ['monad', 'Monadology', 'concept', 2, { a: 'Monads|Monad' }],
  ['greatest_happiness', 'Greatest happiness principle', 'concept', 3, { the: true, a: 'Principle of utility' }],
  ['panopticon', 'Panopticon', 'concept', 3, { the: true }],
]);

const movements = entities('philosophy', [
  ['existentialism', 'Existentialism', 'movement', 4],
  ['stoicism', 'Stoicism', 'movement', 4, { a: 'Stoics' }],
  ['empiricism', 'Empiricism', 'movement', 3, { a: 'British empiricism' }],
  ['rationalism', 'Rationalism', 'movement', 3, { a: 'Continental rationalism' }],
  ['german_idealism', 'German idealism', 'movement', 3 ],
  ['utilitarianism', 'Utilitarianism', 'movement', 4 ],
  ['enlightenment', 'Age of Enlightenment', 'movement', 5, { the: true, a: 'Enlightenment|The Enlightenment' }],
  ['marxism', 'Marxism', 'movement', 4 ],
  ['cynicism', 'Cynicism', 'movement', 2, { a: 'Cynics' }],
  ['taoism', 'Taoism', 'movement', 4, { a: 'Daoism' }],
  ['confucianism', 'Confucianism', 'movement', 4 ],
  ['scholasticism', 'Scholasticism', 'movement', 2 ],
  ['platonic_academy', 'Platonic Academy', 'university', 3, { t: 'school', the: true, a: 'The Academy|Academy of Athens|Academy' }],
  ['lyceum', 'Lyceum', 'university', 3, { t: 'school', the: true, a: 'Peripatetic school' }],
]);

const placesP = entities('geography', [
  ['wrington', 'Wrington', 'city', 1],
  ['qufu', 'Qufu', 'city', 1],
  ['rotterdam', 'Rotterdam', 'city', 4],
  ['citium', 'Larnaca', 'city', 2, { a: 'Kition|Citium' }],
  ['sinope', 'Sinop', 'city', 1, { a: 'Sinope' }],
  ['wuppertal', 'Wuppertal', 'city', 2, { a: 'Barmen' }],
  ['rocken', 'Röcken', 'city', 1, { a: 'Röcken' }],
  ['dreans', 'Dréan', 'city', 1, { a: 'Mondovi' }],
  ['kirkcaldy', 'Kirkcaldy', 'city', 1],
  ['messkirch', 'Messkirch', 'city', 1, { a: 'Meßkirch' }],
  ['cordoba', 'Cordoba', 'city', 3, { a: 'Córdoba' }],
  ['roccasecca', 'Roccasecca', 'city', 1],
  ['thagaste', 'Souk Ahras', 'city', 1, { a: 'Thagaste|Tagaste' }],
  ['westport', 'Westport', 'city', 1, { a: 'Malmesbury' }],
  ['trellech', 'Trellech', 'city', 1],
]);

const philLinks = links(`
wrington city_in uk
qufu city_in china
rotterdam city_in netherlands
citium city_in cyprus
sinope city_in turkey
wuppertal city_in germany
rocken city_in germany
dreans city_in algeria
kirkcaldy city_in uk
messkirch city_in germany
cordoba city_in spain
roccasecca city_in italy
thagaste city_in algeria
westport city_in uk
trellech city_in uk

socrates born_city athens
plato born_city athens
aristotle born_city stagira
confucius born_city qufu
descartes born_city la_haye
kant born_city kaliningrad
kant died_city kaliningrad
hegel born_city stuttgart
marx born_city trier
marx died_city london
engels born_city wuppertal
nietzsche born_city rocken
schopenhauer born_city gdansk
kierkegaard born_city copenhagen
sartre born_city paris
beauvoir born_city paris
camus born_city dreans
gilles_deleuze born_city paris
simone_weil born_city paris
gabriel_marcel born_city paris
voltaire born_city paris
rousseau born_city geneva
locke born_city wrington
hobbes born_city westport
hume born_city edinburgh
adam_smith born_city kirkcaldy
machiavelli born_city florence
spinoza born_city amsterdam
leibniz born_city leipzig
wittgenstein born_city vienna
russell born_city trellech
mill born_city london
bentham born_city london
heidegger born_city messkirch
seneca born_city cordoba
marcus_aurelius born_city rome
aquinas born_city roccasecca
augustine born_city thagaste
erasmus born_city rotterdam
montesquieu born_country france
zeno_citium born_city citium
diogenes born_city sinope
ockham born_country uk
laozi born_country china

plato student_of socrates
aristotle student_of plato
wittgenstein student_of russell

marcus_aurelius ruled roman_empire
platonic_academy founded_by plato
lyceum founded_by aristotle
platonic_academy located_in athens
lyceum located_in athens
stoicism founded_by zeno_citium
marxism founded_by marx engels

russell won nobel_literature
camus won nobel_literature
sartre won nobel_literature
wittgenstein studied_at cambridge_uni
russell studied_at cambridge_uni
wittgenstein worked_at cambridge_uni
russell worked_at cambridge_uni

the_republic author plato
nicomachean_ethics author aristotle
meditations_descartes author descartes
discourse_method author descartes
critique_pure_reason author kant
das_kapital author marx
communist_manifesto author marx engels
zarathustra author nietzsche
being_and_nothingness author sartre
myth_of_sisyphus author camus
the_stranger author camus
the_plague author camus
candide author voltaire
social_contract author rousseau
leviathan author hobbes
wealth_of_nations author adam_smith
the_prince author machiavelli
tractatus author wittgenstein
meditations_marcus author marcus_aurelius
being_and_time author heidegger
on_liberty author mill
the_second_sex author beauvoir
fear_and_trembling author kierkegaard
phenomenology_spirit author hegel
world_as_will author schopenhauer
praise_of_folly author erasmus
spirit_of_laws author montesquieu
confessions_augustine author augustine
summa author aquinas
analects author confucius
tao_te_ching author laozi
principia_math author russell whitehead
principia_newton author newton
origin_of_species author darwin
interpretation_of_dreams author freud

categorical_imperative formulated_by kant
cogito formulated_by descartes
ubermensch formulated_by nietzsche
will_to_power formulated_by nietzsche
eternal_recurrence formulated_by nietzsche
occams_razor formulated_by ockham
occams_razor named_after ockham
tabula_rasa formulated_by locke
invisible_hand formulated_by adam_smith
theory_of_forms formulated_by plato
allegory_cave formulated_by plato
socratic_method named_after socrates
leap_of_faith formulated_by kierkegaard
absurdism formulated_by camus
golden_mean formulated_by aristotle
monad formulated_by leibniz
greatest_happiness formulated_by bentham
panopticon developed_by bentham

kierkegaard movement existentialism
sartre movement existentialism
beauvoir movement existentialism
heidegger movement existentialism
nietzsche movement existentialism
seneca movement stoicism
marcus_aurelius movement stoicism
zeno_citium movement stoicism
locke movement empiricism enlightenment
hume movement empiricism enlightenment
descartes movement rationalism
spinoza movement rationalism
leibniz movement rationalism
kant movement german_idealism enlightenment
hegel movement german_idealism
bentham movement utilitarianism
mill movement utilitarianism
voltaire movement enlightenment
rousseau movement enlightenment
montesquieu movement enlightenment
adam_smith movement enlightenment
marx movement marxism
engels movement marxism
diogenes movement cynicism
laozi movement taoism
confucius movement confucianism
aquinas movement scholasticism
ockham movement scholasticism
`);

const whitehead = entities('math', [
  ['whitehead', 'Alfred North Whitehead', 'person', 2, { t: 'mathematician philosopher', a: 'Whitehead' }],
]);

export default module(philosophers, works, ideas, movements, placesP, whitehead, philLinks, facts([
  ['camus', 'born_city', 'dreans', { note: 'Albert Camus was born in Mondovi (now Dréan), Algeria.' }],
]));
