import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, WarningCircle, Info, Target, Repeat } from "@phosphor-icons/react";
import { getSmartReminders, type Reminder } from "../../services/reminderService";
import { useReminderStore } from "../../store/reminderStore";

const ICONS = {
  BUDGET: WarningCircle,
  RECURRING: Repeat,
  LOGGING: Info,
  GOAL: Target,
};

const BORDER_COLORS = {
  high: "border-l-red-500",
  medium: "border-l-amber-500",
  low: "border-l-zinc-500",
  positive: "border-l-emerald-500",
};

const ICON_COLORS = {
  high: "text-red-500",
  medium: "text-amber-500",
  low: "text-zinc-500",
  positive: "text-emerald-500",
};

export function ReminderBanners() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const { dismissedReminderIds, dismissReminder, notificationsEnabled } = useReminderStore();

  useEffect(() => {
    async function fetchReminders() {
      const allReminders = await getSmartReminders();
      const activeReminders = allReminders.filter((r) => !dismissedReminderIds.includes(r.id));
      setReminders(activeReminders);

      // Handle OS Notifications
      if (notificationsEnabled && "Notification" in window && Notification.permission === "granted") {
        const highPriority = activeReminders.filter((r) => r.severity === "high");
        if (highPriority.length > 0) {
          // Check if we already notified today to prevent spam
          const lastNotified = sessionStorage.getItem("last-notified-date");
          const todayStr = new Date().toDateString();
          if (lastNotified !== todayStr) {
            try {
              new Notification("Finance Tracker Alert", {
                body: highPriority[0].message,
              });
              sessionStorage.setItem("last-notified-date", todayStr);
            } catch (err) {
              console.error("Failed to show notification", err);
            }
          }
        }
      }
    }

    fetchReminders();
    // Poll occasionally (e.g. every minute) to keep fresh
    const interval = setInterval(fetchReminders, 60000);
    return () => clearInterval(interval);
  }, [dismissedReminderIds, notificationsEnabled]);

  if (reminders.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 mb-6">
      <AnimatePresence>
        {reminders.map((reminder) => {
          const Icon = ICONS[reminder.type];
          return (
            <motion.div
              key={reminder.id}
              initial={{ opacity: 0, x: -20, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, x: 0, height: "auto", marginBottom: 8 }}
              exit={{ opacity: 0, x: 20, height: 0, marginBottom: 0 }}
              className={`flex items-center justify-between rounded-lg border-y border-r border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 border-l-4 ${BORDER_COLORS[reminder.severity]}`}
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <Icon size={20} weight="duotone" className={`shrink-0 ${ICON_COLORS[reminder.severity]}`} />
                <span className="truncate text-sm font-medium text-zinc-800 dark:text-white">{reminder.message}</span>
              </div>
              <button
                onClick={() => dismissReminder(reminder.id)}
                className="shrink-0 p-1 text-zinc-500 transition-colors hover:text-zinc-700 dark:hover:text-zinc-300"
              >
                <X size={16} weight="bold" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
