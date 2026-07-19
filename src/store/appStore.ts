import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type AppTab = "dashboard" | "history" | "analytics" | "budget" | "wishlist" | "settings" | "recurring" | "calendar" | "split-bills" | "shared-wallets";

type PinState = "loading" | "setup" | "locked" | "unlocked";

interface AppState {
  // Auth
  pinState: PinState;
  isUnlocked: boolean;
  pinSkipped: boolean;

  // Navigation
  activeTab: AppTab;

  // Actions
  setPinState: (state: PinState) => void;
  unlock: () => void;
  lock: () => void;
  skipPin: () => void;
  setActiveTab: (tab: AppTab) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      // Initial state
      pinState: "loading",
      isUnlocked: false,
      pinSkipped: false,
      activeTab: "dashboard",

      // Auth actions
      setPinState: (state) => set({ pinState: state }),
      unlock: () => set({ isUnlocked: true, pinState: "unlocked" }),
      lock: () => set({ isUnlocked: false, pinState: "locked" }),
      skipPin: () => set({ pinSkipped: true, isUnlocked: true, pinState: "unlocked" }),

      // Navigation
      setActiveTab: (tab) => set({ activeTab: tab }),
    }),
    {
      name: "finance-app-state",
      storage: createJSONStorage(() => sessionStorage), // session-scoped; persist only tab
      partialize: (state) => ({ activeTab: state.activeTab }),
    }
  )
);
