export const BRAND_TOKENS = {
  name: 'WeatherGPT',
  tagline: 'Weather Made Simple. Life Made Smarter.',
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
  { id: 'auto', label: 'Automatic (Live Weather)', description: 'Adapts subtly to current sky & time' },
  { id: 'fresh-green', label: 'Fresh Green', description: 'Crisp mint & botanical white' },
  { id: 'clear-sky', label: 'Clear Sky', description: 'Airy sky blue & sunlight' },
  { id: 'sunrise', label: 'Sunrise', description: 'Warm mint & soft daylight' },
  { id: 'rainy-clouds', label: 'Rainy Clouds', description: 'Soft blue rain atmosphere' },
  { id: 'night-calm', label: 'Night Calm', description: 'Calm moon & starry sky' },
];

export function resolveWeatherEnvironment(weatherCode, isDay = true, wallpaperMode = 'auto') {
  if (wallpaperMode === 'fresh-green' || wallpaperMode === 'clear-sky' || wallpaperMode === 'sunrise') {
    return wallpaperMode === 'sunrise' ? 'sunny' : wallpaperMode;
  }
  if (wallpaperMode === 'rainy-clouds') return 'rainy';
  if (wallpaperMode === 'night-calm') return 'night';

  if (!isDay) return 'night';
  if (weatherCode >= 95) return 'storm';
  if ((weatherCode >= 51 && weatherCode <= 67) || (weatherCode >= 80 && weatherCode <= 82)) return 'rainy';
  if (weatherCode === 2 || weatherCode === 3 || weatherCode === 45 || weatherCode === 48) return 'cloudy';
  return 'sunny';
}

export const ENVIRONMENT_STYLES = {
  sunny: {
    label: 'Sunny Environment',
    bgGradient: '#F5FAF6',
    darkBgGradient: '#0F1F1A',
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
    bgGradient: '#EAF5FC',
    darkBgGradient: '#11222C',
    isDarkSurface: false,
  },
  rainy: {
    label: 'Rainy Environment',
    bgGradient: '#EAF5FC',
    darkBgGradient: '#11222C',
    isDarkSurface: false,
  },
  cloudy: {
    label: 'Cloudy Environment',
    bgGradient: '#F5FAF6',
    darkBgGradient: '#15201D',
    isDarkSurface: false,
  },
  storm: {
    label: 'Storm Environment',
    bgGradient: '#EAF5FC',
    darkBgGradient: '#161F2D',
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
