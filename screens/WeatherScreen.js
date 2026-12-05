import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import LottieView from 'lottie-react-native';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../theme/ThemeContext';
import { useAdmin } from '../context/AdminContext';
import { fetchWeather, fetchWeatherByCity, getWeatherIconName, isNightNow } from '../services/weather';
import { getWeatherAdvice } from '../services/gemini';
import { FALLBACK_COLORS, getBackgroundSeason, getBackgroundUrl } from '../constants/backgrounds';
import { getSeason } from '../utils/date';

const FALLBACK_COORDS = { latitude: 52.2297, longitude: 21.0122 };
const CUSTOM_CITY_KEY = 'weather_custom_city_v1';
const QUICK_CITIES = ['Poznań', 'Warszawa', 'Zakopane', 'Gdańsk', 'Reykjavik'];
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
  const { simulatedWeather, simulatedSeason, setActivePreset } = useAdmin();

  const [weather, setWeather] = useState(null);
  const [customCity, setCustomCity] = useState(null);
  const [cityLoaded, setCityLoaded] = useState(false);

  // Modal wyboru lokalizacji
  const [locationModal, setLocationModal] = useState(false);
  const [cityInput, setCityInput] = useState('');
  const [searchingCity, setSearchingCity] = useState(false);

  const [advice, setAdvice] = useState('');
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [adviceError, setAdviceError] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const activeWeather = simulatedWeather || weather;

  // Wczytanie zapisanego miasta z pamięci telefonu
  useEffect(() => {
    AsyncStorage.getItem(CUSTOM_CITY_KEY)
      .then((saved) => {
        if (saved) setCustomCity(saved);
      })
      .catch(() => {})
      .finally(() => setCityLoaded(true));
  }, []);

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

  const load = useCallback(async (cityOverride) => {
    setError(null);
    try {
      const targetCity = cityOverride !== undefined ? cityOverride : customCity;
      let w;
      if (targetCity) {
        w = await fetchWeatherByCity(targetCity);
      } else {
        const { latitude, longitude } = await getCoords();
        w = await fetchWeather(latitude, longitude);
      }
      setWeather(w);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [customCity]);

  useEffect(() => {
    if (cityLoaded) {
      load();
    }
  }, [cityLoaded, load]);

  useEffect(() => {
    if (simulatedWeather) {
      setAutoDark(Boolean(simulatedWeather.isNight));
      loadAdvice(simulatedWeather);
    } else if (weather) {
      setAutoDark(isNightNow(weather));
      loadAdvice(weather);
    }
  }, [simulatedWeather, weather, setAutoDark, loadAdvice]);

  useEffect(() => {
    if (!weather || simulatedWeather) return undefined;
    const timer = setInterval(() => setAutoDark(isNightNow(weather)), 60000);
    return () => clearInterval(timer);
  }, [weather, simulatedWeather, setAutoDark]);

  const handleSelectCustomCity = async (nameToSet) => {
    const trimmed = nameToSet.trim();
    if (!trimmed) return;

    setSearchingCity(true);
    try {
      const w = await fetchWeatherByCity(trimmed);
      setActivePreset('real'); // wyłącz symulację admina, aby pokazać wybrane miasto
      setCustomCity(trimmed);
      setWeather(w);
      setError(null);
      await AsyncStorage.setItem(CUSTOM_CITY_KEY, trimmed).catch(() => {});
      setCityInput('');
      setLocationModal(false);
    } catch (e) {
      Alert.alert('Błąd lokalizacji', e.message);
    } finally {
      setSearchingCity(false);
    }
  };

  const handleUseGps = async () => {
    setSearchingCity(true);
    try {
      setActivePreset('real');
      setCustomCity(null);
      await AsyncStorage.removeItem(CUSTOM_CITY_KEY).catch(() => {});
      const { latitude, longitude } = await getCoords();
      const w = await fetchWeather(latitude, longitude);
      setWeather(w);
      setError(null);
      setCityInput('');
      setLocationModal(false);
    } catch (e) {
      Alert.alert('Błąd GPS', e.message);
    } finally {
      setSearchingCity(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const season = simulatedSeason || getSeason();
  const backgroundUrl = getBackgroundUrl(season, activeWeather?.precipitation);
  const fallbackColor = FALLBACK_COLORS[getBackgroundSeason(season, activeWeather?.precipitation)];

  const cardBg = isDark ? 'rgba(16, 22, 20, 0.76)' : 'rgba(22, 34, 30, 0.62)';
  const cardBorder = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.24)';
  const aiAccent = isDark ? '#5BC08E' : '#6EE7B7';

  return (
    <ImageBackground
      source={{ uri: backgroundUrl }}
      style={[styles.flex, { backgroundColor: fallbackColor }]}
      resizeMode="cover"
    >
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: isDark ? 'rgba(0, 0, 0, 0.48)' : 'rgba(12, 24, 20, 0.24)' },
        ]}
      />

      {activeWeather?.precipitation && (
        <LottieView
          source={activeWeather.precipitation === 'snow' ? require('../assets/snow.json') : require('../assets/rain.json')}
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
        <View style={styles.topRow}>
          {/* Klikalna pigułka wyboru lokalizacji (GPS lub własne miasto) */}
          <TouchableOpacity
            onPress={() => {
              setCityInput(customCity || '');
              setLocationModal(true);
            }}
            activeOpacity={0.8}
            style={[styles.pill, { backgroundColor: cardBg, borderColor: cardBorder }]}
          >
            <Ionicons name={customCity ? 'location' : 'navigate'} size={13} color={aiAccent} />
            <Text style={styles.pillCity} numberOfLines={1}>
              {activeWeather ? activeWeather.city : 'Wybierz miasto'}
            </Text>
            <Ionicons name="chevron-down" size={13} color="rgba(255,255,255,0.8)" />
          </TouchableOpacity>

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

        {loading && !activeWeather && <ActivityIndicator size="large" color="#FFFFFF" style={styles.loader} />}

        {error && !activeWeather && (
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
            <Text style={styles.errorTitle}>Nie udało się pobrać pogody</Text>
            <Text style={styles.errorSub}>{error}</Text>
            <TouchableOpacity onPress={onRefresh} style={[styles.retryBtn, { backgroundColor: colors.primary }]}>
              <Text style={styles.retryText}>Spróbuj ponownie</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeWeather && (
          <>
            <View style={styles.centerHero}>
              <Text style={styles.dateSub}>{formatCenterDate()}</Text>

              <View style={styles.tempRow}>
                <Ionicons
                  name={getWeatherIconName(activeWeather.conditionId, isDark)}
                  size={44}
                  color="#FFFFFF"
                  style={styles.heroIcon}
                />
                <Text style={styles.heroTemp}>{activeWeather.temp}°</Text>
              </View>

              <Text style={styles.heroDesc}>{activeWeather.description}</Text>

              <View style={styles.rangeBadge}>
                <Text style={styles.rangeText}>
                  Max {activeWeather.maxTemp}°  ·  Min {activeWeather.minTemp}°
                </Text>
              </View>
            </View>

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
                    onPress={() => loadAdvice(activeWeather)}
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

            <View style={styles.bentoRow}>
              <View style={[styles.bentoTile, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                <Ionicons name="thermometer-outline" size={20} color={aiAccent} />
                <Text style={styles.bentoValue}>{activeWeather.feelsLike}°</Text>
                <Text style={styles.bentoLabel}>Odczuwalna</Text>
              </View>

              <View style={[styles.bentoTile, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                <Ionicons name="speedometer-outline" size={20} color="#93C5FD" />
                <Text style={styles.bentoValue}>{activeWeather.windSpeed} m/s</Text>
                <Text style={styles.bentoLabel}>Wiatr</Text>
              </View>

              <View style={[styles.bentoTile, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                <Ionicons name="water-outline" size={20} color="#67E8F9" />
                <Text style={styles.bentoValue}>{activeWeather.humidity}%</Text>
                <Text style={styles.bentoLabel}>Wilgotność</Text>
              </View>
            </View>

            {activeWeather.hourly?.length > 0 && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                <Text style={styles.sectionHeader}>Najbliższe godziny</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hourlyList}>
                  {activeWeather.hourly.map((h, idx) => (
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

      {/* MODAL WYBORU WŁASNEJ LOKALIZACJI */}
      <Modal
        visible={locationModal}
        transparent
        animationType="slide"
        onRequestClose={() => setLocationModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Wybierz lokalizację</Text>
              <TouchableOpacity onPress={() => setLocationModal(false)} hitSlop={10}>
                <Ionicons name="close" size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            {/* Przycisk powrotu do GPS */}
            <TouchableOpacity
              onPress={handleUseGps}
              disabled={searchingCity}
              style={[
                styles.gpsBtn,
                {
                  backgroundColor: !customCity ? colors.primary + '20' : colors.bg,
                  borderColor: !customCity ? colors.primary : colors.border,
                },
              ]}
            >
              <Ionicons name="navigate" size={18} color={colors.primary} />
              <Text style={[styles.gpsBtnText, { color: colors.text }]}>Użyj mojej lokalizacji GPS</Text>
              {!customCity && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>

            {/* Wpisanie własnego miasta */}
            <Text style={[styles.modalLabel, { color: colors.subtext }]}>Lub wpisz dowolne miasto:</Text>
            <View style={styles.cityInputRow}>
              <TextInput
                value={cityInput}
                onChangeText={setCityInput}
                onSubmitEditing={() => handleSelectCustomCity(cityInput)}
                placeholder="Np. Kraków, Zakopane, Tokio..."
                placeholderTextColor={colors.muted}
                returnKeyType="search"
                style={[styles.cityInput, { color: colors.text, backgroundColor: colors.bg, borderColor: colors.border }]}
              />
              <TouchableOpacity
                onPress={() => handleSelectCustomCity(cityInput)}
                disabled={searchingCity || !cityInput.trim()}
                style={[styles.searchBtn, { backgroundColor: colors.primary }]}
              >
                {searchingCity ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="search" size={20} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>

            {/* Szybkie podpowiedzi miast */}
            <Text style={[styles.modalLabel, { color: colors.subtext }]}>Popularne miasta:</Text>
            <View style={styles.quickChips}>
              {QUICK_CITIES.map((city) => {
                const isSelected = customCity?.toLowerCase() === city.toLowerCase();
                return (
                  <TouchableOpacity
                    key={city}
                    onPress={() => handleSelectCustomCity(city)}
                    disabled={searchingCity}
                    style={[
                      styles.quickChip,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.bg,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.quickChipText, { color: isSelected ? '#FFFFFF' : colors.text }]}>
                      {city}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 12 : 54,
    paddingHorizontal: 18,
    paddingBottom: 110,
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
    flexShrink: 1,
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
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    padding: 20,
    paddingBottom: 34,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  gpsBtnText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  cityInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  cityInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  searchBtn: {
    width: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  quickChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
});