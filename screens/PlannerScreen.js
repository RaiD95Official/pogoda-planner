import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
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

const TASKS_KEY = 'planner_tasks_v2';
const SHOPPING_KEY = 'planner_shopping_v1';
const SHOPPING_ALARM_KEY = 'planner_shopping_alarm_v1';

const LEAD_OPTIONS = [
  { label: 'Na czas', minutes: 0 },
  { label: '15 min przed', minutes: 15 },
  { label: '30 min przed', minutes: 30 },
  { label: '1 godz. przed', minutes: 60 },
];

LocaleConfig.locales.pl = {
  monthNames: ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'],
  monthNamesShort: ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'],
  dayNames: ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'],
  dayNamesShort: ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So'],
  today: 'Dzisiaj',
};
LocaleConfig.defaultLocale = 'pl';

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
      name: 'Przypomnienia i zakupy',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

const newId = () => `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;

function getTomorrowISO(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const next = new Date(y, m - 1, d + 1);
  return toISODate(next);
}

export default function PlannerScreen() {
  const { colors, isDark } = useTheme();

  // Przełącznik zakładek: 'tasks' | 'shopping'
  const [activeTab, setActiveTab] = useState('tasks');

  // --- STAN ZADAŃ ---
  const [tasks, setTasks] = useState([]);
  const [tasksLoaded, setTasksLoaded] = useState(false);
  const [selectedDate, setSelectedDate] = useState(toISODate());
  const [title, setTitle] = useState('');
  const [leadMinutes, setLeadMinutes] = useState(0);

  // Picker godziny dla zadania
  const [pickerTask, setPickerTask] = useState(null);
  const [tempTime, setTempTime] = useState(new Date());

  // --- STAN LISTY ZAKUPÓW ---
  const [shoppingItems, setShoppingItems] = useState([]);
  const [shoppingLoaded, setShoppingLoaded] = useState(false);
  const [itemText, setItemText] = useState('');
  const [morningAlarm, setMorningAlarm] = useState({
    enabled: false,
    hour: 7,
    minute: 30,
    notificationId: null,
  });
  const [showShoppingPicker, setShowShoppingPicker] = useState(false);
  const [tempMorningTime, setTempMorningTime] = useState(() => {
    const d = new Date();
    d.setHours(7, 30, 0, 0);
    return d;
  });

  // Wczytanie z AsyncStorage
  useEffect(() => {
    AsyncStorage.getItem(TASKS_KEY)
      .then((raw) => raw && setTasks(JSON.parse(raw)))
      .catch(() => {})
      .finally(() => setTasksLoaded(true));

    AsyncStorage.getItem(SHOPPING_KEY)
      .then((raw) => raw && setShoppingItems(JSON.parse(raw)))
      .catch(() => {})
      .finally(() => setShoppingLoaded(true));

    AsyncStorage.getItem(SHOPPING_ALARM_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          setMorningAlarm(parsed);
          const d = new Date();
          d.setHours(parsed.hour ?? 7, parsed.minute ?? 30, 0, 0);
          setTempMorningTime(d);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (tasksLoaded) AsyncStorage.setItem(TASKS_KEY, JSON.stringify(tasks)).catch(() => {});
  }, [tasks, tasksLoaded]);

  useEffect(() => {
    if (shoppingLoaded) AsyncStorage.setItem(SHOPPING_KEY, JSON.stringify(shoppingItems)).catch(() => {});
  }, [shoppingItems, shoppingLoaded]);

  // --- LOGIKA ZADAŃ ---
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
      {
        id: newId(),
        title: text,
        date: selectedDate,
        done: false,
        notificationId: null,
        eventAt: null,
        reminderAt: null,
        leadMinutes: 0,
      },
    ]);
    setTitle('');
  };

  const toggleTask = async (task) => {
    if (!task.done) {
      await cancelReminder(task);
      updateTask(task.id, { done: true, notificationId: null, reminderAt: null, eventAt: null });
    } else {
      updateTask(task.id, { done: false });
    }
  };

  const deleteTask = async (task) => {
    await cancelReminder(task);
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
  };

  const scheduleReminder = async (task, selectedTime, offsetMinutes = leadMinutes) => {
    const eventDate = combineDateAndTime(task.date, selectedTime);
    const triggerDate = new Date(eventDate.getTime() - offsetMinutes * 60 * 1000);

    if (triggerDate.getTime() <= Date.now()) {
      Alert.alert(
        'Ten czas już minął',
        offsetMinutes > 0
          ? `Po odjęciu ${offsetMinutes} min przypomnienie wypada w przeszłości. Wybierz późniejszą godzinę.`
          : 'Wybierz godzinę z przyszłości dla dnia zadania.'
      );
      return;
    }

    if (!(await ensureNotificationPermission())) {
      Alert.alert('Brak zgody', 'Włącz powiadomienia dla aplikacji w ustawieniach telefonu.');
      return;
    }

    await cancelReminder(task);
    try {
      const bodyText =
        offsetMinutes > 0
          ? `${task.title} (za ${offsetMinutes} min, o ${formatTime(eventDate.getTime())})`
          : task.title;

      const notificationId = await Notifications.scheduleNotificationAsync({
        content: { title: 'Przypomnienie z planera', body: bodyText, sound: true },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
          channelId: 'reminders',
        },
      });

      updateTask(task.id, {
        notificationId,
        eventAt: eventDate.getTime(),
        reminderAt: triggerDate.getTime(),
        leadMinutes: offsetMinutes,
      });
    } catch (e) {
      Alert.alert('Nie udało się ustawić przypomnienia', e.message);
    }
  };

  // Szybki test alarmu za 5 sekund (gest przytrzymania na prezentację)
  const scheduleQuickTestAlarm = async (task) => {
    if (!(await ensureNotificationPermission())) {
      Alert.alert('Brak zgody', 'Włącz powiadomienia w ustawieniach telefonu.');
      return;
    }
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Test przypomnienia', body: task.title, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        channelId: 'reminders',
      },
    });
    Alert.alert('Alarm testowy', `Powiadomienie dla "${task.title}" pojawi się za 5 sekund.`);
  };

  const handleTaskLongPress = (task) => {
    Alert.alert(task.title, 'Wybierz szybką akcję (gest przytrzymania):', [
      {
        text: 'Duplikuj na jutro',
        onPress: () => {
          setTasks((prev) => [
            ...prev,
            {
              id: newId(),
              title: task.title,
              date: getTomorrowISO(task.date),
              done: false,
              notificationId: null,
              eventAt: null,
              reminderAt: null,
              leadMinutes: 0,
            },
          ]);
        },
      },
      {
        text: 'Test powiadomienia (5 sek.)',
        onPress: () => scheduleQuickTestAlarm(task),
      },
      { text: 'Usuń zadanie', style: 'destructive', onPress: () => deleteTask(task) },
      { text: 'Anuluj', style: 'cancel' },
    ]);
  };

  const onBellPress = async (task) => {
    if (task.notificationId) {
      await cancelReminder(task);
      updateTask(task.id, { notificationId: null, reminderAt: null, eventAt: null });
      return;
    }
    setTempTime(new Date());
    setPickerTask(task);
  };

  const onAndroidTimeChange = (event, date) => {
    const task = pickerTask;
    setPickerTask(null);
    if (event.type === 'set' && date && task) scheduleReminder(task, date, leadMinutes);
  };

  const confirmIosTime = () => {
    const task = pickerTask;
    setPickerTask(null);
    if (task) scheduleReminder(task, tempTime, leadMinutes);
  };

  // --- LOGIKA LISTY ZAKUPÓW ---
  const addShoppingItem = () => {
    const text = itemText.trim();
    if (!text) return;
    setShoppingItems((prev) => [{ id: newId(), name: text, bought: false }, ...prev]);
    setItemText('');
  };

  const toggleShoppingItem = (id) => {
    setShoppingItems((prev) => prev.map((it) => (it.id === id ? { ...it, bought: !it.bought } : it)));
  };

  const deleteShoppingItem = (id) => {
    setShoppingItems((prev) => prev.filter((it) => it.id !== id));
  };

  const clearBoughtItems = () => {
    setShoppingItems((prev) => prev.filter((it) => !it.bought));
  };

  const applyMorningAlarm = async (enabled, hour, minute) => {
    if (morningAlarm.notificationId) {
      await Notifications.cancelScheduledNotificationAsync(morningAlarm.notificationId).catch(() => {});
    }

    if (!enabled) {
      const nextState = { enabled: false, hour, minute, notificationId: null };
      setMorningAlarm(nextState);
      AsyncStorage.setItem(SHOPPING_ALARM_KEY, JSON.stringify(nextState)).catch(() => {});
      return;
    }

    if (!(await ensureNotificationPermission())) {
      Alert.alert('Brak zgody', 'Włącz powiadomienia w ustawieniach telefonu.');
      return;
    }

    const pendingCount = shoppingItems.filter((i) => !i.bought).length;
    const body =
      pendingCount > 0
        ? `Masz ${pendingCount} produktów na porannej liście zakupów.`
        : 'Sprawdź swoją poranną listę zakupów przed wyjściem!';

    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Poranna lista zakupów',
          body,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: 'reminders',
        },
      });

      const nextState = { enabled: true, hour, minute, notificationId };
      setMorningAlarm(nextState);
      AsyncStorage.setItem(SHOPPING_ALARM_KEY, JSON.stringify(nextState)).catch(() => {});
    } catch (e) {
      Alert.alert('Błąd alarmu', e.message);
    }
  };

  const onAndroidMorningTime = (event, date) => {
    setShowShoppingPicker(false);
    if (event.type === 'set' && date) {
      applyMorningAlarm(true, date.getHours(), date.getMinutes());
    }
  };

  const confirmIosMorningTime = () => {
    setShowShoppingPicker(false);
    applyMorningAlarm(true, tempMorningTime.getHours(), tempMorningTime.getMinutes());
  };

  // --- DANE POCHODNE ---
  const visibleTasks = useMemo(
    () => tasks.filter((t) => t.date === selectedDate).sort((a, b) => Number(a.done) - Number(b.done)),
    [tasks, selectedDate]
  );

  const doneCount = useMemo(() => visibleTasks.filter((t) => t.done).length, [visibleTasks]);

  const markedDates = useMemo(() => {
    const marks = {};
    tasks.forEach((t) => {
      marks[t.date] = { marked: true, dotColor: colors.primary };
    });
    marks[selectedDate] = { ...(marks[selectedDate] || {}), selected: true, selectedColor: colors.primary };
    return marks;
  }, [tasks, selectedDate, colors.primary]);

  const sortedShopping = useMemo(
    () => [...shoppingItems].sort((a, b) => Number(a.bought) - Number(b.bought)),
    [shoppingItems]
  );

  const boughtCount = useMemo(() => shoppingItems.filter((i) => i.bought).length, [shoppingItems]);

  const formattedMorningHour = `${String(morningAlarm.hour).padStart(2, '0')}:${String(morningAlarm.minute).padStart(2, '0')}`;

  // --- WIDOK ZAKŁADKI: ZADANIA ---
  const renderTaskHeader = () => (
    <View>
      <View style={[styles.calendarCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Calendar
          key={isDark ? 'cal-dark' : 'cal-light'}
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
      </View>

      {/* Nagłówek dnia + licznik postępu */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.dayTitle, { color: colors.text }]}>Zadania · {selectedDate}</Text>
        <View style={[styles.counterPill, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.counterText, { color: colors.primary }]}>
            Zrobione: {doneCount} / {visibleTasks.length}
          </Text>
        </View>
      </View>

      {/* Wybór wyprzedzenia przypomnienia ("X minut przed") */}
      <View style={styles.leadSection}>
        <Text style={[styles.leadLabel, { color: colors.subtext }]}>Przypomnij przed godziną:</Text>
        <View style={styles.leadRow}>
          {LEAD_OPTIONS.map((opt) => {
            const active = leadMinutes === opt.minutes;
            return (
              <TouchableOpacity
                key={opt.minutes}
                onPress={() => setLeadMinutes(opt.minutes)}
                style={[
                  styles.leadChip,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.leadChipText, { color: active ? '#FFFFFF' : colors.text }]}>{opt.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Pole dodawania zadania */}
      <View style={styles.inputRow}>
        <TextInput
          value={title}
          onChangeText={setTitle}
          onSubmitEditing={addTask}
          placeholder="Dodaj zadanie na ten dzień…"
          placeholderTextColor={colors.muted}
          returnKeyType="done"
          style={[styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
        />
        <TouchableOpacity onPress={addTask} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
          <Ionicons name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderTaskItem = ({ item }) => (
    <Pressable
      onLongPress={() => handleTaskLongPress(item)}
      style={[styles.taskCard, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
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
          <Text style={[styles.reminder, { color: colors.primary }]}>
            Alarm: {formatTime(item.reminderAt)}
            {item.leadMinutes > 0 && item.eventAt ? ` (${item.leadMinutes} min przed ${formatTime(item.eventAt)})` : ''}
          </Text>
        )}
      </View>

      {!item.done && (
        <TouchableOpacity onPress={() => onBellPress(item)} hitSlop={8}>
          <Ionicons
            name={item.notificationId ? 'notifications' : 'notifications-outline'}
            size={23}
            color={item.notificationId ? colors.primary : colors.subtext}
          />
        </TouchableOpacity>
      )}
      <TouchableOpacity onPress={() => deleteTask(item)} hitSlop={8}>
        <Ionicons name="trash-outline" size={21} color={colors.danger} />
      </TouchableOpacity>
    </Pressable>
  );

  // --- WIDOK ZAKŁADKI: LISTA ZAKUPÓW ---
  const renderShoppingHeader = () => (
    <View>
      {/* Karta porannego przypomnienia o zakupach */}
      <View style={[styles.alarmCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.alarmTopRow}>
          <View style={styles.alarmInfo}>
            <View style={styles.alarmTitleRow}>
              <Ionicons name="sunny-outline" size={18} color={colors.primary} />
              <Text style={[styles.alarmTitle, { color: colors.text }]}>Poranne przypomnienie</Text>
            </View>
            <Text style={[styles.alarmSub, { color: colors.subtext }]}>
              Codzienny alert o porannej liście zakupów
            </Text>
          </View>

          <Switch
            value={morningAlarm.enabled}
            onValueChange={(val) => applyMorningAlarm(val, morningAlarm.hour, morningAlarm.minute)}
            trackColor={{ true: colors.primary, false: colors.muted }}
          />
        </View>

        <View style={[styles.alarmTimeRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.alarmTimeLabel, { color: colors.subtext }]}>Godzina powiadomienia:</Text>
          <TouchableOpacity
            onPress={() => {
              const d = new Date();
              d.setHours(morningAlarm.hour, morningAlarm.minute, 0, 0);
              setTempMorningTime(d);
              setShowShoppingPicker(true);
            }}
            style={[styles.timePill, { backgroundColor: colors.bg, borderColor: colors.border }]}
          >
            <Ionicons name="time-outline" size={16} color={colors.primary} />
            <Text style={[styles.timePillText, { color: colors.text }]}>{formattedMorningHour}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Nagłówek listy zakupów + przycisk czyszczenia kupionych */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.dayTitle, { color: colors.text }]}>
          Zakupy ({shoppingItems.length - boughtCount} do kupienia)
        </Text>
        {boughtCount > 0 && (
          <TouchableOpacity onPress={clearBoughtItems}>
            <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '700' }}>Usuń kupione ({boughtCount})</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Dodawanie produktu */}
      <View style={styles.inputRow}>
        <TextInput
          value={itemText}
          onChangeText={setItemText}
          onSubmitEditing={addShoppingItem}
          placeholder="Np. Chleb, mleko, kawa…"
          placeholderTextColor={colors.muted}
          returnKeyType="done"
          style={[styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
        />
        <TouchableOpacity onPress={addShoppingItem} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
          <Ionicons name="cart-outline" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderShoppingItem = ({ item }) => (
    <Pressable
      onPress={() => toggleShoppingItem(item.id)}
      onLongPress={() => deleteShoppingItem(item.id)}
      style={[styles.taskCard, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <Ionicons
        name={item.bought ? 'checkmark-circle' : 'ellipse-outline'}
        size={26}
        color={item.bought ? colors.primary : colors.muted}
      />
      <Text
        style={[
          styles.taskTitle,
          styles.flex,
          { color: item.bought ? colors.muted : colors.text },
          item.bought && styles.strike,
        ]}
      >
        {item.name}
      </Text>
      <TouchableOpacity onPress={() => deleteShoppingItem(item.id)} hitSlop={8}>
        <Ionicons name="close-circle-outline" size={22} color={colors.muted} />
      </TouchableOpacity>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      {/* Górny przełącznik zakładek: Zadania / Lista zakupów */}
      <View style={[styles.segmentWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => setActiveTab('tasks')}
          style={[styles.segmentBtn, activeTab === 'tasks' && { backgroundColor: colors.primary }]}
        >
          <Ionicons name="checkbox-outline" size={16} color={activeTab === 'tasks' ? '#FFFFFF' : colors.subtext} />
          <Text style={[styles.segmentText, { color: activeTab === 'tasks' ? '#FFFFFF' : colors.subtext }]}>
            Zadania dnia
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('shopping')}
          style={[styles.segmentBtn, activeTab === 'shopping' && { backgroundColor: colors.primary }]}
        >
          <Ionicons name="cart-outline" size={16} color={activeTab === 'shopping' ? '#FFFFFF' : colors.subtext} />
          <Text style={[styles.segmentText, { color: activeTab === 'shopping' ? '#FFFFFF' : colors.subtext }]}>
            Lista zakupów
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'tasks' ? (
        <FlatList
          data={visibleTasks}
          keyExtractor={(item) => item.id}
          renderItem={renderTaskItem}
          ListHeaderComponent={renderTaskHeader()}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.subtext }]}>
              Brak zadań na {selectedDate}. Przytrzymaj zadanie na liście, aby otworzyć szybkie opcje.
            </Text>
          }
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
        />
      ) : (
        <FlatList
          data={sortedShopping}
          keyExtractor={(item) => item.id}
          renderItem={renderShoppingItem}
          ListHeaderComponent={renderShoppingHeader()}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.subtext }]}>
              Lista zakupów jest pusta. Dodaj produkty potrzebne na rano.
            </Text>
          }
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
        />
      )}

      {/* Picker godziny dla zadania (Android) */}
      {pickerTask && Platform.OS === 'android' && (
        <DateTimePicker mode="time" is24Hour value={tempTime} onChange={onAndroidTimeChange} />
      )}

      {/* Picker godziny dla zadania (iOS) */}
      {Platform.OS === 'ios' && (
        <Modal visible={!!pickerTask} transparent animationType="slide" onRequestClose={() => setPickerTask(null)}>
          <View style={styles.modalWrap}>
            <View style={[styles.modal, { backgroundColor: colors.card }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Godzina wydarzenia ({leadMinutes > 0 ? `alert ${leadMinutes} min przed` : 'alert na czas'})
              </Text>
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

      {/* Picker godziny dla porannej listy zakupów (Android) */}
      {showShoppingPicker && Platform.OS === 'android' && (
        <DateTimePicker mode="time" is24Hour value={tempMorningTime} onChange={onAndroidMorningTime} />
      )}

      {/* Picker godziny dla porannej listy zakupów (iOS) */}
      {Platform.OS === 'ios' && (
        <Modal
          visible={showShoppingPicker}
          transparent
          animationType="slide"
          onRequestClose={() => setShowShoppingPicker(false)}
        >
          <View style={styles.modalWrap}>
            <View style={[styles.modal, { backgroundColor: colors.card }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Poranne powiadomienie o zakupach</Text>
              <DateTimePicker
                mode="time"
                display="spinner"
                is24Hour
                value={tempMorningTime}
                onChange={(_, date) => date && setTempMorningTime(date)}
                themeVariant={isDark ? 'dark' : 'light'}
              />
              <View style={styles.modalButtons}>
                <TouchableOpacity onPress={() => setShowShoppingPicker(false)} style={styles.modalBtn}>
                  <Text style={{ color: colors.subtext, fontWeight: '600' }}>Anuluj</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={confirmIosMorningTime} style={styles.modalBtn}>
                  <Text style={{ color: colors.primary, fontWeight: '700' }}>Zapisz</Text>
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
  list: { paddingBottom: 110 },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    gap: 6,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '700',
  },
  calendarCard: {
    marginHorizontal: 16,
    marginTop: 4,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
  },
  dayTitle: { fontSize: 16, fontWeight: '700' },
  counterPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  counterText: { fontSize: 12, fontWeight: '700' },
  leadSection: {
    marginHorizontal: 16,
    marginBottom: 10,
  },
  leadLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  leadRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  leadChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  leadChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inputRow: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 12 },
  input: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15 },
  addBtn: { width: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  taskBody: { flex: 1 },
  taskTitle: { fontSize: 15, fontWeight: '500' },
  strike: { textDecorationLine: 'line-through' },
  reminder: { fontSize: 12, marginTop: 3, fontWeight: '600' },
  empty: { textAlign: 'center', marginTop: 24, marginHorizontal: 24, fontSize: 14, lineHeight: 20 },
  alarmCard: {
    marginHorizontal: 16,
    marginTop: 6,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  alarmTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  alarmInfo: { flex: 1 },
  alarmTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  alarmTitle: { fontSize: 15, fontWeight: '700' },
  alarmSub: { fontSize: 12, marginTop: 2 },
  alarmTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  alarmTimeLabel: { fontSize: 13, fontWeight: '600' },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  timePillText: { fontSize: 15, fontWeight: '700' },
  modalWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  modal: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 24, paddingTop: 16 },
  modalTitle: { fontSize: 16, fontWeight: '700', marginHorizontal: 20, marginBottom: 8 },
  modalButtons: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24 },
  modalBtn: { paddingVertical: 10, paddingHorizontal: 8 },
});