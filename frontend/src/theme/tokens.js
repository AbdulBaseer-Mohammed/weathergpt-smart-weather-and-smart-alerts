export const BRAND_TOKENS = {
  name: 'WeatherGPT',
  tagline: 'Weather Smarter. Plan Better. Live Better.',
  colors: {
    primaryGreen: '#21865B',
    darkGreen: '#183A30',
    freshGreen: '#40A875',
    white: '#FFFFFF',
    softMint: '#E9F7EF',
    lightBg: '#F5FAF6',
    skyBlue: '#75C8EA',
    softBlue: '#EAF5FC',
    bodyText: '#30483C',
    secondaryText: '#53675D',
    border: '#DCE9DF',
  },
};

export const WALLPAPER_OPTIONS = [
  { id: 'auto', label: 'Automatic (Live Weather)', description: 'Real-time 3D scene synced to weather telemetry' },
  { id: 'sunny', label: 'Sunny Daylight', description: 'Blue sky, fluffy clouds & green hills' },
  { id: 'summer', label: 'Summer / High Heat', description: 'Warm golden sun & subtle heat haze' },
  { id: 'rainy', label: 'Rainy / Monsoon', description: 'Grey clouds, live-intensity raindrops & wet terrain' },
  { id: 'winter', label: 'Winter / Cool Mist', description: 'Cool blue sky, fog & pale sunlight' },
  { id: 'cloudy', label: 'Cloudy Overcast', description: 'Soft daylight with layered drifting clouds' },
  { id: 'storm', label: 'Storm / Severe Weather', description: 'Dark storm clouds, gusts & lightning' },
  { id: 'night-calm', label: 'Night Calm', description: 'Starry night globe & moonlit horizon' },
];

const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);
const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]);
const CLOUD_CODES = new Set([2, 3]);
const FOG_CODES = new Set([45, 48]);

/**
 * Map real weather telemetry + official warnings into rich 3D visual scene parameters.
 * Never fabricates cyclone alerts from wind speed alone; only official warnings trigger cyclone status.
 */
