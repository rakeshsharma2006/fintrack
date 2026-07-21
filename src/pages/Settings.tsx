import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowsClockwise,
  Bell,
  CheckCircle,
  Circle,
  CircleNotch,
  Cloud,
  CloudSlash,
  CurrencyDollar,
  Database,
  Download,
  Eye,
  EyeSlash,
  FileCsv,
  FileText,
  Flask,
  GearSix,
  Lock,
  Palette,
  Moon,
  ShieldCheck,
  SignIn,
  SignOut,
  Spinner,
  Sun,
  Upload,
  Warning,
  WarningCircle,
  WarningOctagon,
  WifiSlash,
  X,
} from "@phosphor-icons/react";
import { endOfMonth, startOfMonth } from "date-fns";
import { db } from "../lib/db";
import { hashPin } from "../lib/crypto";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { fullSync } from "../services/syncService";
import { useReminderStore } from "../store/reminderStore";
import { useSyncStore } from "../store/syncStore";
import { SETTING_KEYS } from "../types";
import type { Transaction } from "../types";
import { MotionSwitch } from "../components/ui/MotionSwitch";
import { useToast } from "../components/ui/ToastProvider";
import { useThemeStore } from "../store/themeStore";
import { TipsPanel } from "../components/insights/TipsPanel";

interface SettingsRowProps {
  icon: React.ElementType;
  label: string;
  value?: string;
  iconBg?: string;
  iconColor?: string;
  id: string;
  onClick?: () => void;
  trailing?: React.ReactNode;
}

