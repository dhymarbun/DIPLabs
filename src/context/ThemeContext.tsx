import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import {
  darkColors,
  lightColors,
  ThemeColors,
  ThemeMode,
  ThemePreference,
} from '../theme/tokens';

type ThemeContextValue = {
  preference: ThemePreference;
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  bottomNavHidden: boolean;
  setBottomNavHidden: (hidden: boolean) => void;
  setPreference: (pref: ThemePreference) => void;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>('dark');
  const [bottomNavHidden, setBottomNavHidden] = useState<boolean>(false);

  const resolvedMode: ThemeMode =
    preference === 'system'
      ? systemScheme === 'light'
        ? 'light'
        : 'dark'
      : preference;

  const setMode = useCallback((mode: ThemeMode) => {
    setPreference(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference((prev) => {
      const effective =
        prev === 'system'
          ? systemScheme === 'light'
            ? 'light'
            : 'dark'
          : prev;
      return effective === 'dark' ? 'light' : 'dark';
    });
  }, [systemScheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      mode: resolvedMode,
      isDark: resolvedMode === 'dark',
      colors: resolvedMode === 'dark' ? darkColors : lightColors,
      bottomNavHidden,
      setBottomNavHidden,
      setPreference,
      setMode,
      toggleTheme,
    }),
    [preference, resolvedMode, bottomNavHidden, setMode, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      preference: 'dark',
      mode: 'dark',
      isDark: true,
      colors: darkColors,
      bottomNavHidden: false,
      setBottomNavHidden: () => {},
      setPreference: () => {},
      setMode: () => {},
      toggleTheme: () => {},
    };
  }
  return ctx;
}
