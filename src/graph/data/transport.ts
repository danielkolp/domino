import { topicPack } from './topic-pack';

export default topicPack('transport', [
  ['Aircraft and flight', 'aircraft or type of aircraft', [
    [['Concorde', 5, 'BAC Concorde'], ['Supersonic flight', 4, 'Supersonic|Mach 1'], 'What type of flight, defined by exceeding the speed of sound, set Concorde apart from most airliners?', 'Concorde carried passengers at supersonic speed.', 'Which Anglo-French passenger airliner regularly flew at supersonic speed?'],
    [['Wright Flyer', 5, 'Flyer I|Kitty Hawk Flyer'], ['Kitty Hawk', 4, 'Kill Devil Hills'], 'The Wright Flyer first flew in 1903 near which North Carolina town?', 'The flights took place at Kill Devil Hills, near Kitty Hawk.'],
    [['Spirit of St. Louis', 4, 'Spirit of Saint Louis'], ['Charles Lindbergh', 4, 'Lindbergh'], 'Who piloted the Spirit of St. Louis solo across the Atlantic in 1927?', 'Charles Lindbergh flew from Long Island to Paris without stopping.'],
    [['Hot-air balloon', 5, 'Hot air balloon'], ['Buoyancy', 5], 'What upward force lets a hot-air balloon rise?', 'Warm air inside the envelope is less dense than the surrounding air, creating buoyancy.'],
    [['Helicopter', 5], ['Tail rotor', 4, 'Antitorque rotor|Anti-torque rotor'], 'On a conventional single-main-rotor helicopter, what smaller rotor counters the main rotor’s torque?', 'The tail rotor produces a sideways thrust that counters torque.'],
    [['Glider', 4, 'Sailplane'], ['Thermal', 4, 'Thermals'], 'What rising column of warm air can a glider circle to gain altitude?', 'A glider can climb while circling in a thermal.'],
    [['Boeing 747', 5, '747|Jumbo Jet'], ['Upper deck', 4], 'What feature inside the Boeing 747’s distinctive hump originally housed a passenger lounge on some early aircraft?', 'The 747’s upper deck sits above the forward part of the main deck.'],
    [['Hindenburg', 5, 'LZ 129|LZ 129 Hindenburg'], ['Hydrogen', 5], 'Which gas provided lift for the airship Hindenburg?', 'The Hindenburg used hydrogen as its lifting gas.'],
  ]],
  ['Rail travel', 'train or railway system', [
    [['Shinkansen', 5, 'Bullet train|Japanese bullet train'], '@japan', 'In which country did the Shinkansen high-speed railway open in 1964?', 'The first Shinkansen connected Tokyo and Shin-Osaka in Japan.'],
    [['Eurostar', 5], ['Channel Tunnel', 5, 'Chunnel|Eurotunnel'], 'Which tunnel does Eurostar take between Britain and continental Europe?', 'Eurostar trains cross beneath the English Channel through the Channel Tunnel.', 'What passenger train service started carrying travelers from London to Paris through the Channel Tunnel in 1994?'],
    [['Orient Express', 5], '@istanbul', 'Which city long known as Constantinople became the eastern terminus of the classic Orient Express route?', 'The historic Orient Express eventually ran to Constantinople, now Istanbul.'],
    [['Trans-Siberian Railway', 5, 'Trans Siberian|Trans-Siberian Railroad'], ['Vladivostok', 4], 'What Pacific port is the eastern terminus of the main Trans-Siberian Railway from Moscow?', 'The main route reaches the Pacific at Vladivostok.'],
    [['Transrapid', 3], ['Magnetic levitation', 4, 'Maglev'], 'What technology suspends Germany’s Transrapid trains above their guideway?', 'Transrapid is a magnetic levitation system.'],
    [['Rack railway', 3, 'Cog railway'], ['Toothed rack', 3, 'Rack|Rack rail'], 'What toothed rail engages with a cog on a rack railway?', 'The rack lets a cog railway climb steeper grades than ordinary friction-powered trains.'],
    [['Funicular', 4, 'Funicular railway'], ['Counterbalance', 3, 'Counterweight'], 'In a two-car funicular, what role does the descending car play for the ascending one?', 'The cars are linked by a cable and act as counterbalances.'],
    [['TGV', 5, 'Train à Grande Vitesse'], '@france', 'Which country introduced TGV passenger service in 1981?', 'The first commercial TGV service linked Paris and Lyon in France.'],
  ]],
  ['Sailing and seafaring', 'sailing or seafaring term', [
    [['Catamaran', 4], ['Twin hulls', 4, 'Two hulls|Double hull'], 'What hull arrangement distinguishes a catamaran from a monohull?', 'A catamaran has two parallel hulls.', 'What type of boat has two parallel hulls and gives its Tamil-derived name to a class of sailing craft?'],
    [['Starboard', 4], ['Right', 5, 'Right side'], 'When facing the bow, which side of a vessel is starboard?', 'Starboard is the right-hand side when facing forward.'],
    [['Port side', 4, 'Port'], ['Left', 5, 'Left side'], 'When facing the bow, which side of a vessel is port?', 'Port is the left-hand side when facing forward.'],
    [['Sextant', 4], ['Horizon', 5], 'What reference line does a marine sextant commonly use when taking the altitude of a star?', 'A marine sextant measures the angle between the star and the horizon.'],
    [['Keel', 4], ['Hull', 4], 'Which main watertight body of a boat sits above its keel?', 'The keel runs along the bottom of the hull.'],
    [['Rudder', 5], ['Stern', 4], 'At which end of a conventional ship is the rudder usually mounted?', 'A conventional rudder is near the stern.'],
    [['Bow', 5], 'Stern', 'What is the opposite end of a vessel from the bow called?', 'The bow is forward and the stern is aft.', 'What is the opposite end of a vessel from its stern called?'],
    [['Schooner', 4], ['Fore-and-aft sails', 3, 'Fore and aft rig'], 'What sail orientation characterizes a schooner’s main rig?', 'A schooner is predominantly rigged with its sails along the vessel rather than across it.'],
  ]],
  ['Road vehicles', 'road vehicle or type of road vehicle', [
    [['Ford Model T', 5, 'Model T|Tin Lizzie'], '@ford', 'Which company built the Model T?', 'Ford produced the Model T from 1908 to 1927.'],
    [['Volkswagen Beetle', 5, 'VW Beetle|Volkswagen Type 1'], ['Air cooling', 4, 'Air cooled'], 'What type of engine cooling did the classic Volkswagen Beetle use instead of a liquid radiator?', 'The original Beetle used an air-cooled engine.'],
    [['Toyota Prius', 5, 'Prius'], ['Hybrid', 5, 'Hybrid electric|Hybrid car'], 'What type of powertrain combines a gasoline engine and electric motor in a Toyota Prius?', 'The Prius is a hybrid that uses both an engine and electric drive.'],
    [['Trolleybus', 4, 'Trackless trolley'], ['Overhead wires', 4, 'Overhead lines|Trolley wires'], 'What suspended system supplies electricity to a traditional trolleybus?', 'Collectors on the bus draw power from overhead wires.'],
    [['Tandem bicycle', 4, 'Tandem'], ['Two riders', 4, 'Two|2'], 'How many riders is a standard tandem bicycle built for?', 'A standard tandem has places for two riders, one behind the other.'],
    [['Penny-farthing', 4, 'Penny farthing|High wheel bicycle'], ['Front wheel', 5], 'Which wheel on a penny-farthing is the much larger one?', 'The rider directly pedals the large front wheel.'],
  ]],
]);
