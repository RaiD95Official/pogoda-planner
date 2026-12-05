# 🌦️ Pogoda & Planner AI

Mobilna aplikacja asystenta pogodowo-organizacyjnego stworzona w **React Native (Expo)** w ramach przedmiotu *Projektowanie aplikacji mobilnych*. Łączy prognozę pogody w czasie rzeczywistym, rekomendacje ubioru generowane przez sztuczną inteligencję (**Google Gemini**) oraz rozbudowany planer dnia z kalendarzem, listą zakupów i lokalnymi powiadomieniami[cite: 2, 5].

---

## ✨ Główne funkcjonalności

### 1. Ekran Pogody i Asystenta AI (`WeatherScreen`)
* **Lokalizacja GPS oraz wybór własnego miasta:** Automatyczne pobieranie współrzędnych (`expo-location`) z możliwością wyszukania i zapisania dowolnego miasta na świecie (`AsyncStorage`)[cite: 2, 5].
* **Dane pogodowe na żywo:** Temperatura aktualna, odczuwalna, min/max, wilgotność, prędkość wiatru oraz prognoza godzinowa z **OpenWeather API**[cite: 2, 5].
* **Asystent Ubioru AI:** Integracja z **Google Gemini API** generująca zwięzłą, praktyczną poradę dopasowaną do aktualnych warunków atmosferycznych[cite: 2, 5].
* **Dynamiczna oprawa wizualna:** Zmienne tła (`ImageBackground`) zależne od pory roku i opadów, zapętlone animacje deszczu i śniegu (`lottie-react-native`) oraz automatyczny tryb ciemny po zachodzie słońca (z możliwością ręcznego przełączenia).

### 2. Planer Dnia i Poranna Lista Zakupów (`PlannerScreen`)
* **Interaktywny kalendarz:** Wybór daty z oznaczonymi dniami zawierającymi zadania (`react-native-calendars`)[cite: 2, 5].
* **Powiadomienia z wyprzedzeniem:** Planowanie lokalnych powiadomień (`expo-notifications`) na wybraną godzinę lub *15 / 30 / 60 minut przed* wydarzeniem[cite: 2, 5].
* **Poranna lista zakupów:** Osobna zakładka z cyklicznym, codziennym przypomnieniem o wybranej porannej godzinie (`DAILY` trigger) oraz licznikiem brakujących produktów.
* **Obsługa gestów i trwały zapis:** Szybkie oznaczanie (`onPress`), menu kontekstowe pod długim przytrzymaniem (`onLongPress`: duplikowanie zadania na jutro, test powiadomienia) oraz pełna persystencja danych w pamięci urządzenia (`AsyncStorage`)[cite: 2, 5].

### 3. Panel Administratora / Centrum QA (`AdminScreen`)
* **Autoryzacja oparta o zmienne środowiskowe:** Dostęp zabezpieczony ekranem logowania weryfikującym poświadczenia z `.env` (bez przechowywania haseł w kodzie źródłowym).
* **Symulator pogody i pór roku:** Możliwość wymuszenia dowolnego scenariusza na potrzeby testów i prezentacji (ulewa, śnieżyca, wichura, słoneczny dzień oraz 4 pory roku) bez oczekiwania na zmianę aury za oknem.
* **Diagnostyka i testy powiadomień:** Podgląd liczby zapisanych zadań, produktów i zaplanowanych alarmów oraz wyzwalanie testowych alertów push z 3-sekundowym opóźnieniem[cite: 2].

---

## 🛠️ Wykorzystane technologie i realizacja wymagań sylabusa

