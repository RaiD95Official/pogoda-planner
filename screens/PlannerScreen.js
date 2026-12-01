import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Calendar, LocaleConfig } from 'react-native-calendars';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../theme/ThemeContext';
import { combineDateAndTime, formatTime, toISODate } from '../utils/date';

const STORAGE_KEY = 'planner_tasks_v1';

// Polski kalendarz
LocaleConfig.locales.pl = {
  monthNames: ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'],
  monthNamesShort: ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'],
  dayNames: ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'],
  dayNamesShort: ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So'],
  today: 'Dzisiaj',
};
LocaleConfig.defaultLocale = 'pl';

// Powiadomienia mają się pokazywać także, gdy aplikacja jest otwarta
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensureNotificationPermission() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Przypomnienia o zadaniach',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

const newId = () => `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;

export default function PlannerScreen() {
  const { colors, isDark } = useTheme();

  const [tasks, setTasks] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedDate, setSelectedDate] = useState(toISODate());
  const [title, setTitle] = useState('');

  // Wybór godziny przypomnienia
  const [pickerTask, setPickerTask] = useState(null);
  const [tempTime, setTempTime] = useState(new Date());

  // Wczytanie i zapis zadań
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => raw && setTasks(JSON.parse(raw)))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)).catch(() => {});
  }, [tasks, loaded]);

  const updateTask = (id, patch) => setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const cancelReminder = async (task) => {
    if (task.notificationId) {
      await Notifications.cancelScheduledNotificationAsync(task.notificationId).catch(() => {});
    }
  };

  const addTask = () => {
    const text = title.trim();
    if (!text) return;
    setTasks((prev) => [
      ...prev,
      { id: newId(), title: text, date: selectedDate, done: false, notificationId: null, reminderAt: null },
    ]);
    setTitle('');
  };

  const toggleTask = async (task) => {
    if (!task.done) {
      await cancelReminder(task); // zadanie wykonane – przypomnienie niepotrzebne
      updateTask(task.id, { done: true, notificationId: null, reminderAt: null });
    } else {
      updateTask(task.id, { done: false });
    }
  };

  const deleteTask = async (task) => {
    await cancelReminder(task);
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
  };

  const scheduleReminder = async (task, time) => {
    const when = combineDateAndTime(task.date, time);
    if (when.getTime() <= Date.now()) {
      Alert.alert('Ten czas już minął', 'Wybierz godzinę z przyszłości dla dnia zadania.');
      return;
    }
    if (!(await ensureNotificationPermission())) {
      Alert.alert('Brak zgody', 'Włącz powiadomienia dla aplikacji w ustawieniach telefonu.');
      return;
    }
    await cancelReminder(task); // zastępujemy poprzednie przypomnienie
    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: { title: 'Przypomnienie', body: task.title, sound: true },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: when,
          channelId: 'reminders', // Android
        },
      });
      updateTask(task.id, { notificationId, reminderAt: when.getTime() });
    } catch (e) {
      Alert.alert('Nie udało się ustawić przypomnienia', e.message);
    }
  };

  const onBellPress = async (task) => {
    if (task.notificationId) {
      await cancelReminder(task);
      updateTask(task.id, { notificationId: null, reminderAt: null });
      return;
    }
    setTempTime(new Date());
    setPickerTask(task);
  };

  const onAndroidTimeChange = (event, date) => {
    const task = pickerTask;
    setPickerTask(null);
    if (event.type === 'set' && date && task) scheduleReminder(task, date);
  };

  const confirmIosTime = () => {
    const task = pickerTask;
    setPickerTask(null);
    if (task) scheduleReminder(task, tempTime);
  };

  // Zadania wybranego dnia
  const visibleTasks = useMemo(
    () => tasks.filter((t) => t.date === selectedDate).sort((a, b) => Number(a.done) - Number(b.done)),
    [tasks, selectedDate]
  );

  // Kropki w kalendarzu przy dniach z zadaniami + zaznaczenie wybranego dnia
  const markedDates = useMemo(() => {
    const marks = {};
    tasks.forEach((t) => {
      marks[t.date] = { marked: true, dotColor: colors.primary };
    });
    marks[selectedDate] = { ...(marks[selectedDate] || {}), selected: true, selectedColor: colors.primary };
    return marks;
  }, [tasks, selectedDate, colors.primary]);

  const header = (
    <View>
      <Calendar
        key={isDark ? 'cal-dark' : 'cal-light'} // wymusza przerysowanie po zmianie motywu
        firstDay={1}
        onDayPress={(day) => setSelectedDate(day.dateString)}
        markedDates={markedDates}
        theme={{
          calendarBackground: colors.card,
          dayTextColor: colors.text,
          monthTextColor: colors.text,
          textSectionTitleColor: colors.subtext,
          textDisabledColor: colors.muted,
          todayTextColor: colors.primary,
          arrowColor: colors.primary,
          selectedDayBackgroundColor: colors.primary,
          selectedDayTextColor: '#FFFFFF',
          dotColor: colors.primary,
          selectedDotColor: '#FFFFFF',
        }}
      />

      <Text style={[styles.dayTitle, { color: colors.text }]}>Zadania na {selectedDate}</Text>

      <View style={styles.inputRow}>
        <TextInput
          value={title}
          onChangeText={setTitle}
          onSubmitEditing={addTask}
          placeholder="Nowe zadanie…"
          placeholderTextColor={colors.muted}
          returnKeyType="done"
          style={[styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
        />
        <TouchableOpacity onPress={addTask} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
          <Text style={styles.addBtnText}>Dodaj</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderItem = ({ item }) => (
    <View style={[styles.task, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <TouchableOpacity onPress={() => toggleTask(item)} hitSlop={8}>
        <Ionicons
          name={item.done ? 'checkbox' : 'square-outline'}
          size={26}
          color={item.done ? colors.primary : colors.muted}
        />
      </TouchableOpacity>

      <View style={styles.taskBody}>
        <Text
          style={[
            styles.taskTitle,
            { color: item.done ? colors.muted : colors.text },
            item.done && styles.strike,
          ]}
        >
          {item.title}
        </Text>
        {item.reminderAt && (
          <Text style={[styles.reminder, { color: colors.primary }]}>Przypomnienie: {formatTime(item.reminderAt)}</Text>
        )}
      </View>

      {!item.done && (
        <TouchableOpacity onPress={() => onBellPress(item)} hitSlop={8}>
          <Ionicons
            name={item.notificationId ? 'notifications' : 'notifications-outline'}
            size={24}
            color={item.notificationId ? colors.primary : colors.subtext}
          />
        </TouchableOpacity>
      )}
      <TouchableOpacity onPress={() => deleteTask(item)} hitSlop={8}>
        <Ionicons name="trash-outline" size={22} color={colors.danger} />
      </TouchableOpacity>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <FlatList
        data={visibleTasks}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.subtext }]}>Brak zadań w tym dniu. Dodaj pierwsze powyżej.</Text>
        }
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      />

      {/* Android: systemowy dialog wyboru godziny */}
      {pickerTask && Platform.OS === 'android' && (
        <DateTimePicker mode="time" is24Hour value={tempTime} onChange={onAndroidTimeChange} />
      )}

      {/* iOS: wybór godziny w oknie modalnym */}
      {Platform.OS === 'ios' && (
        <Modal visible={!!pickerTask} transparent animationType="slide" onRequestClose={() => setPickerTask(null)}>
          <View style={styles.modalWrap}>
            <View style={[styles.modal, { backgroundColor: colors.card }]}>
              <Text style={[styles.dayTitle, { color: colors.text }]}>Godzina przypomnienia</Text>
              <DateTimePicker
                mode="time"
                display="spinner"
                is24Hour
                value={tempTime}
                onChange={(_, date) => date && setTempTime(date)}
                themeVariant={isDark ? 'dark' : 'light'}
              />
              <View style={styles.modalButtons}>
                <TouchableOpacity onPress={() => setPickerTask(null)} style={styles.modalBtn}>
                  <Text style={{ color: colors.subtext, fontWeight: '600' }}>Anuluj</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={confirmIosTime} style={styles.modalBtn}>
                  <Text style={{ color: colors.primary, fontWeight: '700' }}>Ustaw</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingBottom: 32 },
  dayTitle: { fontSize: 17, fontWeight: '700', marginHorizontal: 16, marginTop: 16, marginBottom: 8 },
  inputRow: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 10 },
  input: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  addBtn: { paddingHorizontal: 16, borderRadius: 10, justifyContent: 'center' },
  addBtnText: { color: '#fff', fontWeight: '700' },
  task: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  taskBody: { flex: 1 },
  taskTitle: { fontSize: 16 },
  strike: { textDecorationLine: 'line-through' },
  reminder: { fontSize: 12, marginTop: 2 },
  empty: { textAlign: 'center', marginTop: 20, marginHorizontal: 16 },
  modalWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modal: { borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingBottom: 24 },
  modalButtons: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24 },
  modalBtn: { paddingVertical: 10, paddingHorizontal: 8 },
});