function SettingsRow({
  icon: Icon,
  label,
  value,
  iconBg = "bg-zinc-800",
  iconColor = "text-zinc-400",
  id,
  onClick,
  trailing,
}: SettingsRowProps) {
  return (
    <motion.button
      id={id}
      onClick={onClick}
      whileTap={{ scale: 0.98 }}
      className="w-full rounded-2xl bg-white px-4 py-3.5 text-left transition-colors hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-800"
    >
      <div className="flex items-center gap-4">
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconBg} ${iconColor}`}>
          <Icon size={18} weight="duotone" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-zinc-900 dark:text-white">{label}</p>
          {value && <p className="text-xs text-zinc-500">{value}</p>}
        </div>
        {trailing ?? <Icon size={16} weight="regular" className="text-zinc-400 dark:text-zinc-600" />}
      </div>
    </motion.button>
  );
}

export function Settings() {
  const { toast } = useToast();
  const { notificationsEnabled, setNotificationsEnabled } = useReminderStore();
  const { syncStatus, lastSyncedAt } = useSyncStore();
  const { theme, toggleTheme } = useThemeStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearInput, setClearInput] = useState("");
  const [isClearing, setIsClearing] = useState(false);
  const [showChangePIN, setShowChangePIN] = useState(false);
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinSuccess, setPinSuccess] = useState(false);
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSavingPin, setIsSavingPin] = useState(false);
  const [cloudEnabled, setCloudEnabled] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [showLoginForm, setShowLoginForm] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [isSendingLink, setIsSendingLink] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    db.settings.get("cloud_backup_enabled").then((setting) => {
      setCloudEnabled(setting?.value === "true");
    });
    if (!isSupabaseConfigured || !supabase) {
      setCurrentUser(null);
      return;
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      setCurrentUser(session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleChangePIN() {
    setPinError("");
    if (oldPin.length < 4) return setPinError("Enter your current PIN (min 4 digits)");
    if (newPin.length < 4) return setPinError("New PIN must be at least 4 digits");
    if (newPin !== confirmPin) return setPinError("New PINs don't match");

    setIsSavingPin(true);
    try {
      const stored = await db.settings.get(SETTING_KEYS.PIN_HASH);
      const oldHash = await hashPin(oldPin);
      if (stored?.value !== oldHash) {
        setPinError("Current PIN is incorrect");
        return;
      }
      const newHash = await hashPin(newPin);
      await db.settings.put({ key: SETTING_KEYS.PIN_HASH, value: newHash });
      setPinSuccess(true);
      setTimeout(() => {
        setShowChangePIN(false);
        setPinSuccess(false);
        setOldPin("");
        setNewPin("");
        setConfirmPin("");
      }, 1500);
    } catch {
      setPinError("Failed to update PIN");
    } finally {
      setIsSavingPin(false);
    }
  }

  const toggleCloudBackup = async () => {
    if (!isSupabaseConfigured || !supabase) {
      toast("Cloud backup is unavailable in this build because Supabase is not configured.", "warning");
      return;
    }
    if (!cloudEnabled && !currentUser) {
      setShowLoginForm(true);
      return;
    }
    const next = !cloudEnabled;
    setCloudEnabled(next);
    await db.settings.put({ key: "cloud_backup_enabled", value: String(next) });
    if (next) fullSync(true);
  };

  const signInWithEmail = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    if (!loginEmail.trim()) return;
    setIsSendingLink(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ email: loginEmail.trim() });
      if (error) throw error;
      setLinkSent(true);
    } catch (error: any) {
      toast(`Login error: ${error.message}`, "error");
    } finally {
      setIsSendingLink(false);
    }
  };

  const signOut = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    await supabase.auth.signOut();
    setCloudEnabled(false);
    await db.settings.put({ key: "cloud_backup_enabled", value: "false" });
  };

  const handleManualSync = async () => {
    if (!isSupabaseConfigured) {
      toast("Cloud sync is unavailable in this build because Supabase is not configured.", "warning");
      return;
    }
    setIsSyncing(true);
    try {
      await fullSync(true);
      toast("Sync complete!");
    } catch {
      toast("Sync failed", "error");
    } finally {
      setIsSyncing(false);
    }
  };

  const syncStatusLabel = () => {
    if (!navigator.onLine) return { Icon: WifiSlash, label: "Offline", color: "text-zinc-400" };
    if (syncStatus === "syncing" || isSyncing) return { Icon: CircleNotch, label: "Syncing...", color: "text-amber-400", spin: true };
    if (syncStatus === "error") return { Icon: WarningOctagon, label: "Sync Error", color: "text-red-400" };
    if (lastSyncedAt) return { Icon: Circle, label: `Synced ${new Date(lastSyncedAt).toLocaleTimeString()}`, color: "text-emerald-400", weight: "fill" as const };
    return { Icon: Circle, label: "Ready to sync", color: "text-emerald-400", weight: "fill" as const };
  };

  async function seedDemoData() {
    setIsDemoLoading(true);
    try {
      const categories = ["Food", "Travel", "Shopping", "Bills", "Entertainment", "Health"];
      const now = Date.now();
      const demoTxns = Array.from({ length: 40 }, () => ({
        id: crypto.randomUUID(),
        amount: Math.floor(Math.random() * 3000) + 100,
        type: (Math.random() > 0.15 ? "EXPENSE" : "INCOME") as "EXPENSE" | "INCOME",
        category: categories[Math.floor(Math.random() * categories.length)],
        currency_code: "INR",
        paymentMethod: "Cash" as const,
        notes: "",
        timestamp: now - Math.floor(Math.random() * 60) * 86400000,
        isRecurring: false,
        updated_at: now - Math.floor(Math.random() * 60) * 86400000,
        sync_status: "pending" as const,
        is_deleted: false,
      }));
      await db.transactions.bulkAdd(demoTxns);

      await db.budgets.bulkAdd([
        {
          id: crypto.randomUUID(),
          amount_limit: 15000,
          category: null,
          start_date: startOfMonth(new Date()).toISOString(),
          end_date: endOfMonth(new Date()).toISOString(),
          updated_at: Date.now(),
          sync_status: "pending" as const,
          is_deleted: false,
        },
        {
          id: crypto.randomUUID(),
          amount_limit: 4000,
          category: "Food",
          start_date: startOfMonth(new Date()).toISOString(),
          end_date: endOfMonth(new Date()).toISOString(),
          updated_at: Date.now(),
          sync_status: "pending" as const,
          is_deleted: false,
        },
      ]);

      await db.wishlist.bulkAdd([
        {
          id: crypto.randomUUID(),
          item_name: "MacBook Air",
          target_price: 90000,
          saved_amount: 32000,
          status: "PENDING" as const,
          updated_at: Date.now(),
          sync_status: "pending" as const,
          is_deleted: false,
        },
        {
          id: crypto.randomUUID(),
          item_name: "Vacation Trip",
          target_price: 25000,
          saved_amount: 25000,
          status: "PENDING" as const,
          updated_at: Date.now(),
          sync_status: "pending" as const,
          is_deleted: false,
        },
      ]);

      await db.recurring.bulkAdd([
        {
          id: crypto.randomUUID(),
          name: "Netflix",
          amount: 499,
          category: "Entertainment",
          due_day: 15,
          last_paid: null,
          updated_at: Date.now(),
          sync_status: "pending" as const,
          is_deleted: false,
        },
        {
          id: crypto.randomUUID(),
          name: "Rent",
          amount: 12000,
          category: "Bills",
          due_day: 5,
          last_paid: null,
          updated_at: Date.now(),
          sync_status: "pending" as const,
          is_deleted: false,
        },
      ]);

      toast("Demo data loaded");
    } catch (error) {
      console.error(error);
      toast("Error loading demo data", "error");
    } finally {
      setIsDemoLoading(false);
    }
  }

  async function clearAllData() {
    if (clearInput !== "DELETE") return;
    setIsClearing(true);
    try {
      await db.transaction("rw", db.transactions, db.budgets, db.wishlist, db.recurring, async () => {
        await db.transactions.clear();
        await db.budgets.clear();
        await db.wishlist.clear();
        await db.recurring.clear();
      });
      toast("All data cleared", "warning");
      setShowClearConfirm(false);
      setClearInput("");
    } catch (error) {
      console.error(error);
      toast("Error clearing data", "error");
    } finally {
      setIsClearing(false);
    }
  }

  async function exportBackup(format: "json" | "csv") {
    const data = {
      transactions: await db.transactions.toArray(),
      budgets: await db.budgets.toArray(),
      wishlist: await db.wishlist.toArray(),
      recurring: await db.recurring.toArray(),
      exportedAt: new Date().toISOString(),
      version: 1,
    };

    if (format === "json") {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      downloadBlob(blob, `finance-backup-${Date.now()}.json`);
      toast("Exported JSON");
      return;
    }

    const csv = convertTransactionsToCSV(data.transactions);
    const blob = new Blob([csv], { type: "text/csv" });
    downloadBlob(blob, `transactions-${Date.now()}.csv`);
    toast("Exported CSV");
  }

  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function convertTransactionsToCSV(txns: Transaction[]) {
    const headers = ["Date", "Type", "Category", "Amount", "Currency", "Payment Method", "Notes"];
    const rows = txns.map((tx) => [
      new Date(tx.timestamp).toLocaleDateString(),
      tx.type,
      tx.category,
      tx.amount,
      tx.currency_code,
      tx.paymentMethod,
      tx.notes || "",
    ]);
    return [headers, ...rows].map((row) => row.map((value) => `"${value}"`).join(",")).join("\n");
  }

  const handleFileSelect = (file: File) => {
    if (!file.name.endsWith(".json")) {
      toast("Only JSON files are supported", "warning");
      return;
    }
    setSelectedFile(file);
  };

  const handleImport = async () => {
    if (!selectedFile) return;
    setIsImporting(true);
    try {
      const text = await selectedFile.text();
      const data = JSON.parse(text);
      if (!data.transactions || !Array.isArray(data.transactions)) {
        throw new Error("Invalid backup file format");
      }

      await db.transaction("rw", db.transactions, db.budgets, db.wishlist, db.recurring, async () => {
        if (data.transactions) {
          await db.transactions.bulkPut(
            data.transactions.map((tx: any) => ({
              ...tx,
              paymentMethod: tx.paymentMethod ?? "Cash",
            })),
          );
        }
        if (data.budgets) await db.budgets.bulkPut(data.budgets);
        if (data.wishlist) await db.wishlist.bulkPut(data.wishlist);
        if (data.recurring) await db.recurring.bulkPut(data.recurring);
      });

      setSelectedFile(null);
      toast("Backup imported");
    } catch (error) {
      console.error(error);
      toast("Invalid backup file, please check the format", "error");
    } finally {
      setIsImporting(false);
    }
  };

  const handleToggleNotifications = async () => {
    if (!notificationsEnabled) {
      if (!("Notification" in window)) {
        toast("This browser does not support desktop notification", "warning");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        setNotificationsEnabled(true);
        toast("Notifications enabled");
      }
      return;
    }
    setNotificationsEnabled(false);
    toast("Notifications disabled", "warning");
  };

  const status = syncStatusLabel();

  return (
    <div className="space-y-6 px-4 py-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <div className="mb-4 flex items-center gap-3">
          <GearSix size={20} weight="duotone" className="text-zinc-400" />
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Settings</h2>
        </div>

        <div className="space-y-2">
          <SettingsRow
            id="settings-pin"
            icon={ShieldCheck}
            label="Change PIN"
            value="Update your security PIN"
            iconBg="bg-emerald-500/15"
            iconColor="text-emerald-400"
            onClick={() => {
              setShowChangePIN(true);
              setPinError("");
              setOldPin("");
              setNewPin("");
              setConfirmPin("");
            }}
          />
          <SettingsRow
            id="settings-currency"
            icon={CurrencyDollar}
            label="Currency"
            value="Indian Rupee (INR)"
            iconBg="bg-blue-500/15"
            iconColor="text-blue-400"
          />
          <SettingsRow
            id="settings-theme"
            icon={Palette}
            label="Theme"
            value={theme === "dark" ? "Dark" : "Light"}
            iconBg="bg-purple-500/15"
            iconColor="text-purple-400"
            onClick={() => {
              void toggleTheme();
            }}
            trailing={
              <div
                className="flex items-center gap-3"
                onClick={(event) => {
                  event.stopPropagation();
                }}
              >
                <motion.div
                  key={theme}
                  initial={{ opacity: 0, rotate: -45, scale: 0.8 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  transition={{ duration: 0.18 }}
                  className="text-amber-500 dark:text-sky-400"
                >
                  {theme === "dark" ? <Moon size={18} weight="fill" /> : <Sun size={18} weight="fill" />}
                </motion.div>
                <MotionSwitch
                  checked={theme === "dark"}
                  onCheckedChange={() => {
                    void toggleTheme();
                  }}
                  ariaLabel={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                />
              </div>
            }
          />
          <SettingsRow
            id="settings-notifications"
            icon={Bell}
            label="Notifications"
            value={notificationsEnabled ? "Enabled" : "Disabled"}
            iconBg="bg-amber-500/15"
            iconColor="text-amber-400"
            onClick={handleToggleNotifications}
          />
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }}>
        <div className="mb-4 mt-8 flex items-center gap-3">
          <Database size={20} weight="duotone" className="text-zinc-400" />
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Backup & Restore</h2>
        </div>

        <div className="mb-4 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="mb-1 text-sm font-semibold text-zinc-900 dark:text-white">Export Data</h3>
          <p className="mb-4 text-xs text-zinc-500">Download your data to keep a backup or analyze it elsewhere.</p>
          <div className="flex gap-3">
            <button
              onClick={() => exportBackup("json")}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-100 py-2.5 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700"
            >
              <FileText size={16} weight="duotone" className="text-emerald-400" />
              Export JSON
            </button>
            <button
              onClick={() => exportBackup("csv")}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-100 py-2.5 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700"
            >
              <FileCsv size={16} weight="duotone" className="text-blue-400" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
          <h3 className="mb-1 text-sm font-semibold text-white">Import Data</h3>
          <p className="mb-4 text-xs text-zinc-500">Restore from a JSON backup file. This will merge with your existing data.</p>

          <input
            type="file"
            accept=".json"
            className="hidden"
            ref={fileInputRef}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) handleFileSelect(file);
            }}
          />

          {!selectedFile ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setIsDragging(false);
                const file = event.dataTransfer.files?.[0];
                if (file) handleFileSelect(file);
              }}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging ? "border-emerald-500 bg-emerald-500/10" : "border-zinc-700 hover:border-zinc-500"
              }`}
            >
              <Upload size={24} weight="duotone" className="mx-auto mb-2 text-zinc-500" />
              <p className="text-sm text-zinc-400">Click or drag JSON file to import</p>
            </div>
          ) : (
            <div className="rounded-xl bg-zinc-800 p-3">
              <div className="mb-3 flex items-center justify-between">
                <span className="truncate pr-4 text-sm text-white">{selectedFile.name}</span>
                <button onClick={() => setSelectedFile(null)} className="text-xs text-zinc-500 hover:text-zinc-300">
                  Cancel
                </button>
              </div>
              <button
                onClick={handleImport}
                disabled={isImporting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-600 disabled:opacity-50"
              >
                {isImporting ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Importing...
                  </>
                ) : (
                  <>
                    <Download size={16} weight="duotone" />
                    Confirm Import
                  </>
                )}
              </button>
            </div>
          )}

        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }}>
        <div className="mb-4 mt-8 flex items-center gap-3">
          <Cloud size={20} weight="duotone" className="text-zinc-400" />
          <h2 className="text-lg font-bold text-white">Cloud Backup</h2>
        </div>

        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-white">Enable Cloud Backup</p>
              <p className="mt-0.5 text-xs text-zinc-500">
                {isSupabaseConfigured
                  ? "Sync data to Supabase when online"
                  : "Unavailable - Supabase is not configured for this build"}
              </p>
            </div>
            <MotionSwitch
              checked={isSupabaseConfigured && cloudEnabled}
              onCheckedChange={() => {
                void toggleCloudBackup();
              }}
              ariaLabel={cloudEnabled ? "Disable cloud backup" : "Enable cloud backup"}
              disabled={!isSupabaseConfigured}
            />
          </div>

          {!isSupabaseConfigured ? (
            <div className="rounded-xl border border-dashed border-zinc-700 p-4 text-xs text-zinc-400">
              Cloud Backup is not configured. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to enable login and sync.
            </div>
          ) : showLoginForm && !currentUser ? (
            <div className="space-y-3 rounded-xl bg-zinc-800 p-4">
              {!linkSent ? (
                <>
                  <p className="text-xs font-medium text-zinc-400">Enter your email to get a magic login link:</p>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(event) => setLoginEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    onClick={signInWithEmail}
                    disabled={isSendingLink || !loginEmail.trim()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-600 disabled:opacity-50"
                  >
                    {isSendingLink ? <CircleNotch className="h-4 w-4 animate-spin" /> : <SignIn className="h-4 w-4" />}
                    Send Magic Link
                  </button>
                </>
              ) : (
                <div className="py-2 text-center">
                  <CheckCircle className="mx-auto mb-2 h-8 w-8 text-emerald-500" />
                  <p className="text-sm font-medium text-white">Check your email!</p>
                  <p className="mt-1 text-xs text-zinc-500">Click the link to log in. Then enable Cloud Backup again.</p>
                  <button
                    onClick={() => {
                      setLinkSent(false);
                      setShowLoginForm(false);
                    }}
                    className="mt-2 text-xs text-zinc-500 underline"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          ) : null}

          {currentUser && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 rounded-xl bg-zinc-800 p-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20">
                  <span className="text-xs font-bold text-emerald-400">{currentUser.email?.[0]?.toUpperCase()}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-white">{currentUser.email}</p>
                  <div className={`mt-0.5 flex items-center gap-1.5 text-xs font-medium ${status.color}`}>
                    <status.Icon
                      size={12}
                      weight={status.weight ?? "duotone"}
                      className={status.spin ? "animate-spin" : undefined}
                    />
                    <span>{status.label}</span>
                  </div>
                </div>
                <button
                  onClick={handleManualSync}
                  disabled={isSyncing || syncStatus === "syncing" || !cloudEnabled}
                  className="rounded-lg bg-zinc-700 p-2 transition-colors hover:bg-zinc-600 disabled:opacity-40"
                  title="Sync Now"
                >
                  <ArrowsClockwise className={`h-4 w-4 text-white ${isSyncing || syncStatus === "syncing" ? "animate-spin" : ""}`} />
                </button>
              </div>
              <button onClick={signOut} className="flex w-full items-center justify-center gap-2 py-2 text-xs text-red-400 transition-colors hover:text-red-300">
                <SignOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}

          {isSupabaseConfigured && !currentUser && !showLoginForm && (
            <button
              onClick={() => setShowLoginForm(true)}
              className="flex w-full items-center justify-center gap-2 py-1 text-xs text-zinc-500 transition-colors hover:text-zinc-300"
            >
              <CloudSlash className="h-3.5 w-3.5" />
              Not logged in - tap to sign in
            </button>
          )}
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.2 }}>
        <div className="mb-4 mt-8 flex items-center gap-3">
          <Flask className="h-5 w-5 text-zinc-400" />
          <h2 className="text-lg font-bold text-white">Advanced & Demo</h2>
        </div>

        <div className="space-y-3">
          <button
            onClick={seedDemoData}
            disabled={isDemoLoading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900 py-3 text-sm font-medium text-emerald-400 transition-colors hover:bg-zinc-800 disabled:opacity-50"
          >
            {isDemoLoading ? <CircleNotch className="h-4 w-4 animate-spin" /> : <Flask className="h-4 w-4" />}
            Load Demo Data
          </button>

          <button
            onClick={() => setShowClearConfirm(true)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-500/20 bg-red-500/10 py-3 text-sm font-medium text-red-500 transition-colors hover:bg-red-500/20"
          >
            <WarningCircle className="h-4 w-4" />
            Clear All Data
          </button>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.24 }}>
        <div className="mb-4 mt-8 flex items-center gap-3">
          <Palette size={20} weight="duotone" className="text-zinc-400" />
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Insights</h2>
        </div>
        <TipsPanel mode="full" />
      </motion.div>

      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10">
              <WarningCircle className="h-6 w-6 text-red-500" />
            </div>
            <h3 className="mb-2 text-center text-lg font-bold text-white">Clear All Data?</h3>
            <p className="mb-6 text-center text-sm text-zinc-400">
              This action cannot be undone. All your transactions, budgets, wishlists, and recurring expenses will be permanently deleted.
            </p>
            <p className="mb-2 text-center text-xs font-semibold text-zinc-300">Type DELETE to confirm</p>
            <input
              type="text"
              value={clearInput}
              onChange={(event) => setClearInput(event.target.value)}
              placeholder="DELETE"
              className="mb-6 w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-center font-mono text-sm text-white focus:border-red-500 focus:outline-none"
            />
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowClearConfirm(false);
                  setClearInput("");
                }}
                className="flex-1 rounded-xl bg-zinc-800 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700"
              >
                Cancel
              </button>
              <button
                onClick={clearAllData}
                disabled={clearInput !== "DELETE" || isClearing}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-600 disabled:opacity-50 disabled:hover:bg-red-500"
              >
                {isClearing ? <Spinner size={16} weight="bold" className="animate-spin" /> : "Delete All"}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="pt-4 text-center">
        <p className="text-xs text-zinc-600">FinTrack v1.0.0 | Offline-first PWA</p>
      </motion.div>

      <AnimatePresence>
        {showChangePIN && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
            onClick={() => setShowChangePIN(false)}
          >
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-sm rounded-t-3xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl sm:rounded-3xl"
              style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
            >
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15">
                    <Lock size={20} weight="duotone" className="text-emerald-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">Change PIN</h3>
                </div>
                <button onClick={() => setShowChangePIN(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 hover:text-white">
                  <X size={16} weight="bold" />
                </button>
              </div>

              {pinSuccess ? (
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center gap-3 py-6">
                  <CheckCircle size={48} weight="fill" className="text-emerald-400" />
                  <p className="font-semibold text-emerald-400">PIN updated successfully!</p>
                </motion.div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">Current PIN</label>
                    <div className="relative">
                      <input
                        type={showOld ? "text" : "password"}
                        inputMode="numeric"
                        maxLength={6}
                        value={oldPin}
                        onChange={(event) => {
                          setOldPin(event.target.value.replace(/\D/g, ""));
                          setPinError("");
                        }}
                        placeholder="Enter current PIN"
                        className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-3 pr-12 text-sm tracking-widest text-white focus:border-emerald-500 focus:outline-none"
                      />
                      <button onClick={() => setShowOld((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                        {showOld ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">New PIN</label>
                    <div className="relative">
                      <input
                        type={showNew ? "text" : "password"}
                        inputMode="numeric"
                        maxLength={6}
                        value={newPin}
                        onChange={(event) => {
                          setNewPin(event.target.value.replace(/\D/g, ""));
                          setPinError("");
                        }}
                        placeholder="4-6 digits"
                        className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-3 pr-12 text-sm tracking-widest text-white focus:border-emerald-500 focus:outline-none"
                      />
                      <button onClick={() => setShowNew((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                        {showNew ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">Confirm New PIN</label>
                    <div className="relative">
                      <input
                        type={showConfirm ? "text" : "password"}
                        inputMode="numeric"
                        maxLength={6}
                        value={confirmPin}
                        onChange={(event) => {
                          setConfirmPin(event.target.value.replace(/\D/g, ""));
                          setPinError("");
                        }}
                        placeholder="Re-enter new PIN"
                        className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-3 pr-12 text-sm tracking-widest text-white focus:border-emerald-500 focus:outline-none"
                      />
                      <button onClick={() => setShowConfirm((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                        {showConfirm ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <AnimatePresence>
                    {pinError && (
                      <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-1.5 text-xs text-red-400">
                        <Warning size={14} weight="fill" />
                        {pinError}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={handleChangePIN}
                    disabled={isSavingPin}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 font-semibold text-white transition-colors hover:bg-emerald-600 disabled:opacity-60"
                  >
                    {isSavingPin ? (
                      <>
                        <Spinner size={18} weight="bold" className="animate-spin" />
                        Updating...
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={18} weight="fill" />
                        Update PIN
                      </>
                    )}
                  </motion.button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