| Obszar | Wykorzystane biblioteki / API | Zastosowanie w projekcie |
| :--- | :--- | :--- |
| **Framework & UI** | `React Native`, `Expo SDK`, `@expo/vector-icons` | Natywny interfejs użytkownika i spójny system motywów (Jasny / Ciemny) |
| **Nawigacja** | `@react-navigation/native`, `@react-navigation/bottom-tabs` | Dolny pasek nawigacji pomiędzy ekranami *Pogoda*, *Planner* oraz *Panel Admina* |
| **Usługi sieciowe (REST)** | `OpenWeather REST API`, `Google Gemini API` | Pobieranie prognozy pogody oraz generowanie porad AI |
| **Grafika i animacja** | `lottie-react-native`, `ImageBackground` | Animacje cząsteczkowe opadów oraz dynamiczne tła pór roku |
| **Gesty i alarmy** | `expo-notifications`, `Pressable` (`onPress`, `onLongPress`), `DateTimePicker` | Lokalne harmonogramy powiadomień, alerty cykliczne i obsługa gestów |
| **Lokalizacja i pamięć** | `expo-location`, `@react-native-async-storage/async-storage` | Pobieranie współrzędnych GPS oraz lokalny zapis zadań, zakupów i miasta |

---

## 📂 Struktura projektu

```text
pogoda-planner/
├── assets/                  # Animacje Lottie (rain.json, snow.json) oraz ikony aplikacji
├── constants/
│   └── backgrounds.js       # Konfiguracja teł dla pór roku i warunków pogodowych
├── context/
│   └── AdminContext.js      # Globalny stan sesji administratora oraz symulatora pogody/pór roku
├── screens/
│   ├── WeatherScreen.js     # Ekran główny pogody, wyboru lokalizacji oraz porady AI
│   ├── PlannerScreen.js     # Kalendarz zadań oraz poranna lista zakupów z powiadomieniami
│   └── AdminScreen.js       # Ekran logowania i panel diagnostyczny QA
├── services/
│   ├── weather.js           # Komunikacja z OpenWeather API (GPS oraz wyszukiwanie po nazwie miasta)
│   └── gemini.js            # Komunikacja z Google Gemini API
├── theme/
│   └── ThemeContext.js      # Zarządzanie motywem dziennym i nocnym (Auto / Manual)
├── utils/
│   └── date.js              # Funkcje pomocnicze do formatowania dat, godzin i pór roku
├── App.js                   # Główny kontener aplikacji i konfiguracja nawigacji
├── .env.example             # Bezpieczny szablon zmiennych środowiskowych
└── package.json             # Zależności i skrypty projektu
```

---

## 🔐 Bezpieczeństwo i konfiguracja środowiska

Klucze API oraz poświadczenia panelu administratora są całkowicie odizolowane od kodu źródłowego przy użyciu pliku `.env`, który jest wykluczony z repozytorium przez `.gitignore`[cite: 2].

1. Utwórz w głównym katalogu plik `.env` na wzór `.env.example`:
   ```env
   EXPO_PUBLIC_OPENWEATHER_API_KEY=twoj_klucz_openweather
   EXPO_PUBLIC_GEMINI_API_KEY=twoj_klucz_gemini
   EXPO_PUBLIC_ADMIN_ID=twoje_id_admina
   EXPO_PUBLIC_ADMIN_PASS=twoje_haslo_admina
   ```
2. Po każdej modyfikacji pliku `.env` uruchom serwer z czyszczeniem pamięci podręcznej (`-c`), aby Expo wczytało nowe zmienne.

---

## 🚀 Instalacja i uruchomienie lokalne

1. **Sklonuj repozytorium i zainstaluj zależności:**
   ```bash
   git clone [https://github.com/RaiD95Official/pogoda-planner.git](https://github.com/RaiD95Official/pogoda-planner.git)
   cd pogoda-planner
   npm install
   ```

2. **Skonfiguruj plik `.env`** zgodnie z sekcją powyżej.

3. **Uruchom serwer deweloperski Expo:**
   ```bash
   npx expo start -c
   ```
   Zeskanuj wyświetlony kod QR w aplikacji **Expo Go** (Android) lub aparatem systemowym (iOS)[cite: 8].

---

## 👥 Autorzy projektu

* **[Twoje Imię i Nazwisko]** – Architektura aplikacji, integracja OpenWeather & Gemini AI, moduł Planera i Listy Zakupów, Panel Administratora (QA)[cite: 2, 5]
* *(Opcjonalnie: Imię i Nazwisko drugiego członka zespołu – zakres prac)*
