import React, { createContext, useContext, useMemo, useState } from 'react';

const light = {
  bg: '#F3F5F2',
  card: '#FFFFFF',
  cardTranslucent: 'rgba(255,255,255,0.82)',
  text: '#16201A',
  subtext: '#5B6760',
  muted: '#A3ACA6',
  primary: '#2F7A57',
  danger: '#C0453A',
  border: '#DDE3DE',
  overlay: 'rgba(255,255,255,0.10)',
};

const dark = {
  bg: '#0F1512',
  card: '#1A231E',
  cardTranslucent: 'rgba(18,26,22,0.78)',
  text: '#EAF1EC',
  subtext: '#9FAEA5',
  muted: '#5E6B63',
  primary: '#5BC08E',
  danger: '#E8776C',
  border: '#2A362F',
  overlay: 'rgba(0,0,0,0.45)',
};

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  // Tryb automatyczny (wschód/zachód słońca) ustawia ekran pogody;
  // ręczny wybór przełącznikiem ma pierwszeństwo, dopóki nie wrócisz do "Auto".
  const [autoDark, setAutoDark] = useState(false);
  const [manualDark, setManualDark] = useState(null); // null = tryb auto

  const value = useMemo(() => {
    const isDark = manualDark ?? autoDark;
    return {
      isDark,
      isAuto: manualDark === null,
      colors: isDark ? dark : light,
      setAutoDark,
      setManualDark,
      resetToAuto: () => setManualDark(null),
    };
  }, [autoDark, manualDark]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
