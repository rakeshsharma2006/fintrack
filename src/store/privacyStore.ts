import { create } from "zustand";
import { db } from "../lib/db";
import { SETTING_KEYS } from "../types";

interface PrivacyState {
  isPrivacyMode: boolean;
  initializePrivacyMode: () => Promise<void>;
  togglePrivacyMode: () => Promise<void>;
}

export const usePrivacyStore = create<PrivacyState>((set, get) => ({
  isPrivacyMode: false,

  initializePrivacyMode: async () => {
    try {
      const setting = await db.settings.get(SETTING_KEYS.PRIVACY_MODE);
      if (setting?.value === "true") {
        set({ isPrivacyMode: true });
      }
    } catch (e) {
      console.error("Failed to load privacy mode:", e);
    }
  },

  togglePrivacyMode: async () => {
    const current = get().isPrivacyMode;
    const next = !current;
    
    set({ isPrivacyMode: next });
    
    try {
      await db.settings.put({ key: SETTING_KEYS.PRIVACY_MODE, value: next ? "true" : "false" });
    } catch (e) {
      console.error("Failed to save privacy mode:", e);
    }
  }
}));
