// Google Gemini – REST (generateContent)
const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

// Modele Google są co jakiś czas wycofywane, więc próbujemy po kolei kilku.
// Własny model możesz ustawić w .env (EXPO_PUBLIC_GEMINI_MODEL) – będzie sprawdzony jako pierwszy.
const MODELS = [
  process.env.EXPO_PUBLIC_GEMINI_MODEL,
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
].filter(Boolean);

const TIMEOUT_MS = 20000;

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
    throw new Error(
      e && e.name === 'AbortError' ? 'Gemini nie odpowiada (przekroczono czas).' : 'Brak połączenia z Gemini.'
    );
  } finally {
    clearTimeout(timer);
  }

  // Czytamy jako tekst i parsujemy sami – dzięki temu zawsze widać prawdziwy komunikat błędu
  const raw = await response.text();
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    data = null;
  }

  if (!response.ok) {
    const apiMessage = data && data.error && data.error.message;
    const error = new Error(`Gemini (${response.status}, ${model}): ${apiMessage || 'sprawdź klucz API'}`);
    error.modelUnavailable = response.status === 404; // model wycofany → spróbujemy następnego
    throw error;
  }

  const candidate = data && Array.isArray(data.candidates) ? data.candidates[0] : null;
  const parts = candidate && candidate.content && Array.isArray(candidate.content.parts) ? candidate.content.parts : [];
  const text = parts
    .map((p) => (p && typeof p.text === 'string' ? p.text : ''))
    .join('')
    .trim();

  if (!text) {
    const reason = (data && data.promptFeedback && data.promptFeedback.blockReason) || (candidate && candidate.finishReason);
    throw new Error(`Gemini nie zwrócił tekstu${reason ? ` (${reason})` : ''}.`);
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

  let lastError = null;
  for (const model of MODELS) {
    try {
      return await requestAdvice(model, prompt);
    } catch (e) {
      lastError = e;
      if (!e.modelUnavailable) throw e; // inny błąd (klucz, sieć) – nie ma sensu próbować dalej
    }
  }
  throw lastError;
}
