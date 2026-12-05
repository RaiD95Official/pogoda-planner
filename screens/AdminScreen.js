import React, { useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../theme/ThemeContext';
import { SEASON_PRESETS, useAdmin, WEATHER_PRESETS } from '../context/AdminContext';

export default function AdminScreen() {
  const { colors, setManualDark, resetToAuto } = useTheme();
  const {
    isAdminLoggedIn,
    loginAdmin,
    logoutAdmin,
    activePreset,
    setActivePreset,
    simulatedSeason,
    setSimulatedSeason,
  } = useAdmin();

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [stats, setStats] = useState({ tasks: 0, shopping: 0, scheduled: 0 });

  const refreshStats = async () => {
    try {
      const rawTasks = await AsyncStorage.getItem('planner_tasks_v2');
      const rawShop = await AsyncStorage.getItem('planner_shopping_v1');
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      setStats({
        tasks: rawTasks ? JSON.parse(rawTasks).length : 0,
        shopping: rawShop ? JSON.parse(rawShop).length : 0,
        scheduled: scheduled.length,
      });
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isAdminLoggedIn) refreshStats();
  }, [isAdminLoggedIn]);

  const handleLogin = () => {
    const ok = loginAdmin(loginId, password);
    if (ok) {
      setLoginError('');
      setLoginId('');
      setPassword('');
    } else {
      setLoginError('Nieprawidłowe ID lub hasło administratora.');
    }
  };

  const triggerTestNotification = async (title, body) => {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('reminders', {
        name: 'Przypomnienia i zakupy',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Brak uprawnień', 'Włącz powiadomienia w ustawieniach telefonu.');
      return;
    }

    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 3,
        channelId: 'reminders',
      },
    });
    Alert.alert('Wysłano test', 'Powiadomienie pojawi się na ekranie za 3 sekundy.');
  };

  const clearAllAppData = () => {
    Alert.alert(
      'Reset danych aplikacji',
      'Usunąć wszystkie zapisane zadania, listę zakupów oraz zaplanowane powiadomienia?',
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Wyczyść wszystko',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.multiRemove([
              'planner_tasks_v2',
              'planner_shopping_v1',
              'planner_shopping_alarm_v1',
            ]);
            await Notifications.cancelAllScheduledNotificationsAsync();
            setActivePreset('real');
            setSimulatedSeason(null);
            refreshStats();
            Alert.alert('Gotowe', 'Pamięć aplikacji została wyczyszczona.');
          },
        },
      ]
    );
  };

  if (!isAdminLoggedIn) {
    return (
      <View style={[styles.loginContainer, { backgroundColor: colors.bg }]}>
        <View style={[styles.loginCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.shieldBadge, { backgroundColor: colors.primary + '22' }]}>
            <Ionicons name="shield-checkmark" size={34} color={colors.primary} />
          </View>

          <Text style={[styles.loginTitle, { color: colors.text }]}>Panel Administratora</Text>
          <Text style={[styles.loginSub, { color: colors.subtext }]}>
            Zaloguj się, aby uzyskać dostęp do symulatora pogody, pór roku i testów powiadomień.
          </Text>

          <Text style={[styles.inputLabel, { color: colors.subtext }]}>ID Administratora</Text>
          <TextInput
            value={loginId}
            onChangeText={setLoginId}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Wpisz ID..."
            placeholderTextColor={colors.muted}
            style={[styles.input, { color: colors.text, backgroundColor: colors.bg, borderColor: colors.border }]}
          />

          <Text style={[styles.inputLabel, { color: colors.subtext }]}>Hasło</Text>
          <View style={[styles.passWrap, { backgroundColor: colors.bg, borderColor: colors.border }]}>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPass}
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={handleLogin}
              placeholder="Wpisz hasło..."
              placeholderTextColor={colors.muted}
              style={[styles.passInput, { color: colors.text }]}
            />
            <TouchableOpacity onPress={() => setShowPass((v) => !v)} hitSlop={8}>
              <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.subtext} />
            </TouchableOpacity>
          </View>

          {!!loginError && <Text style={[styles.errorText, { color: colors.danger }]}>{loginError}</Text>}

          <TouchableOpacity onPress={handleLogin} style={[styles.loginBtn, { backgroundColor: colors.primary }]}>
            <Ionicons name="log-in-outline" size={20} color="#FFFFFF" />
            <Text style={styles.loginBtnText}>Zaloguj do panelu</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.flex, { backgroundColor: colors.bg }]} contentContainerStyle={styles.panelContent}>
      <View style={[styles.headerCard, { backgroundColor: colors.card, borderColor: colors.primary }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerInfo}>
            <Text style={[styles.adminBadge, { color: colors.primary }]}>SESJA AKTYWNA · ADMIN-WEATHER</Text>
            <Text style={[styles.panelTitle, { color: colors.text }]}>Centrum Sterowania i QA</Text>
          </View>
          <TouchableOpacity onPress={logoutAdmin} style={[styles.logoutBtn, { borderColor: colors.danger }]}>
            <Ionicons name="log-out-outline" size={18} color={colors.danger} />
            <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 13 }}>Wyloguj</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={[styles.statTile, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.statVal, { color: colors.primary }]}>{stats.tasks}</Text>
          <Text style={[styles.statLbl, { color: colors.subtext }]}>Zadań</Text>
        </View>
        <View style={[styles.statTile, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.statVal, { color: colors.primary }]}>{stats.shopping}</Text>
          <Text style={[styles.statLbl, { color: colors.subtext }]}>Produktów</Text>
        </View>
        <View style={[styles.statTile, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.statVal, { color: colors.primary }]}>{stats.scheduled}</Text>
          <Text style={[styles.statLbl, { color: colors.subtext }]}>Alarmów</Text>
        </View>
      </View>

      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Symulator pory roku (Tło parku)</Text>
        <Text style={[styles.sectionSub, { color: colors.subtext }]}>
          Wymuś porę roku, aby pokazać zmianę zdjęcia w tle (uwaga: opady deszczu/śniegu nadpisują tło).
        </Text>

        <View style={styles.chipWrap}>
          {SEASON_PRESETS.map((s) => {
            const active = simulatedSeason === s.id;
            return (
              <TouchableOpacity
                key={String(s.id)}
                onPress={() => setSimulatedSeason(s.id)}
                style={[
                  styles.seasonChip,
                  {
                    backgroundColor: active ? colors.primary : colors.bg,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.seasonChipText, { color: active ? '#FFFFFF' : colors.text }]}>{s.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Symulator warunków pogodowych</Text>
        <Text style={[styles.sectionSub, { color: colors.subtext }]}>
          Wybierz scenariusz, a następnie przejdź do zakładki „Pogoda”, aby zobaczyć animacje Lottie i poradę AI.
        </Text>

        <View style={styles.presetList}>
          {Object.values(WEATHER_PRESETS).map((preset) => {
            const active = activePreset === preset.id;
            return (
              <TouchableOpacity
                key={preset.id}
                onPress={() => setActivePreset(preset.id)}
                style={[
                  styles.presetBtn,
                  {
                    backgroundColor: active ? colors.primary : colors.bg,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={active ? 'radio-button-on' : 'radio-button-off'}
                  size={18}
                  color={active ? '#FFFFFF' : colors.subtext}
                />
                <Text style={[styles.presetText, { color: active ? '#FFFFFF' : colors.text }]}>{preset.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Testy powiadomień (opóźnienie 3 sek.)</Text>
        <View style={styles.actionList}>
          <TouchableOpacity
            onPress={() =>
              triggerTestNotification('Alert pogodowy: Silny wiatr', 'Porywy do 75 km/h! Zabezpiecz rzeczy na balkonie.')
            }
            style={[styles.actionBtn, { backgroundColor: colors.bg, borderColor: colors.border }]}
          >
            <Ionicons name="thunderstorm-outline" size={20} color="#F59E0B" />
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Symuluj alert pogodowy</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              triggerTestNotification('Poranna lista zakupów', 'Masz produkty do kupienia przed wyjściem!')
            }
            style={[styles.actionBtn, { backgroundColor: colors.bg, borderColor: colors.border }]}
          >
            <Ionicons name="cart-outline" size={20} color={colors.primary} />
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Test porannej listy zakupów</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Motyw i pamięć lokalna</Text>

        <View style={styles.themeRow}>
          <TouchableOpacity
            onPress={() => setManualDark(false)}
            style={[styles.miniBtn, { backgroundColor: colors.bg, borderColor: colors.border }]}
          >
            <Text style={{ color: colors.text, fontWeight: '600' }}>Dzień</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setManualDark(true)}
            style={[styles.miniBtn, { backgroundColor: colors.bg, borderColor: colors.border }]}
          >
            <Text style={{ color: colors.text, fontWeight: '600' }}>Noc</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={resetToAuto}
            style={[styles.miniBtn, { backgroundColor: colors.bg, borderColor: colors.border }]}
          >
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Auto</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={clearAllAppData}
          style={[styles.dangerBtn, { borderColor: colors.danger, backgroundColor: colors.danger + '15' }]}
        >
          <Ionicons name="trash-outline" size={18} color={colors.danger} />
          <Text style={{ color: colors.danger, fontWeight: '700' }}>Wyczyść pamięć i alarmy (Reset)</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loginContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  loginCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 22,
  },
  shieldBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  loginTitle: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  loginSub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
    lineHeight: 18,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  passWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  passInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 15,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 10,
    textAlign: 'center',
  },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 18,
    paddingVertical: 13,
    borderRadius: 14,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  panelContent: {
    padding: 16,
    paddingBottom: 110,
    gap: 14,
  },
  headerCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerInfo: { flex: 1 },
  adminBadge: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  panelTitle: {
    fontSize: 19,
    fontWeight: '800',
    marginTop: 2,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statTile: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLbl: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  sectionCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  seasonChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  seasonChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  presetList: {
    gap: 8,
    marginTop: 4,
  },
  presetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 14,
    fontWeight: '600',
  },
  actionList: {
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
});