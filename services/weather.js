// OpenWeather – Current Weather + 5-day/3-hour Forecast (darmowy plan)
const API_KEY = process.env.EXPO_PUBLIC_OPENWEATHER_API_KEY;
const CURRENT_URL = 'https://api.openweathermap.org/data/2.5/weather';
const FORECAST_URL = 'https://api.openweathermap.org/data/2.5/forecast';

// Kody OpenWeather: 2xx burza, 3xx mżawka, 5xx deszcz, 6xx śnieg
export function getPrecipitationType(conditionId) {
  if (conditionId >= 600 && conditionId < 700) return 'snow';
  if (conditionId >= 200 && conditionId < 600) return 'rain';
  return null;
}

// Mapowanie kodów pogody na ikony Ionicons
export function getWeatherIconName(conditionId, isNight = false) {
  if (conditionId >= 200 && conditionId < 300) return 'thunderstorm-outline';
  if (conditionId >= 300 && conditionId < 600) return 'rainy-outline';
  if (conditionId >= 600 && conditionId < 700) return 'snow-outline';
  if (conditionId >= 700 && conditionId < 800) return 'cloud-outline';
  if (conditionId === 800) return isNight ? 'moon-outline' : 'sunny-outline';
  if (conditionId === 801 || conditionId === 802) return isNight ? 'cloudy-night-outline' : 'partly-sunny-outline';
  return 'cloud-outline';
}

function parseWeatherResponses(data, fData) {
  const conditionId = data.weather?.[0]?.id ?? 800;

  let hourly = [];
  let minTemp = Math.round(data.main.temp_min);
  let maxTemp = Math.round(data.main.temp_max);

  if (fData) {
    const list = fData.list || [];

    hourly = list.map((item) => {
      const d = new Date(item.dt * 1000);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      const itemCondId = item.weather?.[0]?.id ?? 800;
      const isNightItem = item.sys?.pod === 'n';
      return {
        dt: item.dt,
        time: `${hh}:${mm}`,
        temp: Math.round(item.main.temp),
        pop: Math.round((item.pop ?? 0) * 100),
        icon: getWeatherIconName(itemCondId, isNightItem),
      };
    });

    if (hourly.length > 0) {
      const temps = [Math.round(data.main.temp), ...hourly.map((h) => h.temp)];
      minTemp = Math.min(...temps);
      maxTemp = Math.max(...temps);
    }
  }

  return {
    city: data.name || 'Wybrana lokalizacja',
    temp: Math.round(data.main.temp),
    minTemp,
    maxTemp,
    feelsLike: Math.round(data.main.feels_like),
    humidity: data.main.humidity,
    windSpeed: data.wind?.speed ?? 0,
    description: data.weather?.[0]?.description ?? '',
    conditionId,
    precipitation: getPrecipitationType(conditionId),
    sunrise: data.sys.sunrise * 1000,
    sunset: data.sys.sunset * 1000,
    hourly,
  };
}

export async function fetchWeather(latitude, longitude) {
  if (!API_KEY) {
    throw new Error('Brak EXPO_PUBLIC_OPENWEATHER_API_KEY w pliku .env (po zmianie zrestartuj: npx expo start -c).');
  }

  const query = `lat=${latitude}&lon=${longitude}&units=metric&lang=pl&appid=${API_KEY}`;
  const [currentRes, forecastRes] = await Promise.all([
    fetch(`${CURRENT_URL}?${query}`),
    fetch(`${FORECAST_URL}?${query}&cnt=8`),
  ]);

  if (!currentRes.ok) {
    throw new Error(`OpenWeather zwrócił błąd ${currentRes.status}. Sprawdź klucz API.`);
  }

  const data = await currentRes.json();
  const fData = forecastRes.ok ? await forecastRes.json() : null;
  return parseWeatherResponses(data, fData);
}

export async function fetchWeatherByCity(cityName) {
  if (!API_KEY) {
    throw new Error('Brak EXPO_PUBLIC_OPENWEATHER_API_KEY w pliku .env (po zmianie zrestartuj: npx expo start -c).');
  }

  const q = encodeURIComponent(cityName.trim());
  const query = `q=${q}&units=metric&lang=pl&appid=${API_KEY}`;
  const [currentRes, forecastRes] = await Promise.all([
    fetch(`${CURRENT_URL}?${query}`),
    fetch(`${FORECAST_URL}?${query}&cnt=8`),
  ]);

  if (currentRes.status === 404) {
    throw new Error(`Nie znaleziono miasta "${cityName}". Sprawdź pisownię.`);
  }
  if (!currentRes.ok) {
    throw new Error(`OpenWeather zwrócił błąd ${currentRes.status}.`);
  }

  const data = await currentRes.json();
  const fData = forecastRes.ok ? await forecastRes.json() : null;
  return parseWeatherResponses(data, fData);
}

// Noc = przed wschodem lub po zachodzie słońca
export function isNightNow(weather, now = Date.now()) {
  return now < weather.sunrise || now >= weather.sunset;
}