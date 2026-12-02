import { topicPack } from './topic-pack';

export default topicPack('weather', [
  ['Weather instruments', 'weather instrument', [
    [['Anemometer', 4], ['Wind speed', 5], 'What quantity does an anemometer measure?', 'An anemometer measures how fast the air is moving.', 'What instrument uses spinning cups or ultrasonic sensors to measure wind speed?'],
    [['Barometer', 5], ['Air pressure', 5, 'Atmospheric pressure|Barometric pressure'], 'What atmospheric quantity does a barometer measure?', 'Barometers measure atmospheric pressure.', 'What instrument measures atmospheric pressure?'],
    [['Hygrometer', 4], ['Humidity', 5, 'Relative humidity'], 'What atmospheric quantity does a hygrometer measure?', 'A hygrometer measures moisture in the air.', 'What is the general name for an instrument that measures humidity?'],
    [['Rain gauge', 5, 'Pluviometer'], ['Rainfall', 5, 'Rain|Precipitation'], 'What does a standard rain gauge collect and measure?', 'A rain gauge measures the amount of liquid precipitation.'],
    [['Wind vane', 5, 'Weather vane|Weathervane|Weathercock'], ['Wind direction', 5], 'Which quantity does a weather vane indicate?', 'A weather vane indicates the direction the wind blows from.'],
    [['Thermometer', 5], ['Temperature', 5, 'Air temperature'], 'What physical quantity does a thermometer measure?', 'Air temperature is measured with a thermometer.'],
    [['Ceilometer', 3], ['Cloud base', 4, 'Cloud ceiling|Cloud base height'], 'What height does a ceilometer report when its laser pulse hits an overhead cloud?', 'A ceilometer measures the height of a cloud’s base.'],
    [['Radiosonde', 3], ['Weather balloon', 4], 'What usually carries a radiosonde into the atmosphere?', 'A weather balloon lifts the instrument through the atmosphere.'],
  ]],
  ['Cloud families', 'cloud genus', [
    [['Cirrus', 4], ['Ice crystals', 5, 'Ice crystal|Ice'], 'What tiny frozen particles compose high, wispy cirrus clouds?', 'Cirrus clouds form high enough that their particles are ice crystals.'],
    [['Cumulonimbus', 4], ['Thunderstorm', 5, 'Thunderstorms'], 'What kind of storm is associated with a cumulonimbus cloud?', 'Cumulonimbus clouds can produce thunderstorms.', 'Which towering cloud genus is associated with thunderstorms?'],
    [['Stratus', 4], ['Fog', 5, 'Mist'], 'What do we call a cloud-like layer of tiny water droplets in contact with the ground that reduces visibility below 1 km?', 'Fog is a layer of suspended water droplets at ground level.'],
    [['Cumulus', 4], ['Cloud base', 4, 'Cloud ceiling|Cloud base height'], 'Which part of a fair-weather cumulus cloud is characteristically flat?', 'The cloud base often appears flat because condensation begins at a similar altitude.'],
    [['Nimbostratus', 3], 'Rainfall', 'What kind of liquid precipitation is often steady and widespread beneath nimbostratus?', 'Nimbostratus commonly produces steady rain or, in sufficiently cold conditions, snow.'],
    [['Cirrostratus', 3], ['Halo', 4, '22-degree halo'], 'What ring-shaped feature around the Sun or Moon can reveal a thin sheet of cirrostratus?', 'Ice crystals in cirrostratus can refract light into a halo.'],
  ]],
  ['Storms and precipitation', 'weather phenomenon', [
    [['Hurricane', 5, 'Tropical cyclone|Typhoon'], ['Eye', 5, 'Eye of the storm'], 'What is the relatively calm center of a mature hurricane called?', 'The eye is surrounded by the strongest winds in the eyewall.'],
    [['Hail', 5, 'Hailstones'], ['Updraft', 4], 'What upward-moving current keeps hailstones aloft as layers of ice build up?', 'Thunderstorm updrafts suspend hail while it grows.'],
    [['Thunder', 5], ['Lightning', 5], 'Which electrical event heats the air so rapidly that it produces thunder?', 'Rapid expansion of air heated by lightning creates thunder.', 'What sound is produced when lightning rapidly heats the surrounding air?'],
    [['Freezing rain', 4], ['Glaze ice', 3, 'Glaze'], 'What smooth ice coating forms when freezing rain hits exposed surfaces?', 'Supercooled droplets freeze on contact, forming a glaze.'],
    [['Blizzard', 5], ['Snow', 5], 'What form of frozen precipitation can fall or blow across the ground during a blizzard?', 'A blizzard combines strong winds with falling or blowing snow.'],
    [['Tornado', 5, 'Twister'], ['Enhanced Fujita scale', 4, 'EF scale|Enhanced Fujita'], 'What scale has rated tornadoes by damage in the United States since 2007?', 'The Enhanced Fujita scale assigns a rating from EF0 to EF5.'],
    [['Virga', 3], ['Evaporation', 5], 'What process turns falling liquid raindrops into vapor before they reach the ground in liquid virga?', 'Liquid virga can disappear through evaporation into dry air.'],
    [['Snow', 5], 'Ice crystals', 'What frozen particles are the building blocks of snowflakes?', 'A snowflake may be one ice crystal or several clustered together.'],
  ]],
  ['Forecasting terms', 'weather forecasting term', [
    [['Isobar', 4], 'Air pressure', 'What quantity has the same value at every point along an isobar on a weather map?', 'Isobars join points of equal pressure.'],
    [['Isotherm', 4], 'Temperature', 'What quantity has the same value at every point along an isotherm?', 'Isotherms join points of equal temperature.'],
    [['Dew point', 4, 'Dewpoint'], 'Temperature', 'What kind of physical quantity is dew point expressed as?', 'The dew point is the temperature at which the air becomes saturated when cooled at constant pressure and moisture.'],
    [['Cold front', 5], ['Blue triangles', 4, 'Triangles|Blue triangle'], 'What blue symbols point in the direction a cold front is moving on a standard US weather map?', 'Blue triangles indicate the direction of motion of a cold front.'],
    [['Warm front', 5], ['Red semicircles', 4, 'Semicircles|Red half circles'], 'What red symbols point in the direction a warm front is moving on a standard US weather map?', 'Red semicircles indicate the direction of motion of a warm front.'],
    [['Heat index', 4], 'Humidity', 'What moisture measurement is combined with air temperature to calculate the heat index?', 'The heat index uses air temperature and relative humidity.'],
    [['Wind chill', 5], 'Wind speed', 'What wind measurement is combined with air temperature to estimate wind chill?', 'Wind chill accounts for how quickly moving air removes heat from exposed skin.'],
  ]],
]);
