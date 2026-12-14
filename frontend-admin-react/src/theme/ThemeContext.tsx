import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeId = 'classic' | 'dark' | 'sepia' | 'emerald';

export interface ThemeOption {
  id: ThemeId;
  label: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { id: 'classic', label: 'Світла (Класична)' },
  { id: 'dark', label: 'Темна (Нічна)' },
  { id: 'sepia', label: 'Бібліотечна (Сепія)' },
  { id: 'emerald', label: 'Смарагдова (Контрастна)' },
];

const STORAGE_KEY = 'library_admin_theme';

function readInitialTheme(): ThemeId {
  if (typeof window === 'undefined') return 'classic';
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'dark' || saved === 'sepia' || saved === 'emerald' || saved === 'classic') {
    return saved;
  }
  return 'classic';
}

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    const initial = readInitialTheme();
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = initial;
    }
    return initial;
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme: setThemeState }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
