import { create } from "zustand";

interface ExpenseDraftState {
  lastCategory: string | null;
  setLastCategory: (category: string) => void;
}

export const useExpenseDraftStore = create<ExpenseDraftState>((set) => ({
  lastCategory: null,
  setLastCategory: (category) => set({ lastCategory: category }),
}));
