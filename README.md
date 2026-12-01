# Pogoda + Planner (Expo SDK 58, JavaScript)

## Uruchomienie (3 kroki)
1. Wypakuj ZIP, wejdź do folderu w terminalu: `cd pogoda-planner`
2. Skopiuj `.env.example` jako `.env` (Windows: `copy .env.example .env`, Mac/Linux: `cp .env.example .env`) i wpisz swoje klucze:
   - OpenWeather: https://openweathermap.org/api
   - Gemini: https://aistudio.google.com/apikey
3. Zainstaluj wszystko jedną komendą i uruchom:
   ```bash
   npm run setup
   npm start
   ```
   `npm run setup` instaluje Expo i dobiera zgodne wersje wszystkich paczek (`npx expo install ...`). Zeskanuj kod QR w aplikacji Expo Go.

Po każdej zmianie `.env` uruchom: `npx expo start -c`.

## Tła parku
W `constants/backgrounds.js` podmień 4 adresy URL (zima, wiosna, lato, jesień) na własne zdjęcia. Dopóki są tam placeholdery, widać tylko jednolite tło.

## Klucze a GitHub
- `.gitignore` blokuje `.env` (przepuszcza tylko `.env.example`).
- Przed pierwszym `git add` sprawdź: `git check-ignore -v .env`.
- Jeśli `.env` trafił już do commita: `git rm --cached .env`, commit i wygeneruj klucze od nowa.
- Zmienne `EXPO_PUBLIC_` trafiają do paczki aplikacji – w produkcji używaj własnego backendu.

## Problemy
- Powiadomienia nie działają w Expo Go (Android): `npx expo run:android` (development build).
- Inny model Gemini: ustaw `EXPO_PUBLIC_GEMINI_MODEL` w `.env`.
- Animacje `assets/rain.json` i `assets/snow.json` generuje `scripts/generate-lottie.py`; możesz je zastąpić dowolnymi plikami Lottie o tych samych nazwach.