export function mapWeatherToVisualState(weatherBundle, officialAlerts = [], wallpaperMode = 'auto') {
  const cur = weatherBundle?.current || {};
  const weatherCode = Number(cur.weather_code ?? 0);
  const isDay = cur.is_day ?? true;
  const tempC = typeof cur.temperature_c === 'number' ? cur.temperature_c : 27;
  const feelsLikeC = typeof cur.feels_like_c === 'number' ? cur.feels_like_c : tempC;
  const precipMm = typeof cur.precipitation_mm === 'number' ? cur.precipitation_mm : 0;
  const rainProb = typeof cur.rain_probability === 'number' ? cur.rain_probability : 0;
  const windSpeedKmh = typeof cur.wind_speed_kmh === 'number' ? cur.wind_speed_kmh : 10;
  const windGustsKmh = typeof cur.wind_gusts_kmh === 'number' ? cur.wind_gusts_kmh : windSpeedKmh;
  const cloudCoverPct = typeof cur.cloud_cover_pct === 'number' ? cur.cloud_cover_pct : (CLOUD_CODES.has(weatherCode) ? 70 : 22);

  const activeOfficial = (officialAlerts || []).filter((a) => a && a.is_official && a.is_active !== false);
  const cycloneAlert = activeOfficial.find((a) => {
    const text = `${a.category || ''} ${a.title || ''} ${a.description || ''}`.toLowerCase();
    return text.includes('cyclone') || text.includes('hurricane') || text.includes('typhoon');
  });
  const officialHeatAlert = activeOfficial.find((a) => {
    const text = `${a.category || ''} ${a.title || ''} ${a.description || ''}`.toLowerCase();
    return text.includes('heat') || text.includes('heatwave');
  });
  const officialSevereStorm = activeOfficial.find((a) => {
    const sev = String(a.severity || '').toUpperCase();
    const text = `${a.category || ''} ${a.title || ''}`.toLowerCase();
    return sev === 'SEVERE' && (text.includes('storm') || text.includes('thunder') || text.includes('gale'));
  });

  const rainIntensity =
    precipMm >= 7 || rainProb >= 80 || [65, 67, 82, 95, 96, 99].includes(weatherCode)
      ? 'heavy'
      : precipMm >= 2 || rainProb >= 55 || [63, 81].includes(weatherCode)
      ? 'moderate'
      : 'light';

  let scene = 'sunny';
  const mode = wallpaperMode || 'auto';

  if (mode === 'fresh-green' || mode === 'clear-sky' || mode === 'sunrise' || mode === 'sunny') {
    scene = mode === 'sunrise' || mode === 'sunny' ? 'sunny' : mode;
  } else if (mode === 'summer') {
    scene = 'summer';
  } else if (mode === 'rainy-clouds' || mode === 'rainy') {
    scene = 'rainy';
  } else if (mode === 'winter') {
    scene = 'winter';
  } else if (mode === 'cloudy') {
    scene = 'cloudy';
  } else if (mode === 'storm') {
    scene = 'storm';
  } else if (mode === 'night-calm' || mode === 'night') {
    scene = 'night';
  } else {
    // Automatic real-telemetry weather-to-visual resolution
    const isThunder = weatherCode >= 95;
    const isRain = RAIN_CODES.has(weatherCode) || precipMm >= 0.4 || rainProb >= 65;
    const isSnow = SNOW_CODES.has(weatherCode);
    const isCold = tempC <= 14 || isSnow || (FOG_CODES.has(weatherCode) && tempC <= 20);
    const isHeat = Boolean(officialHeatAlert) || tempC >= 36 || feelsLikeC >= 39;

    if (cycloneAlert || officialSevereStorm || isThunder) {
      scene = 'storm';
    } else if (isRain) {
      scene = 'rainy';
    } else if (isCold) {
      scene = 'winter';
    } else if (!isDay) {
      scene = 'night';
    } else if (isHeat) {
      scene = 'summer';
    } else if (CLOUD_CODES.has(weatherCode) || FOG_CODES.has(weatherCode) || cloudCoverPct >= 55) {
      scene = 'cloudy';
    } else {
      scene = 'sunny';
    }
  }

  const hasSnow =
    scene === 'winter' && (SNOW_CODES.has(weatherCode) || tempC <= 3);

  const cloudDensity =
    scene === 'storm'
      ? 1.0
      : scene === 'rainy'
      ? Math.max(0.75, cloudCoverPct / 100)
      : scene === 'cloudy'
      ? Math.max(0.65, cloudCoverPct / 100)
      : scene === 'winter'
      ? 0.45
      : scene === 'summer'
      ? 0.18
      : Math.max(0.25, Math.min(0.6, cloudCoverPct / 100));

  return {
    scene,
    label: ENVIRONMENT_STYLES[scene]?.label || 'Weather Environment',
    isDay,
    isNight: scene === 'night',
    temperatureC: tempC,
    feelsLikeC,
    rainIntensity,
    precipitationMm: precipMm,
    rainProbability: rainProb,
    windSpeedKmh,
    windGustsKmh,
    cloudCoverPct,
    cloudDensity,
    hasSnow,
    isHeatwave: scene === 'summer' && (tempC >= 39 || Boolean(officialHeatAlert)),
    hasOfficialCycloneWarning: Boolean(cycloneAlert || officialSevereStorm),
    officialCycloneAlert: cycloneAlert || officialSevereStorm || null,
  };
}

export function resolveWeatherEnvironment(
  weatherCodeOrCurrent,
  isDay = true,
  wallpaperMode = 'auto',
  officialAlerts = []
) {
  if (weatherCodeOrCurrent && typeof weatherCodeOrCurrent === 'object') {
    return mapWeatherToVisualState(
      { current: weatherCodeOrCurrent },
      officialAlerts,
      wallpaperMode
    ).scene;
  }
  return mapWeatherToVisualState(
    { current: { weather_code: weatherCodeOrCurrent, is_day: isDay } },
    officialAlerts,
    wallpaperMode
  ).scene;
}

