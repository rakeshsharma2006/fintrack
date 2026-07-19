import { create } from "zustand";

interface TipsState {
  dismissedTipIds: Set<string>;
  dismissTip: (id: string) => void;
  resetDismissedTips: () => void;
}

export const useTipsStore = create<TipsState>((set) => ({
  dismissedTipIds: new Set<string>(),
  dismissTip: (id) =>
    set((state) => ({
      dismissedTipIds: new Set([...state.dismissedTipIds, id]),
    })),
  resetDismissedTips: () => set({ dismissedTipIds: new Set<string>() }),
}));
