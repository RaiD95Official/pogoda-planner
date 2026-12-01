import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import LottieView from 'lottie-react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../theme/ThemeContext';
import { fetchWeather, getWeatherIconName, isNightNow } from '../services/weather';
import { getWeatherAdvice } from '../services/gemini';
import { FALLBACK_COLORS, getBackgroundSeason, getBackgroundUrl } from '../constants/backgrounds';
import { getSeason } from '../utils/date';

const FALLBACK_COORDS = { latitude: 52.2297, longitude: 21.0122 };
const DAYS_SHORT = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];

function formatCenterDate(date = new Date()) {
  const day = DAYS_SHORT[date.getDay()];
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${day} · ${hh}:${mm}`;
}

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
      setAutoDark(isNightNow(w));
      loadAdvice(w);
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

  const cardBg = isDark ? 'rgba(16, 22, 20, 0.76)' : 'rgba(22, 34, 30, 0.62)';
  const cardBorder = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.24)';
  const aiAccent = isDark ? '#5BC08E' : '#6EE7B7';

  return (
    <ImageBackground
      source={{ uri: backgroundUrl }}
      style={[styles.flex, { backgroundColor: fallbackColor }]}
      resizeMode="cover"
    >
      {/* Przyciemnienie dopasowane do trybu noc/dzień */}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: isDark ? 'rgba(0, 0, 0, 0.48)' : 'rgba(12, 24, 20, 0.24)' },
        ]}
      />

      {/* Animacja deszczu lub śniegu Lottie */}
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FFFFFF" />}
      >
        {/* Górny pasek: pigułka lokalizacji po lewej, przełącznik motywu po prawej */}
        <View style={styles.topRow}>
          <View style={[styles.pill, { backgroundColor: cardBg, borderColor: cardBorder }]}>
            <Ionicons name="navigate" size={13} color={aiAccent} />
            <Text style={styles.pillCity} numberOfLines={1}>
              {weather ? weather.city : 'Lokalizacja...'}
            </Text>
          </View>

          <View style={[styles.pill, styles.modePill, { backgroundColor: cardBg, borderColor: cardBorder }]}>
            <Ionicons name={isDark ? 'moon' : 'sunny'} size={13} color="#FDE68A" />
            <Text style={styles.modeLabel}>{isAuto ? 'Auto' : isDark ? 'Noc' : 'Dzień'}</Text>
            {!isAuto && (
              <TouchableOpacity onPress={resetToAuto} style={styles.resetChip}>
                <Text style={styles.resetText}>Auto</Text>
              </TouchableOpacity>
            )}
            <Switch
              value={isDark}
              onValueChange={setManualDark}
              trackColor={{ true: colors.primary, false: 'rgba(255,255,255,0.3)' }}
              thumbColor="#FFFFFF"
              style={styles.miniSwitch}
            />
          </View>
        </View>

        {loading && <ActivityIndicator size="large" color="#FFFFFF" style={styles.loader} />}

        {error && (
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
            <Text style={styles.errorTitle}>Nie udało się pobrać pogody</Text>
            <Text style={styles.errorSub}>{error}</Text>
            <TouchableOpacity onPress={onRefresh} style={[styles.retryBtn, { backgroundColor: colors.primary }]}>
              <Text style={styles.retryText}>Spróbuj ponownie</Text>
            </TouchableOpacity>
          </View>
        )}

        {weather && (
          <>
            {/* WYŚRODKOWANY HERO BLOCK */}
            <View style={styles.centerHero}>
              <Text style={styles.dateSub}>{formatCenterDate()}</Text>

              <View style={styles.tempRow}>
                <Ionicons
                  name={getWeatherIconName(weather.conditionId, isDark)}
                  size={44}
                  color="#FFFFFF"
                  style={styles.heroIcon}
                />
                <Text style={styles.heroTemp}>{weather.temp}°</Text>
              </View>

              <Text style={styles.heroDesc}>{weather.description}</Text>

              <View style={styles.rangeBadge}>
                <Text style={styles.rangeText}>
                  Max {weather.maxTemp}°  ·  Min {weather.minTemp}°
                </Text>
              </View>
            </View>

            {/* GŁÓWNA KARTA AI (Hero Card z akcentowaną ramką) */}
            <View
              style={[
                styles.aiHeroCard,
                {
                  backgroundColor: isDark ? 'rgba(14, 28, 22, 0.86)' : 'rgba(18, 38, 30, 0.78)',
                  borderColor: aiAccent,
                },
              ]}
            >
              <View style={styles.aiTopBar}>
                <View style={[styles.aiBadge, { backgroundColor: 'rgba(91, 192, 142, 0.22)' }]}>
                  <Ionicons name="sparkles" size={14} color={aiAccent} />
                  <Text style={[styles.aiBadgeText, { color: aiAccent }]}>ASYSTENT UBIORU AI</Text>
                </View>

                {!adviceLoading && (
                  <TouchableOpacity
                    onPress={() => loadAdvice(weather)}
                    style={styles.refreshCircle}
                    hitSlop={10}
                  >
                    <Ionicons name="refresh" size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                )}
              </View>

              {adviceLoading && <ActivityIndicator color={aiAccent} style={styles.aiLoader} />}
              {!!advice && <Text style={styles.aiMainText}>{advice}</Text>}
              {!!adviceError && <Text style={styles.aiError}>{adviceError}</Text>}
              {!adviceLoading && !advice && !adviceError && (
                <Text style={styles.aiMainText}>Odśwież kartę, aby wygenerować poradę na dziś.</Text>
              )}
            </View>

            {/* BENTO GRID: 3 kafelki parametrów obok siebie */}
            <View style={styles.bentoRow}>
              <View style={[styles.bentoTile, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                <Ionicons name="thermometer-outline" size={20} color={aiAccent} />
                <Text style={styles.bentoValue}>{weather.feelsLike}°</Text>
                <Text style={styles.bentoLabel}>Odczuwalna</Text>
              </View>

              <View style={[styles.bentoTile, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                <Ionicons name="speedometer-outline" size={20} color="#93C5FD" />
                <Text style={styles.bentoValue}>{weather.windSpeed} m/s</Text>
                <Text style={styles.bentoLabel}>Wiatr</Text>
              </View>

              <View style={[styles.bentoTile, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                <Ionicons name="water-outline" size={20} color="#67E8F9" />
                <Text style={styles.bentoValue}>{weather.humidity}%</Text>
                <Text style={styles.bentoLabel}>Wilgotność</Text>
              </View>
            </View>

            {/* KOMPAKTOWA PROGNOZA NA NAJBLIŻSZE GODZINY */}
            {weather.hourly?.length > 0 && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                <Text style={styles.sectionHeader}>Najbliższe godziny</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hourlyList}>
                  {weather.hourly.map((h, idx) => (
                    <View key={h.dt} style={styles.hourChip}>
                      <Text style={styles.hourChipTime}>{idx === 0 ? 'Teraz' : h.time}</Text>
                      <Ionicons name={h.icon} size={20} color="#FFFFFF" />
                      <Text style={styles.hourChipTemp}>{h.temp}°</Text>
                      <Text style={styles.hourChipPop}>{h.pop}%</Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 12 : 54,
    paddingHorizontal: 18,
    paddingBottom: 110, // miejsce na pływający pasek zakładek
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
    maxWidth: '52%',
  },
  pillCity: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  modePill: {
    paddingRight: 6,
    paddingVertical: 2,
    maxWidth: '48%',
  },
  modeLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  resetChip: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  resetText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  miniSwitch: {
    transform: [{ scaleX: 0.78 }, { scaleY: 0.78 }],
  },
  loader: {
    marginTop: 70,
  },
  centerHero: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  dateSub: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  tempRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 8,
  },
  heroIcon: {
    marginTop: 6,
  },
  heroTemp: {
    color: '#FFFFFF',
    fontSize: 82,
    fontWeight: '300',
    lineHeight: 90,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  heroDesc: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '600',
    textTransform: 'capitalize',
    marginTop: 2,
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  rangeBadge: {
    marginTop: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
  },
  rangeText: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 13,
    fontWeight: '600',
  },
  aiHeroCard: {
    borderRadius: 22,
    padding: 18,
    borderWidth: 1.5,
  },
  aiTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 6,
  },
  aiBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  refreshCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiMainText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 24,
  },
  aiError: {
    color: '#FCA5A5',
    fontSize: 13,
    lineHeight: 18,
  },
  aiLoader: {
    alignSelf: 'flex-start',
    marginVertical: 8,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  bentoTile: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
  },
  bentoValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },
  bentoLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    fontWeight: '500',
  },
  card: {
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
  },
  sectionHeader: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  hourlyList: {
    flexDirection: 'row',
    gap: 10,
  },
  hourChip: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 6,
    minWidth: 62,
  },
  hourChipTime: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontWeight: '600',
  },
  hourChipTemp: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  hourChipPop: {
    color: '#7DD3FC',
    fontSize: 10,
    fontWeight: '600',
  },
  errorTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  errorSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    marginTop: 4,
  },
  retryBtn: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});