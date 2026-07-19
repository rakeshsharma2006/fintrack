import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DownloadSimple, WifiSlash, X } from "@phosphor-icons/react";
import { db } from "./lib/db";
import { SETTING_KEYS } from "./types";
import { useAppStore } from "./store/appStore";
import { usePrivacyStore } from "./store/privacyStore";
import { PinSetup } from "./components/pin/PinSetup";
import { PinLock } from "./components/pin/PinLock";
import { AppShell } from "./components/layout/AppShell";
import { Dashboard } from "./pages/Dashboard";
import { HistoryPage } from "./pages/History";
import { Analytics } from "./pages/Analytics";
import { Budget } from "./pages/Budget";
import { Wishlist } from "./pages/Wishlist";
import { RecurringPage } from "./pages/Recurring";
import { Settings } from "./pages/Settings";
import { CalendarPage } from "./pages/Calendar";
import { SplitBills } from "./pages/SplitBills";
import { SharedWallets } from "./pages/SharedWallets";
import { fullSync } from "./services/syncService";
import { AppIcon } from "./components/ui/AppIcon";
import { ErrorBoundary } from "./components/ErrorBoundary";

const PAGE_MAP = {
  dashboard: Dashboard,
  history: HistoryPage,
  analytics: Analytics,
  budget: Budget,
  wishlist: Wishlist,
  calendar: CalendarPage,
  recurring: RecurringPage,
  settings: Settings,
  "split-bills": SplitBills,
  "shared-wallets": SharedWallets,
} as const;

function SplashScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090b] px-6">
      <motion.div
        animate={{ scale: [1, 1.05, 1] }}
        transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
        className="mb-5"
      >
        <AppIcon className="h-24 w-24" />
      </motion.div>
      <h1 className="text-2xl font-bold tracking-tight text-white">
        Fin<span className="text-emerald-400">Track</span>
      </h1>
    </div>
  );
}

function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const handler = (event: any) => {
      event.preventDefault();
      setDeferredPrompt(event);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!show) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") setShow(false);
    setDeferredPrompt(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -50 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed left-4 right-4 top-4 z-50 rounded-2xl bg-emerald-600 p-4 shadow-xl shadow-black/50"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-white">Install FinTrack for offline access</h3>
        <button onClick={() => setShow(false)} className="text-white/80 hover:text-white">
          <X size={16} weight="bold" />
        </button>
      </div>
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.96 }}
        onClick={handleInstall}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2 text-sm font-semibold text-emerald-900"
      >
        <DownloadSimple size={16} weight="bold" />
        Install App
      </motion.button>
    </motion.div>
  );
}

function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed left-0 right-0 top-0 z-40 flex items-center justify-center gap-2 bg-zinc-800 py-1.5 text-xs font-medium text-zinc-300"
    >
      <WifiSlash size={12} weight="bold" className="text-amber-500" />
      You are currently offline
    </motion.div>
  );
}

function PinLockScreen() {
  const { setPinState } = useAppStore();
  const [hash, setHash] = useState<string | null>(null);

  useEffect(() => {
    db.settings.get(SETTING_KEYS.PIN_HASH).then((setting) => {
      if (setting?.value) {
        setHash(setting.value);
      } else {
        setPinState("setup");
      }
    });
  }, [setPinState]);

  if (!hash) return <SplashScreen />;
  return <PinLock storedHash={hash} />;
}

export default function App() {
  const { pinState, activeTab, setPinState } = useAppStore();
  const { initializePrivacyMode } = usePrivacyStore();
  const ActivePage = PAGE_MAP[activeTab as keyof typeof PAGE_MAP];

  useEffect(() => {
    async function init() {
      await initializePrivacyMode();
      try {
        const setting = await db.settings.get(SETTING_KEYS.PIN_HASH);
        setPinState(setting?.value ? "locked" : "setup");
      } catch {
        console.error("DB error during PIN check");
        setPinState("setup");
      }
    }
    init();
  }, [setPinState, initializePrivacyMode]);

  const triggerSync = useCallback(async () => {
    const cloudBackupSetting = await db.settings.get("cloud_backup_enabled");
    if (cloudBackupSetting?.value !== "true") return;
    fullSync();
  }, []);

  useEffect(() => {
    if (pinState !== "unlocked") return;
    const handleOnline = () => triggerSync();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") triggerSync();
    };
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [pinState, triggerSync]);

  return (
    <>
      <OfflineIndicator />
      <InstallPrompt />
      <AnimatePresence mode="wait">
        {pinState === "loading" && (
          <motion.div key="loading" exit={{ opacity: 0, transition: { duration: 0.24 } }}>
            <SplashScreen />
          </motion.div>
        )}

        {pinState === "setup" && (
          <motion.div
            key="setup"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
          >
            <PinSetup />
          </motion.div>
        )}

        {pinState === "locked" && (
          <motion.div
            key="locked"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
          >
            <PinLockScreen />
          </motion.div>
        )}

        {pinState === "unlocked" && (
          <motion.div
            key="unlocked"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
          >
            <AppShell>
              <ErrorBoundary>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.24, ease: "easeInOut" }}
                  >
                    <ActivePage />
                  </motion.div>
                </AnimatePresence>
              </ErrorBoundary>
            </AppShell>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
