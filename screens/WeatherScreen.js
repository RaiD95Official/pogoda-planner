import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import LottieView from 'lottie-react-native';
import * as Location from 'expo-location';

import { useTheme } from '../theme/ThemeContext';
import { fetchWeather, isNightNow } from '../services/weather';
import { getWeatherAdvice } from '../services/gemini';
import { FALLBACK_COLORS, getBackgroundSeason, getBackgroundUrl } from '../constants/backgrounds';
import { getSeason } from '../utils/date';

// Gdy brak zgody na lokalizację – Warszawa
const FALLBACK_COORDS = { latitude: 52.2297, longitude: 21.0122 };

async function getCoords() {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return FALLBACK_COORDS;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return pos.coords;
  } catch {
    return FALLBACK_COORDS;
  }
}

export default function WeatherScreen() {
  const { colors, isDark, isAuto, setAutoDark, setManualDark, resetToAuto } = useTheme();

  const [weather, setWeather] = useState(null);
  const [advice, setAdvice] = useState('');
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [adviceError, setAdviceError] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAdvice = useCallback(async (w) => {
    setAdviceLoading(true);
    setAdviceError(null);
    try {
      setAdvice(await getWeatherAdvice(w));
    } catch (e) {
      console.warn('Błąd porady AI:', e);
      setAdvice('');
      setAdviceError(e.message);
    } finally {
      setAdviceLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setError(null);
    try {
      const { latitude, longitude } = await getCoords();
      const w = await fetchWeather(latitude, longitude);
      setWeather(w);
      setAutoDark(isNightNow(w)); // tryb jasny/ciemny wg wschodu i zachodu słońca
      loadAdvice(w); // nie blokuje wyświetlenia pogody
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadAdvice, setAutoDark]);

  useEffect(() => {
    load();
  }, [load]);

  // Co minutę sprawdzamy, czy minął wschód/zachód słońca
  useEffect(() => {
    if (!weather) return undefined;
    const timer = setInterval(() => setAutoDark(isNightNow(weather)), 60000);
    return () => clearInterval(timer);
  }, [weather, setAutoDark]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const season = getSeason();
  const backgroundUrl = getBackgroundUrl(season, weather?.precipitation);
  const fallbackColor = FALLBACK_COLORS[getBackgroundSeason(season, weather?.precipitation)];

  return (
    <ImageBackground
      source={{ uri: backgroundUrl }}
      style={[styles.flex, { backgroundColor: fallbackColor }]}
      resizeMode="cover"
      onError={(e) => console.warn('Nie udało się pobrać tła:', backgroundUrl, e?.nativeEvent?.error)}
    >
      {/* Przyciemnienie/rozjaśnienie tła zależnie od trybu */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />

      {/* Animacja opadów nałożona na tło */}
      {weather?.precipitation && (
        <LottieView
          source={weather.precipitation === 'snow' ? require('../assets/snow.json') : require('../assets/rain.json')}
          autoPlay
          loop
          resizeMode="cover"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />}
      >
        {/* Przełącznik trybu jasny/ciemny */}
        <View style={[styles.card, styles.row, { backgroundColor: colors.cardTranslucent }]}>
          <View style={styles.flex}>
            <Text style={[styles.label, { color: colors.text }]}>Tryb ciemny</Text>
            <Text style={[styles.small, { color: colors.subtext }]}>
              {isAuto ? 'Automatycznie (wschód/zachód słońca)' : 'Ustawiony ręcznie'}
            </Text>
          </View>
          {!isAuto && (
            <TouchableOpacity onPress={resetToAuto} style={styles.autoBtn}>
              <Text style={{ color: colors.primary, fontWeight: '600' }}>Auto</Text>
            </TouchableOpacity>
          )}
          <Switch
            value={isDark}
            onValueChange={setManualDark}
            trackColor={{ true: colors.primary, false: colors.muted }}
          />
        </View>

        {loading && <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />}

        {error && (
          <View style={[styles.card, { backgroundColor: colors.cardTranslucent }]}>
            <Text style={[styles.label, { color: colors.danger }]}>Nie udało się pobrać pogody</Text>
            <Text style={[styles.small, { color: colors.subtext }]}>{error}</Text>
            <TouchableOpacity onPress={onRefresh} style={[styles.button, { backgroundColor: colors.primary }]}>
              <Text style={styles.buttonText}>Spróbuj ponownie</Text>
            </TouchableOpacity>
          </View>
        )}

        {weather && (
          <>
            <View style={[styles.card, { backgroundColor: colors.cardTranslucent }]}>
              <Text style={[styles.city, { color: colors.subtext }]}>{weather.city}</Text>
              <Text style={[styles.temp, { color: colors.text }]}>{weather.temp}°C</Text>
              <Text style={[styles.desc, { color: colors.text }]}>{weather.description}</Text>
              <Text style={[styles.small, { color: colors.subtext }]}>
                Odczuwalna {weather.feelsLike}°C · wiatr {weather.windSpeed} m/s · wilgotność {weather.humidity}%
              </Text>
            </View>

            <View style={[styles.card, { backgroundColor: colors.cardTranslucent }]}>
              <Text style={[styles.label, { color: colors.text }]}>Porada AI</Text>
              {adviceLoading && <ActivityIndicator color={colors.primary} style={styles.adviceLoader} />}
              {!!advice && <Text style={[styles.advice, { color: colors.text }]}>{advice}</Text>}
              {!!adviceError && <Text style={[styles.small, { color: colors.danger }]}>{adviceError}</Text>}
              {!adviceLoading && !advice && !adviceError && (
                <Text style={[styles.small, { color: colors.subtext }]}>Brak porady – dotknij przycisku poniżej.</Text>
              )}
              {!adviceLoading && (
                <TouchableOpacity
                  onPress={() => loadAdvice(weather)}
                  style={[styles.button, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.buttonText}>Odśwież poradę</Text>
                </TouchableOpacity>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14 },
  card: { borderRadius: 16, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { fontSize: 16, fontWeight: '700' },
  small: { fontSize: 13, marginTop: 2 },
  autoBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  loader: { marginTop: 24 },
  city: { fontSize: 15, fontWeight: '600' },
  temp: { fontSize: 64, fontWeight: '300', marginVertical: 2 },
  desc: { fontSize: 18, textTransform: 'capitalize', marginBottom: 6 },
  advice: { fontSize: 17, lineHeight: 24, marginTop: 8 },
  adviceLoader: { alignSelf: 'flex-start', marginTop: 8 },
  button: { marginTop: 12, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
});
