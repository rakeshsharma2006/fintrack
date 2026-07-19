import { create } from "zustand";
import { db } from "../lib/db";
import { SETTING_KEYS } from "../types";

export type ThemeMode = "dark" | "light";

interface ThemeState {
  theme: ThemeMode;
  isLoaded: boolean;
  initializeTheme: () => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

function applyTheme(theme: ThemeMode) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.style.colorScheme = theme;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: "dark",
  isLoaded: false,
  initializeTheme: async () => {
    const saved = await db.settings.get(SETTING_KEYS.THEME);
    const theme = saved?.value === "light" ? "light" : "dark";
    applyTheme(theme);
    set({ theme, isLoaded: true });
  },
  setTheme: async (theme) => {
    applyTheme(theme);
    set({ theme, isLoaded: true });
    await db.settings.put({ key: SETTING_KEYS.THEME, value: theme });
  },
  toggleTheme: async () => {
    const nextTheme = get().theme === "dark" ? "light" : "dark";
    await get().setTheme(nextTheme);
  },
}));
