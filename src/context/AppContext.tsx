import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AccentColor, AppLanguage, AppRoute, Settings, ThemeMode } from '../types/models';
import { getSettings, updateSettings } from '../lib/db';
import { runAutoBackupIfDue } from '../lib/backup';
import { applyAccentToDom } from '../lib/theme';
import { applyLanguageToDom, translate, type TranslationKey } from '../lib/i18n';
import { formatMinorCurrency } from '../lib/currency';

interface AppContextValue {
  settings: Settings | null;
  loading: boolean;
  dbError: string | null;
  activeRoute: AppRoute;
  setActiveRoute: (route: AppRoute) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  searchOpen: boolean;
  setSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;
  quickAction: 'expense' | 'sale' | null;
  setQuickAction: React.Dispatch<React.SetStateAction<'expense' | 'sale' | null>>;
  refreshKey: number;
  triggerRefresh: () => void;
  reloadSettings: () => Promise<void>;
  toggleTheme: () => Promise<void>;
  setAccentColor: (accent: AccentColor) => Promise<void>;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  t: (key: TranslationKey) => string;
  formatMoney: (amountMinor: number, options?: { showSign?: boolean }) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

function applyThemeToDom(mode: ThemeMode) {
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
  root.classList.toggle('dark', isDark);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickAction, setQuickAction] = useState<'expense' | 'sale' | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadSettings = useCallback(async () => {
    try {
      const loaded = await getSettings();
      setSettings(loaded);
      applyThemeToDom(loaded.theme);
      applyAccentToDom(loaded.accent_color);
      applyLanguageToDom(loaded.language);
      setDbError(null);
      if (loaded.is_setup_complete === 1) {
        void runAutoBackupIfDue()
          .then((backupPath) => {
            if (backupPath) {
              void getSettings().then(setSettings);
            }
          })
          .catch(() => undefined);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setDbError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadSettings();
  }, [reloadSettings]);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const toggleTheme = useCallback(async () => {
    if (!settings) return;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const currentlyDark =
      settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
    const nextTheme: ThemeMode = currentlyDark ? 'light' : 'dark';
    applyThemeToDom(nextTheme);
    const updated = await updateSettings({ theme: nextTheme });
    setSettings(updated);
  }, [settings]);

  const setAccentColor = useCallback(async (accent: AccentColor) => {
    applyAccentToDom(accent);
    const updated = await updateSettings({ accent_color: accent });
    setSettings(updated);
  }, []);

  const setLanguage = useCallback(async (language: AppLanguage) => {
    applyLanguageToDom(language);
    const updated = await updateSettings({ language });
    setSettings(updated);
  }, []);

  const t = useCallback(
    (key: TranslationKey) => translate(settings?.language, key),
    [settings?.language]
  );

  const formatMoney = useCallback(
    (amountMinor: number, options?: { showSign?: boolean }) => {
      if (!settings) return formatMinorCurrency(amountMinor, undefined, options);
      return formatMinorCurrency(amountMinor, settings, options);
    },
    [settings]
  );

  return (
    <AppContext.Provider
      value={{
        settings,
        loading,
        dbError,
        activeRoute,
        setActiveRoute,
        sidebarCollapsed,
        setSidebarCollapsed,
        searchOpen,
        setSearchOpen,
        quickAction,
        setQuickAction,
        refreshKey,
        triggerRefresh,
        reloadSettings,
        toggleTheme,
        setAccentColor,
        setLanguage,
        t,
        formatMoney,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
