import React, { createContext, useContext, useState } from 'react';

const AdminContext = createContext();

export const SEASON_PRESETS = [
  { id: null, label: 'Auto (z kalendarza)' },
  { id: 'spring', label: 'Wiosna' },
  { id: 'summer', label: 'Lato' },
  { id: 'autumn', label: 'Jesień' },
  { id: 'winter', label: 'Zima' },
];

export const WEATHER_PRESETS = {
  real: { id: 'real', label: 'Prawdziwa pogoda (API)', data: null },
  rain: {
    id: 'rain',
    label: 'Symulacja: Ulewa + Lottie',
    data: {
      city: 'Poznań (SYM)',
      temp: 11,
      feelsLike: 8,
      minTemp: 7,
      maxTemp: 13,
      humidity: 94,
      windSpeed: 6.5,
      description: 'intensywne opady deszczu',
      conditionId: 502,
      precipitation: 'rain',
      isNight: false,
      hourly: [
        { dt: 1, time: '16:00', temp: 11, icon: 'rainy', pop: 95 },
        { dt: 2, time: '19:00', temp: 9, icon: 'rainy', pop: 85 },
        { dt: 3, time: '22:00', temp: 8, icon: 'cloudy-night', pop: 40 },
      ],
    },
  },
  snow: {
    id: 'snow',
    label: 'Symulacja: Śnieżyca + Lottie',
    data: {
      city: 'Poznań (SYM)',
      temp: -4,
      feelsLike: -10,
      minTemp: -7,
      maxTemp: -2,
      humidity: 88,
      windSpeed: 8.2,
      description: 'obfite opady śniegu',
      conditionId: 602,
      precipitation: 'snow',
      isNight: true,
      hourly: [
        { dt: 1, time: '16:00', temp: -4, icon: 'snow', pop: 90 },
        { dt: 2, time: '19:00', temp: -6, icon: 'snow', pop: 80 },
        { dt: 3, time: '22:00', temp: -7, icon: 'cloudy-night', pop: 30 },
      ],
    },
  },
  wind: {
    id: 'wind',
    label: 'Symulacja: Wichura (Alert)',
    data: {
      city: 'Poznań (SYM)',
      temp: 14,
      feelsLike: 9,
      minTemp: 10,
      maxTemp: 16,
      humidity: 62,
      windSpeed: 19.4,
      description: 'silny porywisty wiatr',
      conditionId: 802,
      precipitation: null,
      isNight: false,
      hourly: [
        { dt: 1, time: '16:00', temp: 14, icon: 'partly-sunny', pop: 15 },
        { dt: 2, time: '19:00', temp: 12, icon: 'cloudy', pop: 20 },
      ],
    },
  },
  sunny: {
    id: 'sunny',
    label: 'Symulacja: Słoneczny dzień',
    data: {
      city: 'Poznań (SYM)',
      temp: 25,
      feelsLike: 26,
      minTemp: 17,
      maxTemp: 27,
      humidity: 44,
      windSpeed: 2.1,
      description: 'bezchmurnie i słonecznie',
      conditionId: 800,
      precipitation: null,
      isNight: false,
      hourly: [
        { dt: 1, time: '16:00', temp: 25, icon: 'sunny', pop: 0 },
        { dt: 2, time: '19:00', temp: 22, icon: 'sunny', pop: 0 },
      ],
    },
  },
};

export function AdminProvider({ children }) {
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [activePreset, setActivePreset] = useState('real');
  const [simulatedSeason, setSimulatedSeason] = useState(null);

  const loginAdmin = (id, password) => {
    const validId = process.env.EXPO_PUBLIC_ADMIN_ID;
    const validPass = process.env.EXPO_PUBLIC_ADMIN_PASS;

    if (!validId || !validPass) return false;

    if (id.trim() === validId && password === validPass) {
      setIsAdminLoggedIn(true);
      return true;
    }
    return false;
  };

  const logoutAdmin = () => {
    setIsAdminLoggedIn(false);
  };

  const simulatedWeather = WEATHER_PRESETS[activePreset]?.data || null;

  return (
    <AdminContext.Provider
      value={{
        isAdminLoggedIn,
        loginAdmin,
        logoutAdmin,
        activePreset,
        setActivePreset,
        simulatedWeather,
        simulatedSeason,
        setSimulatedSeason,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export const useAdmin = () => useContext(AdminContext);