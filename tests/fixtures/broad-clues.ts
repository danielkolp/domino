/**
 * Broad clues the selector serves most in Classic and Crazy (scripts/audit/served.ts),
 * plus the everyday banks players reach for first. For each: answers a person
 * reasonably knows (valid), other ways of typing them (alias: nicknames,
 * accentless spellings, short names), and convincing wrong answers (wrong).
 *
 * A valid answer or alias must be accepted from the bundled archive, with no
 * network call. A wrong answer must never be accepted.
 */
export interface ClueCase {
  hub: string;
  valid: string[];
  alias: string[];
  wrong: string[];
}

export const BROAD_CLUES: ClueCase[] = [
  // ---------- everyday banks ----------
  {
    hub: 'kg_drink',
    valid: ['water', 'milk', 'tea', 'coffee', 'Coca-Cola', 'orange juice', 'lemonade', 'beer', 'wine', 'hot chocolate', 'apple juice', 'Pepsi', 'Sprite', 'smoothie', 'milkshake', 'espresso', 'whisky', 'vodka', 'champagne', 'cider'],
    alias: ['Coke', 'OJ', 'whiskey', 'cocoa', 'soda water', 'H2O'],
    wrong: ['bread', 'cheese', 'pizza', 'sugar', 'Paris'],
  },
  {
    hub: 'kg_dish',
    valid: ['pizza', 'lasagna', 'sushi', 'paella', 'hamburger', 'risotto', 'curry', 'tacos', 'ramen', 'fish and chips', 'spaghetti bolognese', 'pad thai', 'goulash', 'moussaka', 'burrito'],
    alias: ['burger', 'lasagne', 'spag bol', 'taco'],
    wrong: ['apple', 'beer', 'fork', 'Italy'],
  },
  {
    hub: 'lex_fruit',
    valid: ['apple', 'banana', 'orange', 'strawberry', 'grape', 'mango', 'pineapple', 'watermelon', 'cherry', 'pear', 'peach', 'lemon', 'kiwi', 'blueberry', 'raspberry', 'plum', 'coconut', 'avocado', 'tomato', 'fig'],
    alias: ['strawberries', 'grapes', 'kiwifruit', 'bananas'],
    wrong: ['carrot', 'potato', 'bread', 'onion'],
  },
  {
    hub: 'lex_vegetable',
    valid: ['carrot', 'potato', 'broccoli', 'onion', 'cabbage', 'spinach', 'lettuce', 'cucumber', 'pea', 'cauliflower', 'celery', 'garlic', 'leek', 'asparagus', 'kale', 'pumpkin', 'zucchini', 'radish', 'beetroot', 'sweet potato'],
    alias: ['carrots', 'peas', 'courgette', 'beet', 'aubergine', 'eggplant'],
    wrong: ['apple', 'banana', 'rice', 'cheese'],
  },
  {
    hub: 'kg_sport',
    valid: ['football', 'soccer', 'basketball', 'tennis', 'cricket', 'rugby', 'golf', 'baseball', 'swimming', 'boxing', 'volleyball', 'ice hockey', 'cycling', 'athletics', 'badminton', 'table tennis', 'skiing', 'surfing', 'wrestling', 'handball'],
    alias: ['hockey', 'ping pong', 'American football', 'track and field', 'rugby union'],
    wrong: ['Wimbledon', 'Olympic Games', 'Lionel Messi', 'stadium'],
  },
  {
    hub: 'kg_video_game',
    valid: ['Minecraft', 'Tetris', 'Fortnite', 'Pac-Man', 'Super Mario Bros.', 'The Legend of Zelda', 'Grand Theft Auto V', 'Call of Duty', 'FIFA', 'Halo', 'Pokémon Red', 'The Sims', 'Doom', 'World of Warcraft', 'Animal Crossing', 'Elden Ring', 'Red Dead Redemption 2', 'Overwatch', 'League of Legends', 'Among Us'],
    alias: ['GTA V', 'GTA 5', 'Pokemon Red', 'Zelda', 'Mario Kart', 'Pacman', 'Super Mario Brothers'],
    wrong: ['Nintendo', 'PlayStation', 'Mario', 'chess'],
  },
  {
    hub: 'kg_company',
    valid: ['Apple', 'Google', 'Microsoft', 'Amazon', 'Toyota', 'Samsung', 'Coca-Cola', 'Nike', 'IBM', 'Intel', 'Sony', 'Walmart', 'Netflix', 'Tesla', 'McDonald’s', 'Shell', 'Nestlé', 'Disney', 'Volkswagen', 'Meta'],
    alias: ['Apple Inc.', 'Nestle', 'McDonalds', 'Facebook', 'VW', 'Alphabet'],
    wrong: ['Steve Jobs', 'iPhone', 'California', 'Bill Gates'],
  },
  {
    hub: 'language_male_names',
    valid: ['John', 'James', 'Michael', 'David', 'William', 'Robert', 'Thomas', 'Daniel', 'Matthew', 'Joseph', 'Christopher', 'Andrew', 'George', 'Peter', 'Paul', 'Mark', 'Richard', 'Charles', 'Henry', 'Jack'],
    alias: ['Mohammed', 'Muhammad', 'Steven', 'Stephen'],
    wrong: ['Mary', 'Elizabeth', 'Smith', 'London'],
  },
  {
    hub: 'language_female_names',
    valid: ['Mary', 'Elizabeth', 'Sarah', 'Emma', 'Olivia', 'Jennifer', 'Jessica', 'Anna', 'Emily', 'Sophia', 'Laura', 'Rachel', 'Hannah', 'Grace', 'Alice', 'Charlotte', 'Lucy', 'Victoria', 'Rebecca', 'Kate'],
    alias: ['Katherine', 'Catherine', 'Sophie', 'Ann', 'Anne'],
    wrong: ['John', 'Michael', 'Paris', 'Johnson'],
  },
  {
    hub: 'kg_cocktail',
    valid: ['Mojito', 'Margarita', 'Martini', 'Cosmopolitan', 'Piña colada', 'Old Fashioned', 'Negroni', 'Daiquiri', 'Bloody Mary', 'Manhattan', 'Long Island Iced Tea', 'Mai Tai', 'Moscow Mule', 'Aperol Spritz', 'Caipirinha'],
    alias: ['Pina colada', 'Cosmo', 'Long Island'],
    wrong: ['vodka', 'beer', 'lemonade', 'water'],
  },
  {
    hub: 'kg_cheese',
    valid: ['Cheddar', 'Brie', 'Camembert', 'Mozzarella', 'Parmesan', 'Gouda', 'Feta', 'Stilton', 'Roquefort', 'Emmental', 'Gorgonzola', 'Halloumi', 'Edam', 'Manchego', 'Ricotta'],
    alias: ['Parmigiano-Reggiano', 'Emmentaler', 'Swiss cheese'],
    wrong: ['butter', 'milk', 'yogurt', 'bread'],
  },
  {
    hub: 'lex_dessert',
    valid: ['ice cream', 'cheesecake', 'tiramisu', 'apple pie', 'brownie', 'chocolate cake', 'crème brûlée', 'pudding', 'pavlova', 'trifle', 'mousse', 'sundae', 'baklava', 'panna cotta', 'cupcake'],
    alias: ['creme brulee', 'brownies', 'icecream'],
    wrong: ['pizza', 'steak', 'salad', 'coffee'],
  },
  {
    hub: 'lex_alcohol',
    valid: ['beer', 'wine', 'vodka', 'whisky', 'gin', 'rum', 'tequila', 'champagne', 'cider', 'brandy', 'sake', 'absinthe', 'mead', 'prosecco', 'port'],
    alias: ['whiskey', 'scotch', 'bourbon'],
    wrong: ['water', 'milk', 'tea', 'orange juice'],
  },
  {
    hub: 'food_coffee_drinks',
    valid: ['espresso', 'cappuccino', 'latte', 'americano', 'macchiato', 'mocha', 'flat white', 'cortado', 'iced coffee', 'Irish coffee', 'Turkish coffee', 'frappuccino', 'affogato'],
    alias: ['caffè latte', 'caffe latte', 'café au lait', 'cafe au lait'],
    wrong: ['tea', 'hot chocolate', 'milk', 'water'],
  },
  {
    hub: 'kg_brand',
    valid: ['Nike', 'Adidas', 'Coca-Cola', 'Gucci', 'Lego', 'Rolex', 'Chanel', 'Pepsi', 'Puma', 'Louis Vuitton'],
    alias: ['LEGO', 'Coke'],
    wrong: ['Paris', 'Steve Jobs', 'shoe'],
  },

  // ---------- most-served broad clues ----------
  {
    hub: 'kg_river',
    valid: ['Nile', 'Amazon', 'Mississippi', 'Thames', 'Danube', 'Rhine', 'Yangtze', 'Ganges', 'Seine', 'Volga', 'Mekong', 'Congo', 'Tigris', 'Euphrates', 'Missouri', 'Zambezi', 'Hudson', 'Tiber', 'Loire', 'Indus'],
    alias: ['River Thames', 'Amazon River', 'Yangtze River', 'Mississippi River', 'Nile River'],
    wrong: ['Lake Victoria', 'Pacific Ocean', 'Mount Everest', 'Sahara'],
  },
  {
    hub: 'kg_philosopher',
    valid: ['Plato', 'Aristotle', 'Socrates', 'Immanuel Kant', 'Friedrich Nietzsche', 'René Descartes', 'Confucius', 'John Locke', 'Karl Marx', 'David Hume', 'Jean-Paul Sartre', 'Thomas Hobbes', 'Søren Kierkegaard', 'Baruch Spinoza', 'Ludwig Wittgenstein'],
    alias: ['Kant', 'Nietzsche', 'Descartes', 'Rene Descartes', 'Soren Kierkegaard', 'Sartre', 'Wittgenstein'],
    wrong: ['Lionel Messi', 'Elvis Presley', 'Napoleon', 'Taylor Swift'],
  },
  {
    hub: 'kg_poet',
    valid: ['William Shakespeare', 'Homer', 'Dante Alighieri', 'Emily Dickinson', 'Robert Frost', 'Walt Whitman', 'John Keats', 'Lord Byron', 'William Wordsworth', 'T. S. Eliot', 'Edgar Allan Poe', 'Sylvia Plath', 'Rumi', 'Pablo Neruda', 'Maya Angelou'],
    alias: ['Shakespeare', 'Dante', 'Byron', 'TS Eliot', 'Keats', 'Poe'],
    wrong: ['Isaac Newton', 'Lionel Messi', 'Charles Darwin', 'Mozart'],
  },
  {
    hub: 'kg_writer',
    valid: ['William Shakespeare', 'Charles Dickens', 'Jane Austen', 'Mark Twain', 'Leo Tolstoy', 'George Orwell', 'Ernest Hemingway', 'J. K. Rowling', 'Stephen King', 'Agatha Christie', 'Fyodor Dostoevsky', 'Victor Hugo', 'Franz Kafka', 'Virginia Woolf', 'Gabriel García Márquez'],
    alias: ['JK Rowling', 'Tolstoy', 'Dostoyevsky', 'Gabriel Garcia Marquez', 'Hemingway', 'Dickens'],
    wrong: ['Isaac Newton', 'Lionel Messi', 'Napoleon', 'Elvis Presley'],
  },
  {
    hub: 'kg_inventor',
    valid: ['Thomas Edison', 'Nikola Tesla', 'Alexander Graham Bell', 'James Watt', 'Benjamin Franklin', 'Leonardo da Vinci', 'Johannes Gutenberg', 'Guglielmo Marconi', 'Alfred Nobel', 'Wright brothers', 'Archimedes', 'Tim Berners-Lee', 'Samuel Morse', 'Eli Whitney', 'George Stephenson'],
    alias: ['Edison', 'Tesla', 'Graham Bell', 'Gutenberg', 'Da Vinci', 'Orville Wright'],
    wrong: ['William Shakespeare', 'Napoleon', 'Mozart', 'Plato'],
  },
  {
    hub: 'kg_island',
    valid: ['Greenland', 'Madagascar', 'Iceland', 'Sicily', 'Hawaii', 'Bali', 'Borneo', 'Great Britain', 'Ireland', 'Cuba', 'Jamaica', 'Tasmania', 'Sri Lanka', 'Crete', 'Java', 'Sardinia', 'Corsica', 'Cyprus', 'Malta', 'Honshu'],
    alias: ['Island of Ireland', 'Hawaii Island'],
    wrong: ['Australia', 'Africa', 'Paris', 'Mount Everest'],
  },
  {
    hub: 'kg_woman',
    valid: ['Marie Curie', 'Cleopatra', 'Queen Elizabeth II', 'Frida Kahlo', 'Marilyn Monroe', 'Taylor Swift', 'Oprah Winfrey', 'Rosa Parks', 'Amelia Earhart', 'Beyoncé', 'Serena Williams', 'Florence Nightingale', 'Margaret Thatcher', 'Malala Yousafzai'],
    alias: ['Elizabeth II', 'Beyonce', 'Malala', 'Madonna'],
    wrong: ['Albert Einstein', 'Napoleon', 'Elvis Presley', 'Paris'],
  },
  {
    hub: 'kg_businessperson',
    valid: ['Elon Musk', 'Jeff Bezos', 'Bill Gates', 'Steve Jobs', 'Warren Buffett', 'Mark Zuckerberg', 'Henry Ford', 'Richard Branson', 'Jack Ma', 'Larry Page', 'Oprah Winfrey', 'Andrew Carnegie', 'John D. Rockefeller', 'Michael Bloomberg', 'Walt Disney'],
    alias: ['Musk', 'Bezos', 'Zuckerberg', 'Rockefeller', 'Buffett'],
    wrong: ['Albert Einstein', 'William Shakespeare', 'Mozart', 'Plato'],
  },
  {
    hub: 'kg_film',
    valid: ['Titanic', 'The Godfather', 'Star Wars', 'Jaws', 'Casablanca', 'Avatar', 'Pulp Fiction', 'The Matrix', 'Inception', 'Forrest Gump', 'The Lion King', 'Jurassic Park', 'Gladiator', 'Toy Story', 'Frozen', 'Psycho', 'Citizen Kane', 'Schindler’s List', 'The Dark Knight', 'Back to the Future'],
    alias: ['Godfather', 'Schindlers List', 'Star Wars: A New Hope'],
    wrong: ['Breaking Bad', 'Game of Thrones', 'Steven Spielberg', 'Harry Potter'],
  },
  {
    hub: 'kg_mountain',
    valid: ['Mount Everest', 'K2', 'Kilimanjaro', 'Mont Blanc', 'Matterhorn', 'Mount Fuji', 'Denali', 'Aconcagua', 'Mount Elbrus', 'Ben Nevis', 'Mount Olympus', 'Mount Kenya', 'Mount Rainier', 'Eiger', 'Annapurna'],
    alias: ['Everest', 'Fuji', 'Mount Kilimanjaro', 'Elbrus', 'Mount McKinley'],
    wrong: ['Nile', 'Sahara', 'Himalayas', 'Lake Victoria'],
  },
  {
    hub: 'kg_composer',
    valid: ['Wolfgang Amadeus Mozart', 'Ludwig van Beethoven', 'Johann Sebastian Bach', 'Frédéric Chopin', 'Pyotr Ilyich Tchaikovsky', 'Antonio Vivaldi', 'Richard Wagner', 'Giuseppe Verdi', 'Franz Schubert', 'Johannes Brahms', 'George Frideric Handel', 'Claude Debussy', 'Hans Zimmer', 'John Williams', 'Igor Stravinsky'],
    alias: ['Mozart', 'Beethoven', 'Bach', 'Chopin', 'Frederic Chopin', 'Tchaikovsky', 'Handel'],
    wrong: ['Pablo Picasso', 'William Shakespeare', 'Elvis Presley', 'Isaac Newton'],
  },
  {
    hub: 'kg_film_director',
    valid: ['Steven Spielberg', 'Alfred Hitchcock', 'Stanley Kubrick', 'Martin Scorsese', 'Quentin Tarantino', 'Christopher Nolan', 'Francis Ford Coppola', 'Akira Kurosawa', 'James Cameron', 'Ridley Scott', 'Tim Burton', 'Wes Anderson', 'Pedro Almodóvar', 'Federico Fellini', 'Greta Gerwig'],
    alias: ['Spielberg', 'Hitchcock', 'Kubrick', 'Tarantino', 'Pedro Almodovar', 'Nolan'],
    wrong: ['Meryl Streep', 'Leonardo DiCaprio', 'Lionel Messi', 'Albert Einstein'],
  },
  {
    hub: 'kg_novel',
    valid: ['Pride and Prejudice', 'Nineteen Eighty-Four', 'To Kill a Mockingbird', 'The Great Gatsby', 'Moby-Dick', 'War and Peace', 'Don Quixote', 'Crime and Punishment', 'Jane Eyre', 'Wuthering Heights', 'The Catcher in the Rye', 'Frankenstein', 'Dracula', 'Ulysses', 'Brave New World'],
    alias: ['1984', 'Moby Dick', 'Gatsby', 'Don Quijote'],
    wrong: ['Hamlet', 'The Beatles', 'Titanic', 'Charles Dickens'],
  },
  {
    hub: 'kg_actor',
    valid: ['Tom Hanks', 'Leonardo DiCaprio', 'Brad Pitt', 'Meryl Streep', 'Denzel Washington', 'Robert De Niro', 'Al Pacino', 'Morgan Freeman', 'Johnny Depp', 'Tom Cruise', 'Scarlett Johansson', 'Marlon Brando', 'Jack Nicholson', 'Cate Blanchett', 'Will Smith'],
    alias: ['DiCaprio', 'De Niro', 'Leo DiCaprio', 'Robert DeNiro'],
    wrong: ['Isaac Newton', 'Albert Einstein', 'Napoleon', 'Mozart'],
  },
  {
    hub: 'kg_mathematician',
    valid: ['Isaac Newton', 'Leonhard Euler', 'Carl Friedrich Gauss', 'Euclid', 'Pythagoras', 'Archimedes', 'Alan Turing', 'René Descartes', 'Gottfried Wilhelm Leibniz', 'Bernhard Riemann', 'Pierre de Fermat', 'Srinivasa Ramanujan', 'Ada Lovelace', 'Blaise Pascal', 'David Hilbert'],
    alias: ['Euler', 'Gauss', 'Newton', 'Turing', 'Leibniz', 'Ramanujan', 'Fermat'],
    wrong: ['Charles Darwin', 'William Shakespeare', 'Mozart', 'Napoleon'],
  },
  {
    hub: 'kg_monarch',
    valid: ['Elizabeth II', 'Henry VIII', 'Queen Victoria', 'Louis XIV', 'Charles III', 'Napoleon', 'Peter the Great', 'Catherine the Great', 'Charlemagne', 'Alexander the Great', 'Richard the Lionheart', 'Philip II of Spain', 'William the Conqueror', 'Cleopatra'],
    alias: ['Queen Elizabeth II', 'Victoria', 'Henry the Eighth', 'Louis 14', 'Napoleon Bonaparte'],
    wrong: ['Winston Churchill', 'Abraham Lincoln', 'Julius Caesar', 'Albert Einstein'],
  },
  {
    hub: 'kg_heritage_site',
    valid: ['Great Wall of China', 'Machu Picchu', 'Taj Mahal', 'Stonehenge', 'Petra', 'Acropolis of Athens', 'Angkor', 'Colosseum', 'Pyramids of Giza', 'Great Barrier Reef', 'Grand Canyon', 'Yellowstone National Park', 'Statue of Liberty', 'Galápagos Islands', 'Chichen Itza'],
    alias: ['Great Wall', 'Angkor Wat', 'Galapagos Islands', 'Acropolis', 'Grand Canyon National Park'],
    wrong: ['Eiffel Tower', 'Big Ben', 'Mount Everest', 'Times Square'],
  },
  {
    hub: 'kg_museum',
    valid: ['Louvre', 'British Museum', 'Metropolitan Museum of Art', 'Prado Museum', 'Uffizi', 'Rijksmuseum', 'Hermitage Museum', 'Tate Modern', 'Museum of Modern Art', 'Vatican Museums', 'Smithsonian', 'Guggenheim Museum Bilbao', 'Natural History Museum', 'Musée d’Orsay', 'National Gallery'],
    alias: ['The Louvre', 'MoMA', 'The Met', 'Musee d’Orsay', 'Musée du Louvre', 'Prado'],
    wrong: ['Eiffel Tower', 'Mona Lisa', 'Big Ben', 'Mount Everest'],
  },
  {
    hub: 'kg_astronaut',
    valid: ['Neil Armstrong', 'Buzz Aldrin', 'Yuri Gagarin', 'Valentina Tereshkova', 'John Glenn', 'Sally Ride', 'Chris Hadfield', 'Alan Shepard', 'Michael Collins', 'Tim Peake', 'Scott Kelly', 'Mae Jemison', 'Jim Lovell', 'Peggy Whitson', 'Alexei Leonov'],
    alias: ['Armstrong', 'Gagarin', 'Aldrin', 'Edwin Aldrin'],
    wrong: ['Elon Musk', 'Galileo Galilei', 'Stephen Hawking', 'Carl Sagan'],
  },
  {
    hub: 'kg_tv_series',
    valid: ['Friends', 'Breaking Bad', 'Game of Thrones', 'The Simpsons', 'The Sopranos', 'Seinfeld', 'The Office', 'Stranger Things', 'Doctor Who', 'The Wire', 'Lost', 'Mad Men', 'Sherlock', 'The Crown', 'Grey’s Anatomy'],
    alias: ['GoT', 'Simpsons', 'Greys Anatomy', 'Dr Who'],
    wrong: ['Pulp Fiction', 'Inception', 'Netflix', 'Jennifer Aniston'],
  },
  {
    hub: 'kg_painter',
    valid: ['Pablo Picasso', 'Vincent van Gogh', 'Leonardo da Vinci', 'Claude Monet', 'Rembrandt', 'Michelangelo', 'Salvador Dalí', 'Frida Kahlo', 'Johannes Vermeer', 'Henri Matisse', 'Andy Warhol', 'Edvard Munch', 'Raphael', 'Paul Cézanne', 'Gustav Klimt'],
    alias: ['Picasso', 'Van Gogh', 'Monet', 'Salvador Dali', 'Paul Cezanne', 'Da Vinci', 'Vermeer'],
    wrong: ['Mozart', 'William Shakespeare', 'Mona Lisa', 'Isaac Newton'],
  },
  {
    hub: 'kg_singer',
    valid: ['Elvis Presley', 'Michael Jackson', 'Madonna', 'Frank Sinatra', 'Whitney Houston', 'Adele', 'Beyoncé', 'Taylor Swift', 'Freddie Mercury', 'Aretha Franklin', 'Rihanna', 'Celine Dion', 'Bob Dylan', 'Ed Sheeran', 'Lady Gaga'],
    alias: ['Elvis', 'Beyonce', 'Céline Dion', 'MJ'],
    wrong: ['Mozart', 'Pablo Picasso', 'The Beatles', 'Steven Spielberg'],
  },
  {
    hub: 'kg_politician',
    valid: ['Barack Obama', 'Winston Churchill', 'Abraham Lincoln', 'Nelson Mandela', 'Angela Merkel', 'Margaret Thatcher', 'Donald Trump', 'Joe Biden', 'Vladimir Putin', 'Franklin D. Roosevelt', 'John F. Kennedy', 'Charles de Gaulle', 'Emmanuel Macron', 'Tony Blair', 'Mahatma Gandhi'],
    alias: ['Obama', 'Churchill', 'JFK', 'FDR', 'Gandhi'],
    wrong: ['Albert Einstein', 'Mozart', 'Pablo Picasso', 'Elvis Presley'],
  },
  {
    hub: 'kg_star',
    valid: ['Sirius', 'Betelgeuse', 'Polaris', 'Vega', 'Rigel', 'Proxima Centauri', 'Alpha Centauri', 'Sun', 'Arcturus', 'Aldebaran', 'Antares', 'Canopus', 'Capella', 'Altair', 'Deneb'],
    alias: ['the Sun', 'North Star', 'Pole Star', 'Dog Star'],
    wrong: ['Mars', 'Moon', 'Orion', 'Andromeda Galaxy'],
  },
  {
    hub: 'kg_animal',
    valid: ['dog', 'cat', 'lion', 'elephant', 'giraffe', 'whale', 'dolphin', 'shark', 'eagle', 'snake', 'frog', 'butterfly', 'crab', 'octopus', 'horse', 'cow', 'rabbit', 'bear', 'penguin', 'kangaroo'],
    alias: ['dogs', 'hippo', 'rhino', 'ladybug'],
    wrong: ['tree', 'rose', 'mushroom', 'rock'],
  },
  {
    hub: 'kg_football_club',
    valid: ['Real Madrid', 'FC Barcelona', 'Manchester United', 'Liverpool', 'Bayern Munich', 'Juventus', 'AC Milan', 'Arsenal', 'Chelsea', 'Paris Saint-Germain', 'Ajax', 'Inter Milan', 'Borussia Dortmund', 'Celtic', 'Boca Juniors'],
    alias: ['Barca', 'Man Utd', 'PSG', 'Barcelona', 'Inter'],
    wrong: ['New York Yankees', 'Los Angeles Lakers', 'Wembley Stadium', 'Lionel Messi'],
  },
  {
    hub: 'kg_board_game',
    valid: ['Chess', 'Monopoly', 'Scrabble', 'Go', 'Checkers', 'Backgammon', 'Risk', 'Cluedo', 'Catan', 'Ticket to Ride', 'Trivial Pursuit', 'Battleship', 'Connect Four', 'Snakes and Ladders', 'Mahjong'],
    alias: ['Draughts', 'Clue', 'Settlers of Catan', 'Connect 4'],
    wrong: ['Poker', 'Tetris', 'Minecraft', 'football'],
  },
  {
    hub: 'kg_car_maker',
    valid: ['Toyota', 'Ford', 'BMW', 'Mercedes-Benz', 'Volkswagen', 'Ferrari', 'Honda', 'Tesla', 'Audi', 'Porsche', 'Fiat', 'Nissan', 'Hyundai', 'Volvo', 'Lamborghini'],
    alias: ['Mercedes', 'VW', 'Tesla Motors', 'Ford Motor Company'],
    wrong: ['Rolex', 'Boeing', 'Michelin', 'Shell'],
  },
  {
    hub: 'kg_instrument',
    valid: ['piano', 'guitar', 'violin', 'drums', 'flute', 'trumpet', 'saxophone', 'cello', 'clarinet', 'harp', 'bass guitar', 'organ', 'accordion', 'ukulele', 'harmonica'],
    alias: ['drum', 'sax', 'electric guitar', 'drum kit'],
    wrong: ['Beethoven', 'Mozart', 'opera', 'symphony'],
  },
  {
    hub: 'kg_constellation',
    valid: ['Orion', 'Ursa Major', 'Cassiopeia', 'Scorpius', 'Leo', 'Taurus', 'Gemini', 'Andromeda', 'Cygnus', 'Pegasus', 'Draco', 'Ursa Minor', 'Crux', 'Lyra', 'Aquarius'],
    alias: ['Great Bear', 'Scorpio', 'Southern Cross', 'Little Bear'],
    wrong: ['Sirius', 'Mars', 'Milky Way', 'Big Dipper'],
  },
  {
    hub: 'kg_chess_player',
    valid: ['Magnus Carlsen', 'Garry Kasparov', 'Bobby Fischer', 'Anatoly Karpov', 'Judit Polgár', 'Viswanathan Anand', 'Mikhail Tal', 'José Raúl Capablanca', 'Hikaru Nakamura', 'Fabiano Caruana'],
    alias: ['Carlsen', 'Kasparov', 'Fischer', 'Judit Polgar', 'Capablanca'],
    wrong: ['Albert Einstein', 'Deep Blue', 'Mozart'],
  },
  {
    hub: 'kg_band',
    valid: ['The Beatles', 'Queen', 'The Rolling Stones', 'Led Zeppelin', 'Pink Floyd', 'ABBA', 'Nirvana', 'U2', 'Coldplay', 'Radiohead', 'Metallica', 'AC/DC', 'Oasis', 'The Who', 'BTS'],
    alias: ['Beatles', 'Rolling Stones', 'ACDC', 'Stones'],
    wrong: ['Elvis Presley', 'Michael Jackson', 'Madonna', 'Mozart'],
  },
  {
    hub: 'kg_university',
    valid: ['Harvard University', 'University of Oxford', 'University of Cambridge', 'Stanford University', 'Massachusetts Institute of Technology', 'Yale University', 'Princeton University', 'University of Tokyo', 'ETH Zurich', 'Sorbonne', 'Columbia University', 'University of Chicago'],
    alias: ['Harvard', 'Oxford', 'Cambridge', 'MIT', 'Stanford', 'Yale'],
    wrong: ['Eton College', 'Louvre', 'Oxford Street', 'Silicon Valley'],
  },
  {
    hub: 'kg_footballer',
    valid: ['Lionel Messi', 'Cristiano Ronaldo', 'Pelé', 'Diego Maradona', 'Zinedine Zidane', 'Johan Cruyff', 'David Beckham', 'Kylian Mbappé', 'Ronaldinho', 'Thierry Henry', 'Wayne Rooney', 'Neymar', 'Erling Haaland', 'Franz Beckenbauer', 'Xavi'],
    alias: ['Messi', 'Pele', 'Kylian Mbappe', 'CR7', 'Zidane', 'Xavi Hernández'],
    wrong: ['Michael Jordan', 'LeBron James', 'Roger Federer', 'Usain Bolt'],
  },
  {
    hub: 'kg_basketball_player',
    valid: ['Michael Jordan', 'LeBron James', 'Kobe Bryant', 'Magic Johnson', 'Larry Bird', 'Shaquille O’Neal', 'Stephen Curry', 'Kareem Abdul-Jabbar', 'Tim Duncan', 'Kevin Durant'],
    alias: ['Shaq', 'Jordan', 'Kobe', 'Steph Curry', 'Shaquille O\'Neal'],
    wrong: ['Lionel Messi', 'Tom Brady', 'Roger Federer', 'Usain Bolt'],
  },
  {
    hub: 'kg_sea',
    valid: ['Mediterranean Sea', 'Caribbean Sea', 'North Sea', 'Black Sea', 'Red Sea', 'Baltic Sea', 'Caspian Sea', 'Dead Sea', 'South China Sea', 'Arabian Sea', 'Adriatic Sea', 'Aegean Sea', 'Bering Sea', 'Sea of Japan', 'Irish Sea'],
    alias: ['Mediterranean', 'Caribbean', 'Baltic', 'Adriatic'],
    wrong: ['Pacific Ocean', 'Lake Superior', 'Nile', 'Atlantic Ocean'],
  },
  {
    hub: 'kg_desert',
    valid: ['Sahara', 'Gobi Desert', 'Atacama Desert', 'Kalahari Desert', 'Mojave Desert', 'Arabian Desert', 'Namib', 'Antarctic Desert', 'Great Victoria Desert', 'Sonoran Desert', 'Thar Desert', 'Taklamakan Desert'],
    alias: ['Sahara Desert', 'Gobi', 'Atacama', 'Kalahari', 'Mojave'],
    wrong: ['Amazon rainforest', 'Mount Everest', 'Nile', 'Siberia'],
  },
  {
    hub: 'kg_volcano',
    valid: ['Mount Vesuvius', 'Mount Etna', 'Mount St. Helens', 'Krakatoa', 'Mount Fuji', 'Kilimanjaro', 'Mauna Loa', 'Eyjafjallajökull', 'Mount Pinatubo', 'Stromboli', 'Popocatépetl', 'Kīlauea'],
    alias: ['Vesuvius', 'Etna', 'Mount Saint Helens', 'Eyjafjallajokull', 'Kilauea', 'Popocatepetl'],
    wrong: ['Mount Everest', 'Matterhorn', 'K2', 'Grand Canyon'],
  },
  {
    hub: 'kg_lake',
    valid: ['Lake Victoria', 'Lake Superior', 'Lake Baikal', 'Lake Titicaca', 'Lake Michigan', 'Lake Tanganyika', 'Loch Ness', 'Lake Geneva', 'Lake Como', 'Lake Huron', 'Lake Erie', 'Lake Ontario', 'Lake Malawi', 'Great Salt Lake', 'Lake Tahoe'],
    alias: ['Baikal', 'Titicaca', 'Lac Léman', 'Lake Leman'],
    wrong: ['Nile', 'Mediterranean Sea', 'Pacific Ocean', 'Mount Everest'],
  },
  {
    hub: 'kg_economist',
    valid: ['Adam Smith', 'John Maynard Keynes', 'Karl Marx', 'Milton Friedman', 'Friedrich Hayek', 'David Ricardo', 'Thomas Malthus', 'Paul Krugman', 'Joseph Stiglitz', 'Amartya Sen'],
    alias: ['Keynes', 'Hayek', 'Friedman', 'Friedrich von Hayek'],
    wrong: ['Lionel Messi', 'Bill Gates', 'Mozart', 'Albert Einstein'],
  },
];
