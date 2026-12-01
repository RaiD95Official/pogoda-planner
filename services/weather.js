// OpenWeather – Current Weather Data (REST, darmowy plan)
const API_KEY = process.env.EXPO_PUBLIC_OPENWEATHER_API_KEY;
const BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';

// Kody OpenWeather: 2xx burza, 3xx mżawka, 5xx deszcz, 6xx śnieg
export function getPrecipitationType(conditionId) {
  if (conditionId >= 600 && conditionId < 700) return 'snow';
  if (conditionId >= 200 && conditionId < 600) return 'rain';
  return null;
}

export async function fetchWeather(latitude, longitude) {
  if (!API_KEY) {
    throw new Error('Brak EXPO_PUBLIC_OPENWEATHER_API_KEY w pliku .env (po zmianie zrestartuj: npx expo start -c).');
  }

  const url = `${BASE_URL}?lat=${latitude}&lon=${longitude}&units=metric&lang=pl&appid=${API_KEY}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`OpenWeather zwrócił błąd ${response.status}. Sprawdź klucz API.`);
  }

  const data = await response.json();
  const conditionId = data.weather?.[0]?.id ?? 800;

  return {
    city: data.name || 'Twoja lokalizacja',
    temp: Math.round(data.main.temp),
    feelsLike: Math.round(data.main.feels_like),
    humidity: data.main.humidity,
    windSpeed: data.wind?.speed ?? 0,
    description: data.weather?.[0]?.description ?? '',
    conditionId,
    precipitation: getPrecipitationType(conditionId), // 'rain' | 'snow' | null
    sunrise: data.sys.sunrise * 1000, // UTC w ms – można porównywać z Date.now()
    sunset: data.sys.sunset * 1000,
  };
}

// Noc = przed wschodem lub po zachodzie słońca
export function isNightNow(weather, now = Date.now()) {
  return now < weather.sunrise || now >= weather.sunset;
}
