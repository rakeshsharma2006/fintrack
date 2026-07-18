import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

interface ReminderState {
  dismissedReminderIds: string[];
  notificationsEnabled: boolean;
  
  dismissReminder: (id: string) => void;
  clearDismissed: () => void;
  setNotificationsEnabled: (enabled: boolean) => void;
}

export const useReminderStore = create<ReminderState>()(
  persist(
    (set) => ({
      dismissedReminderIds: [],
      notificationsEnabled: false,
      
      dismissReminder: (id) =>
        set((state) => ({
          dismissedReminderIds: [...state.dismissedReminderIds, id],
        })),
        
      clearDismissed: () => set({ dismissedReminderIds: [] }),
      
      setNotificationsEnabled: (enabled) => set({ notificationsEnabled: enabled }),
    }),
    {
      name: "finance-reminders-state",
      storage: createJSONStorage(() => sessionStorage), // Only persist dismissed IDs for the session
    }
  )
);
