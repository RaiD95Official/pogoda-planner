// Google Gemini – REST (generateContent) z automatycznym przełączaniem modeli i fallbackiem
const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

// Sprawdzamy po kolei najbardziej stabilne modele darmowe
const MODELS = [
  process.env.EXPO_PUBLIC_GEMINI_MODEL,
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
].filter(Boolean);

const TIMEOUT_MS = 12000;

// Lokalna inteligentna podpowiedź awaryjna (gdy API Google ma 503 / przeciążenie)
function buildFallbackAdvice(weather) {
  const parts = [];

  if (weather.temp <= 0) {
    parts.push('Załóż ciepłą kurtkę zimową, czapkę i rękawiczki – temperatura spadła poniżej zera.');
  } else if (weather.temp <= 10) {
    parts.push('Ubierz cieplejszą kurtkę lub płaszcz, na zewnątrz jest chłodno.');
  } else if (weather.temp <= 18) {
    parts.push('Wystarczy lekka kurtka przejściowa lub bluza.');
  } else {
    parts.push('Postaw na lekkie, przewiewne ubranie.');
  }

  if (weather.precipitation === 'rain') {
    parts.push('Koniecznie zabierz ze sobą parasol.');
  } else if (weather.precipitation === 'snow') {
    parts.push('Wybierz nieprzemakalne buty z dobrą podeszwą na śnieg.');
  } else if (weather.windSpeed >= 8) {
    parts.push('Wiatr jest dość silny, przyda się coś chroniącego przed podmuchami.');
  }

  return parts.join(' ');
}

async function requestAdvice(model, prompt) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': API_KEY,
      },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      signal: controller.signal,
    });
  } catch (e) {
    const err = new Error(e?.name === 'AbortError' ? 'Przekroczono czas odpowiedzi.' : 'Brak połączenia z siecią.');
    err.retryable = true;
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const raw = await response.text();
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }

  if (!response.ok) {
    const apiMessage = data?.error?.message || '';
    const error = new Error(`Gemini (${response.status}, ${model}): ${apiMessage}`);
    // Próbujemy kolejny model przy 404 (brak modelu), 429 (limit zapytań) oraz 500/503 (przeciążenie)
    error.retryable = [404, 429, 500, 503].includes(response.status);
    throw error;
  }

  const candidate = Array.isArray(data?.candidates) ? data.candidates[0] : null;
  const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
  const text = parts
    .map((p) => (typeof p?.text === 'string' ? p.text : ''))
    .join('')
    .trim();

  if (!text) {
    const err = new Error('Pusta odpowiedź z modelu.');
    err.retryable = true;
    throw err;
  }
  return text;
}

export async function getWeatherAdvice(weather) {
  if (!API_KEY) {
    throw new Error('Brak EXPO_PUBLIC_GEMINI_API_KEY w pliku .env (po zmianie uruchom: npx expo start -c).');
  }

  const precipitationText =
    weather.precipitation === 'rain' ? 'pada deszcz' : weather.precipitation === 'snow' ? 'pada śnieg' : 'brak opadów';

  const prompt =
    `Jesteś asystentem pogodowym w aplikacji mobilnej. Na podstawie danych napisz jedną krótką poradę ` +
    `po polsku (maksymalnie 2 zdania), np. "Weź parasol i załóż kurtkę". Bez wstępów, bez formatowania, bez emotikonów.\n` +
    `Dane: temperatura ${weather.temp}°C, odczuwalna ${weather.feelsLike}°C, ${weather.description}, ` +
    `wiatr ${weather.windSpeed} m/s, wilgotność ${weather.humidity}%, ${precipitationText}.`;

  for (const model of MODELS) {
    try {
      return await requestAdvice(model, prompt);
    } catch (e) {
      if (!e.retryable) throw e;
    }
  }

  // Jeśli wszystkie modele mają chwilowo 503/429, zwracamy lokalną poradę na bazie realnej pogody
  return buildFallbackAdvice(weather);
}