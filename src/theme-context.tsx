import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { getAppSetting, setAppSetting } from '@/services/wallet-category-service';
import {
  darkColors,
  getTypography,
  lightColors,
  type AppThemeColors,
  type ThemePreference,
} from '@/theme';

interface AppThemeContextValue {
  mode: ThemePreference;
  isDark: boolean;
  colors: AppThemeColors;
  typography: ReturnType<typeof getTypography>;
  setMode: (next: ThemePreference) => Promise<void>;
}

const defaultValue: AppThemeContextValue = {
  mode: 'system',
  isDark: false,
  colors: lightColors,
  typography: getTypography(lightColors),
  setMode: async () => {},
};

const AppThemeContext = createContext<AppThemeContextValue>(defaultValue);

export function resolveIsDark(
  mode: ThemePreference,
  systemScheme: 'light' | 'dark' | null | undefined
): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return systemScheme === 'dark';
}

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemePreference>('system');

  useEffect(() => {
    let mounted = true;
    getAppSetting(db, 'theme_mode')
      .then((saved) => {
        if (!mounted) return;
        if (saved === 'light' || saved === 'dark' || saved === 'system') {
          setModeState(saved);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [db]);

  const setMode = useCallback(
    async (next: ThemePreference) => {
      setModeState(next);
      await setAppSetting(db, 'theme_mode', next);
    },
    [db]
  );

  const isDark = resolveIsDark(mode, systemScheme);

  const value = useMemo<AppThemeContextValue>(() => {
    const activeColors = isDark ? darkColors : lightColors;
    return {
      mode,
      isDark,
      colors: activeColors,
      typography: getTypography(activeColors),
      setMode,
    };
  }, [mode, isDark, setMode]);

  return (
    <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>
  );
}

export function useAppTheme(): AppThemeContextValue {
  return useContext(AppThemeContext);
}
