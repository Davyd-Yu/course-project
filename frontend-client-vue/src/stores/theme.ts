import { defineStore } from 'pinia';
import { ref } from 'vue';

export type ThemeId = 'classic' | 'dark' | 'sepia' | 'emerald';

export interface ThemeOption {
  id: ThemeId;
  label: string;
}

export const THEMES: ThemeOption[] = [
  { id: 'classic', label: 'Світла (Класична)' },
  { id: 'dark', label: 'Темна (Нічна)' },
  { id: 'sepia', label: 'Бібліотечна (Сепія)' },
  { id: 'emerald', label: 'Смарагдова (Контрастна)' },
];

const STORAGE_KEY = 'library_ui_theme';

function isValidTheme(value: string | null): value is ThemeId {
  return value === 'classic' || value === 'dark' || value === 'sepia' || value === 'emerald';
}

export const useThemeStore = defineStore('theme', () => {
  const saved = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
  const current = ref<ThemeId>(isValidTheme(saved) ? saved : 'classic');

  function applyTheme(id: ThemeId) {
    current.value = id;
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = id;
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, id);
    }
  }

  function init() {
    applyTheme(current.value);
  }

  return {
    current,
    applyTheme,
    init,
  };
});