export const ENVIRONMENT_STYLES = {
  sunny: {
    label: 'Sunny Daylight',
    bgGradient: 'linear-gradient(160deg, #DCF2FD 0%, #EFF9F4 48%, #E9F7EF 100%)',
    darkBgGradient: 'linear-gradient(160deg, #0E1F24 0%, #10241D 55%, #0D1917 100%)',
    isDarkSurface: false,
  },
  summer: {
    label: 'Summer & Warm Sun',
    bgGradient: 'linear-gradient(160deg, #FFF7E0 0%, #FDFBF4 50%, #F3FAF4 100%)',
    darkBgGradient: 'linear-gradient(160deg, #251C10 0%, #1A1F19 55%, #111B18 100%)',
    isDarkSurface: false,
  },
  'fresh-green': {
    label: 'Fresh Green',
    bgGradient: '#F5FAF6',
    darkBgGradient: '#0F1F1A',
    isDarkSurface: false,
  },
  'clear-sky': {
    label: 'Clear Sky',
    bgGradient: 'linear-gradient(160deg, #DDF2FC 0%, #EAF5FC 55%, #F5FAF6 100%)',
    darkBgGradient: '#11222C',
    isDarkSurface: false,
  },
  rainy: {
    label: 'Rainy / Monsoon',
    bgGradient: 'linear-gradient(160deg, #DCE8F0 0%, #EAF5FC 55%, #EFF6F2 100%)',
    darkBgGradient: 'linear-gradient(160deg, #101D28 0%, #14242F 55%, #101C20 100%)',
    isDarkSurface: false,
  },
  winter: {
    label: 'Winter / Cool Mist',
    bgGradient: 'linear-gradient(160deg, #E2F1FA 0%, #F0F8FC 52%, #EDF6F2 100%)',
    darkBgGradient: 'linear-gradient(160deg, #12212E 0%, #162833 55%, #122026 100%)',
    isDarkSurface: false,
  },
  cloudy: {
    label: 'Cloudy Daylight',
    bgGradient: 'linear-gradient(160deg, #E7EEF2 0%, #F3F8F6 55%, #EEF5F1 100%)',
    darkBgGradient: 'linear-gradient(160deg, #162024 0%, #15221E 60%, #111A18 100%)',
    isDarkSurface: false,
  },
  storm: {
    label: 'Storm & High Winds',
    bgGradient: 'linear-gradient(160deg, #D5E2EC 0%, #E5EFF6 55%, #ECF3F0 100%)',
    darkBgGradient: 'linear-gradient(160deg, #111827 0%, #192434 60%, #121B22 100%)',
    isDarkSurface: false,
  },
  night: {
    label: 'Night Environment',
    bgGradient: '#1C2642',
    darkBgGradient: '#11182C',
    isDarkSurface: true,
  },
};

export function getGreeting(language = 'en') {
  const hour = new Date().getHours();
  if (language === 'hi') {
    if (hour < 12) return 'सुप्रभात!';
    if (hour < 17) return 'नमस्कार!';
    return 'शुभ संध्या!';
  }
  if (language === 'te') {
    if (hour < 12) return 'శుభోదయం!';
    if (hour < 17) return 'నమస్కారం!';
    return 'శుభ సాయంత్రం!';
  }
  if (hour < 12) return 'GOOD MORNING!';
  if (hour < 17) return 'GOOD AFTERNOON!';
  return 'GOOD EVENING!';
}

export function getSimpleWeatherPhrase(current, language = 'en') {
  if (!current) return '';
  const rain = current.rain_probability ?? 0;
  const temp = current.temperature_c ?? 25;
  const wind = current.wind_speed_kmh ?? 10;

  if (language === 'hi') {
    if (rain >= 60) return 'आज बारिश हो सकती है। बाहर जाते समय छाता साथ रखें।';
    if (rain >= 35) return 'शाम को हल्की बारिश संभव है। तैयारी रखें।';
    if (temp >= 36) return 'दोपहर में गर्मी बढ़ सकती है। बाहर जाते समय पानी साथ रखें।';
    if (wind >= 35) return 'तेज़ हवा चल रही है। बाहर काम करते समय सावधान रहें।';
    return 'आज मौसम साफ़ और आरामदायक है। बाहर के काम आसानी से हो सकते हैं।';
  }

  if (language === 'te') {
    if (rain >= 60) return 'ఈ రోజు వర్షం పడే అవకాశం ఉంది. బయటకు వెళ్లేటప్పుడు గొడుగు తీసుకెళ్లండి.';
    if (rain >= 35) return 'సాయంత్రం తేలికపాటి వర్షం పడవచ్చు. జాగ్రత్తగా ఉండండి.';
    if (temp >= 36) return 'మధ్యాహ్నం ఎండ ఎక్కువగా ఉండవచ్చు. బయటకు వెళ్లేటప్పుడు నీరు తీసుకెళ్లండి.';
    if (wind >= 35) return 'గాలులు బలంగా వీస్తున్నాయి. బయటి పనుల్లో జాగ్రత్తగా ఉండండి.';
    return 'ఈ రోజు వాతావరణం ప్రశాంతంగా ఉంది. మీ పనులకు అనుకూలంగా ఉంటుంది.';
  }

  if (rain >= 60) return 'Rain is likely today. Carry an umbrella when going outside.';
  if (rain >= 35) return 'Rain is possible this evening. Keep an umbrella ready.';
  if (temp >= 36) return 'It may be hot in the afternoon. Carry water when going outside.';
  if (wind >= 35) return 'Strong winds today. Take care while travelling or working outdoors.';
  return 'Today looks calm and comfortable for outdoor work and travel.';
}
