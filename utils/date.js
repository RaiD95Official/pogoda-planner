// Pomocnicze funkcje dat (lokalny czas urządzenia)

const pad = (n) => String(n).padStart(2, '0');

// Zwraca datę w formacie YYYY-MM-DD (taki format używa react-native-calendars)
export function toISODate(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Zamienia YYYY-MM-DD + godzinę z obiektu Date na pełny obiekt Date
export function combineDateAndTime(isoDate, time) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d, time.getHours(), time.getMinutes(), 0, 0);
}

export function formatTime(timestamp) {
  const d = new Date(timestamp);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Pora roku dla półkuli północnej
export function getSeason(date = new Date()) {
  const month = date.getMonth() + 1;
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}
