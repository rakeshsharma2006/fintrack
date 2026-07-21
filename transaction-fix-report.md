# Transaction Form And List Fix Report

## Why the issues happened

- There is no separate Add Income form in this codebase; both income and expense use the same `AddExpenseModal`, so the missing fields were really a shared-modal issue.
- `notes` already existed, but it was hidden behind a small `+ Add note` reveal and only rendered as a single-line input, which made it look missing.
- `paymentMethod` was not implemented in the transaction type, Dexie schema, transaction service, or backup/demo paths, so it could not be captured or persisted.
- Transaction amount styling was duplicated across screens, which caused income/expense color treatment to drift between History, Dashboard, and Calendar rows.

## Changed files

- src/types/index.ts
- src/lib/db.ts
- src/services/transactionService.ts
- src/lib/transactionDisplay.ts
- src/components/dashboard/AddExpenseModal.tsx
- src/components/dashboard/QuickAddWidget.tsx
- src/pages/SplitBills.tsx
- src/services/recurringService.ts
- src/pages/Settings.tsx
- src/components/dashboard/TransactionList.tsx
- src/components/transactions/DayTransactionRow.tsx
- src/pages/History.tsx

## Final code

### src/types/index.ts

`$ext
// ─── Transaction ──────────────────────────────────────────────────────────────
export type TransactionType = "INCOME" | "EXPENSE";
export type PaymentMethod = "Cash" | "Card" | "UPI";

export interface Transaction {
  id: string;
  amount: number;
  type: TransactionType;
  category: string;
  currency_code: string; // default "INR"
  paymentMethod: PaymentMethod;
  notes: string;
  timestamp: number; // Unix ms
  isRecurring: boolean;
  updated_at: number;
  sync_status: "pending" | "synced";
  is_deleted?: boolean;
}

// ─── Budget ───────────────────────────────────────────────────────────────────
export interface Budget {
  id: string;
  amount_limit: number;
  category?: string | null; // null/undefined = overall budget
  start_date: string; // ISO date string
  end_date: string;   // ISO date string
  updated_at: number;
  sync_status: "pending" | "synced";
  is_deleted?: boolean;
}

// ─── Wishlist ─────────────────────────────────────────────────────────────────
export type WishlistStatus = "PENDING" | "PURCHASED";

export interface WishlistItem {
  id: string;
  item_name: string;
  target_price: number;
  saved_amount: number;
  category?: string;
  status: WishlistStatus;
  updated_at: number;
  sync_status: "pending" | "synced";
  is_deleted?: boolean;
}

// ─── Recurring ────────────────────────────────────────────────────────────────
export interface Recurring {
  id: string;
  name: string;
  amount: number;
  category: string;
  due_day: number; // 1–31
  last_paid: string | null; // ISO date string or null
  updated_at: number;
  sync_status: "pending" | "synced";
  is_deleted?: boolean;
}

// ─── Settings ─────────────────────────────────────────────────────────────────
export interface Setting {
  key: string;
  value: string;
}

// ─── Settings Keys ────────────────────────────────────────────────────────────
export const SETTING_KEYS = {
  PIN_HASH: "pin_hash",
  THEME: "theme",
  CURRENCY: "currency",
  PRIVACY_MODE: "privacy_mode",
} as const;

export type SettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS];

// ─── Split Bills ──────────────────────────────────────────────────────────────
export interface SplitParticipant {
  name: string;
  share: number;
  paid: boolean;
  is_me?: boolean;
}

export interface SplitBill {
  id: string;
  title: string;
  total_amount: number;
  participant_count: number;
  split_type: "EQUAL" | "CUSTOM";
  my_share: number;
  participants: SplitParticipant[];
  category: string;
  date: number; // Unix ms
  settled: boolean;
  sync_status: "pending" | "synced";
  updated_at: number;
  is_deleted?: boolean;
}

// ─── Shared Wallets ───────────────────────────────────────────────────────────
export interface SharedWallet {
  id: string;
  name: string;
  owner_id: string;
  invite_code: string;
  created_at: string;
}

export interface WalletMember {
  id: string;
  wallet_id: string;
  user_id: string;
  joined_at: string;
}

export interface WalletTransaction {
  id: string;
  wallet_id: string;
  user_id: string; // The user who added it
  amount: number;
  type: TransactionType;
  category: string;
  notes: string;
  timestamp: number; // Unix ms
  created_at: string;
}
```

### src/lib/db.ts

`$ext
import Dexie, { type Table } from "dexie";
import type { Transaction, Budget, WishlistItem, Recurring, Setting, SplitBill } from "../types";

export class FinanceDB extends Dexie {
  transactions!: Table<Transaction, string>;
  budgets!: Table<Budget, string>;
  wishlist!: Table<WishlistItem, string>;
  recurring!: Table<Recurring, string>;
  settings!: Table<Setting, string>;
  splitBills!: Table<SplitBill, string>;

  constructor() {
    super("FinanceDB");

    this.version(1).stores({
      // Primary key first, then indexed fields
      transactions: "id, type, category, currency_code, timestamp, isRecurring",
      budgets:      "id, category, start_date, end_date",
      wishlist:     "id, status",
      recurring:    "id, category, due_day",
      settings:     "key", // key-value store — key is the primary key
    });

    this.version(2).stores({
      transactions: "id, type, category, currency_code, timestamp, isRecurring, sync_status",
      budgets:      "id, category, start_date, end_date, sync_status",
      wishlist:     "id, status, sync_status",
      recurring:    "id, category, due_day, sync_status",
    }).upgrade(tx => {
      const now = Date.now();
      return Promise.all([
        tx.table("transactions").toCollection().modify(item => {
          item.sync_status = "pending";
          item.updated_at = now;
        }),
        tx.table("budgets").toCollection().modify(item => {
          item.sync_status = "pending";
          item.updated_at = now;
        }),
        tx.table("wishlist").toCollection().modify(item => {
          item.sync_status = "pending";
          item.updated_at = now;
        }),
        tx.table("recurring").toCollection().modify(item => {
          item.sync_status = "pending";
          item.updated_at = now;
        })
      ]);
    });

    this.version(3).stores({
      splitBills: "id, date, settled, sync_status"
    });

    this.version(4).stores({
      transactions: "id, type, category, currency_code, timestamp, isRecurring, sync_status",
      budgets: "id, category, start_date, end_date, sync_status",
      wishlist: "id, status, sync_status",
      recurring: "id, category, due_day, sync_status",
      settings: "key",
      splitBills: "id, date, settled, sync_status",
    }).upgrade((tx) => {
      return tx.table("transactions").toCollection().modify((item) => {
        item.paymentMethod = item.paymentMethod ?? "Cash";
      });
    });
  }
}

/** Singleton DB instance — import this everywhere */
export const db = new FinanceDB();
```

### src/services/transactionService.ts

`$ext
import { v4 as uuidv4 } from "uuid";
import { db } from "../lib/db";
import type { PaymentMethod, Transaction, TransactionType } from "../types";

export const transactionService = {
  /**
   * Adds a new transaction to the database.
   */
  async addTransaction(
    amount: number,
    type: TransactionType,
    category: string,
    notes: string = "",
    currency_code: string = "INR",
    timestamp: number = Date.now(),
    paymentMethod: PaymentMethod = "Cash"
  ): Promise<string> {
    const newTransaction: Transaction = {
      id: uuidv4(),
      amount,
      type,
      category,
      currency_code,
      paymentMethod,
      notes,
      timestamp,
      isRecurring: false,
      updated_at: Date.now(),
      sync_status: "pending",
      is_deleted: false,
    };
    return db.transactions.add(newTransaction);
  },

  /**
   * Retrieves all transactions, sorted by timestamp descending.
   */
  async getTransactions(limit?: number): Promise<Transaction[]> {
    let query = db.transactions.orderBy("timestamp").reverse().filter(t => !t.is_deleted);
    if (limit) {
      return query.limit(limit).toArray();
    }
    return query.toArray();
  },

  /**
   * Updates an existing transaction.
   */
  async updateTransaction(id: string, updates: Partial<Transaction>): Promise<number> {
    return db.transactions.update(id, {
      ...updates,
      updated_at: Date.now(),
      sync_status: "pending"
    });
  },

  /**
   * Deletes a transaction by ID.
   */
  async deleteTransaction(id: string): Promise<number> {
    return db.transactions.update(id, { is_deleted: true, sync_status: "pending", updated_at: Date.now() });
  },

  /**
   * Gets the top 3 most frequently used expense categories.
   * Scans history to provide quick-add shortcuts.
   */
  async getTopExpenseCategories(): Promise<string[]> {
    const expenses = await db.transactions
      .where("type")
      .equals("EXPENSE")
      .filter(t => !t.is_deleted)
      .toArray();

    const counts: Record<string, number> = {};
    expenses.forEach((tx) => {
      counts[tx.category] = (counts[tx.category] || 0) + 1;
    });

    // Sort descending by count
    const sorted = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([cat]) => cat);

    // Provide fallbacks if not enough data
    const fallbacks = ["Food", "Travel", "Shopping"];
    const result = new Set([...sorted, ...fallbacks]);
    
    return Array.from(result).slice(0, 3);
  },
};
```

### src/lib/transactionDisplay.ts

`$ext
import { TrendDown, TrendUp } from "@phosphor-icons/react";
import type { TransactionType } from "../types";

export function getTransactionAmountDisplay(type: TransactionType) {
  if (type === "INCOME") {
    return {
      sign: "+",
      colorClass: "text-emerald-400",
      Icon: TrendUp,
    };
  }

  return {
    sign: "-",
    colorClass: "text-red-400",
    Icon: TrendDown,
  };
}
```

### src/components/dashboard/AddExpenseModal.tsx

`$ext
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Check, Spinner, Microphone } from "@phosphor-icons/react";
import { transactionService } from "../../services/transactionService";
import { useToast } from "../ui/ToastProvider";
import { db } from "../../lib/db";
import { useExpenseDraftStore } from "../../store/expenseDraftStore";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { parseVoiceInput } from "../../services/voiceParseService";
import type { PaymentMethod } from "../../types";

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES = ["Food", "Travel", "Shopping", "Entertainment", "Utilities", "Health", "Other"];
const CURRENCIES = ["INR", "USD", "EUR", "GBP"];
const PAYMENT_METHODS: PaymentMethod[] = ["Cash", "Card", "UPI"];

export function AddExpenseModal({ isOpen, onClose }: AddExpenseModalProps) {
  const { toast } = useToast();
  const amountInputRef = useRef<HTMLInputElement>(null);
  const { lastCategory, setLastCategory } = useExpenseDraftStore();
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [currency, setCurrency] = useState("INR");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const { isListening, transcript, startListening, isVoiceSupported, setTranscript } = useVoiceInput();

  const handleVoice = () => {
    if (!isVoiceSupported) {
      toast("Voice input requires Chrome or Edge browser");
      return;
    }
    startListening();
  };

  useEffect(() => {
    if (transcript && !isListening) {
      const { amount: parsedAmount, category: parsedCategory } = parseVoiceInput(transcript);
      if (parsedAmount) {
        setAmount(parsedAmount.toString());
      }
      if (parsedCategory) {
        setCategory(parsedCategory);
      }
      if (!parsedAmount && !parsedCategory) {
        toast("Couldn't detect amount, please enter manually");
      }
    }
  }, [transcript, isListening, toast]);

  useEffect(() => {
    if (!isOpen) {
      setTranscript("");
      return;
    }

    setDate(new Date().toISOString().split("T")[0]);
    setPaymentMethod("Cash");
    setNotes("");

    const timer = window.setTimeout(() => {
      amountInputRef.current?.focus();
      amountInputRef.current?.select();
    }, 120);

    if (lastCategory) {
      setCategory(lastCategory);
      return () => window.clearTimeout(timer);
    }

    void db.transactions
      .orderBy("timestamp")
      .reverse()
      .filter((tx) => !tx.is_deleted)
      .first()
      .then((tx) => {
        if (tx?.category) setCategory(tx.category);
      });

    return () => window.clearTimeout(timer);
  }, [isOpen, lastCategory]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || isNaN(Number(amount)) || isSaving) return;

    setIsSaving(true);
    try {
      const [year, month, day] = date.split("-");
      const timestamp = new Date(Number(year), Number(month) - 1, Number(day)).getTime();

      await transactionService.addTransaction(
        Number(amount),
        type,
        category,
        notes,
        currency,
        timestamp,
        paymentMethod
      );

      setAmount("");
      setNotes("");
      setLastCategory(category);
      toast(type === "INCOME" ? "Income added" : "Transaction added");
      onClose();
    } catch {
      toast("Unable to save transaction", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: "100%" }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-zinc-950"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
            <button
              onClick={onClose}
              disabled={isSaving}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400"
            >
              <X size={20} weight="bold" />
            </button>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">New Transaction</h2>
            <div className="w-10" /> {/* Spacer */}
          </div>

          {/* Form */}
          <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 flex flex-col gap-6 pb-24">
            
            {/* Amount & Currency */}
            <div className="flex flex-col items-center py-6">
              <div className="flex items-baseline gap-2">
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="appearance-none bg-transparent text-xl font-medium text-zinc-500 outline-none dark:text-zinc-400"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-white">
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  ref={amountInputRef}
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-[180px] bg-transparent text-center text-5xl font-bold text-zinc-900 outline-none dark:text-white"
                  required
                />
              </div>
              <div className="mt-4 flex flex-col items-center">
                <motion.button
                  type="button"
                  animate={isListening ? { scale: [1, 1.2, 1] } : {}}
                  transition={{ repeat: isListening ? Infinity : 0, duration: 1 }}
                  onClick={handleVoice}
                  className={`p-3 rounded-full ${
                    isListening
                      ? "bg-red-500/20 text-red-500"
                      : isVoiceSupported
                      ? "bg-zinc-100 text-zinc-400 dark:bg-zinc-900 hover:text-emerald-500"
                      : "bg-zinc-100/50 text-zinc-300 dark:bg-zinc-900/50 dark:text-zinc-600"
                  } transition-colors`}
                  title={isVoiceSupported ? "Voice Input" : "Voice input requires Chrome/Edge"}
                >
                  <Microphone size={24} weight={isListening ? "fill" : "regular"} />
                </motion.button>
                {isListening && <div className="text-xs text-red-500 mt-2 font-medium">Listening...</div>}
                {transcript && <div className="text-xs text-zinc-400 italic mt-2">Heard: "{transcript}"</div>}
              </div>
            </div>

            {/* Type Toggle */}
            <div className="flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setType("EXPENSE")}
                disabled={isSaving}
                className={`flex-1 rounded-lg py-2.5 text-sm font-medium transition-colors ${
                  type === "EXPENSE"
                    ? "bg-red-500/20 text-red-500 ring-1 ring-red-500/20"
                    : "text-zinc-400"
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => setType("INCOME")}
                disabled={isSaving}
                className={`flex-1 rounded-lg py-2.5 text-sm font-medium transition-colors ${
                  type === "INCOME"
                    ? "bg-emerald-500/20 text-emerald-500 ring-1 ring-emerald-500/20"
                    : "text-zinc-400"
                }`}
              >
                Income
              </button>
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <label className="pl-1 text-xs font-medium uppercase tracking-wider text-zinc-500">
                Category
              </label>
              <div className="flex items-center gap-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-zinc-200 bg-white px-4 py-3.5 text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-[148px] rounded-xl border border-zinc-200 bg-white px-3 py-3 text-sm text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-1.5">
              <label className="pl-1 text-xs font-medium uppercase tracking-wider text-zinc-500">
                Payment Method
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((method) => {
                  const isActive = paymentMethod === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      disabled={isSaving}
                      className={`rounded-xl border px-3 py-3 text-sm font-medium transition-colors ${
                        isActive
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500"
                          : "border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                      }`}
                    >
                      {method}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="pl-1 text-xs font-medium uppercase tracking-wider text-zinc-500">
                Notes
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note"
                rows={3}
                className="w-full resize-none rounded-xl border border-zinc-200 bg-white px-4 py-3.5 text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </div>

            {/* Submit */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={isSaving}
              className="mt-4 w-full py-4 bg-emerald-500 text-white font-semibold rounded-2xl flex items-center justify-center gap-2"
            >
              {isSaving ? (
                <>
                  <Spinner size={20} weight="bold" className="animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Check size={20} weight="bold" /> Save Transaction
                </>
              )}
            </motion.button>

          </form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
```

### src/components/dashboard/QuickAddWidget.tsx

`$ext
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Spinner, X, Microphone } from "@phosphor-icons/react";
import { transactionService } from "../../services/transactionService";
import { NumericKeypad } from "../pin/NumericKeypad";
import { CategoryIcon, getCategoryConfig } from "../../lib/categoryConfig";
import { useToast } from "../ui/ToastProvider";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { parseVoiceInput } from "../../services/voiceParseService";

export function QuickAddWidget() {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [topCategories, setTopCategories] = useState<string[]>(["Food", "Travel", "Shopping"]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { isListening, transcript, startListening, isVoiceSupported, setTranscript } = useVoiceInput();

  const handleVoice = () => {
    if (!isVoiceSupported) {
      toast("Voice input requires Chrome or Edge browser");
      return;
    }
    startListening();
  };

  useEffect(() => {
    if (transcript && !isListening) {
      const { amount: parsedAmount, category: parsedCategory } = parseVoiceInput(transcript);
      if (parsedAmount) {
        setAmount(parsedAmount.toString());
      }
      if (parsedCategory) {
        setSelectedCategory(parsedCategory);
      }
      if (!parsedAmount && !parsedCategory) {
        toast("Couldn't detect amount, please enter manually");
      }
    }
  }, [transcript, isListening, toast]);

  useEffect(() => {
    if (isOpen) {
      transactionService.getTopExpenseCategories().then(setTopCategories);
    }
  }, [isOpen]);

  const handleOpen = () => setIsOpen(true);
  const handleClose = () => {
    setIsOpen(false);
    setSelectedCategory(null);
    setAmount("");
    setTranscript("");
  };

  const handleSave = async () => {
    if (!selectedCategory || !amount || isSaving) return;
    setIsSaving(true);
    try {
      await transactionService.addTransaction(Number(amount), "EXPENSE", selectedCategory, "", "INR", Date.now(), "Cash");
      toast("Expense saved");
      handleClose();
    } catch {
      toast("Unable to save expense", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const selectedConfig = selectedCategory ? getCategoryConfig(selectedCategory) : null;

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.96 }}
        onClick={handleOpen}
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/30"
      >
        <Plus size={28} weight="bold" />
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl border-t border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
              style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
            >
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {selectedConfig && selectedCategory && (
                    <CategoryIcon category={selectedCategory} size={18} />
                  )}
                  <h3 className="text-xl font-semibold text-zinc-900 dark:text-white">
                    {selectedCategory ? `Add ${selectedCategory}` : "Quick Add Expense"}
                  </h3>
                </div>
                <button
                  onClick={handleClose}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition-colors hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
                >
                  <X size={20} weight="bold" />
                </button>
              </div>

              {transcript && (
                <div className="mb-4 text-center text-sm italic text-zinc-500 dark:text-zinc-400">
                  Heard: "{transcript}"
                </div>
              )}

              {!selectedCategory ? (
                <div className="grid grid-cols-3 gap-3">
                  {topCategories.map((cat) => {
                    const config = getCategoryConfig(cat);
                    return (
                      <motion.button
                        key={cat}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setSelectedCategory(cat)}
                        className="flex flex-col items-center gap-2.5 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 transition-colors hover:bg-zinc-100 dark:border-zinc-700/50 dark:bg-zinc-800/50 dark:hover:bg-zinc-800"
                      >
                        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${config.bgClass}`}>
                          <config.Icon size={24} weight="duotone" className={config.textClass} />
                        </div>
                        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{cat}</span>
                      </motion.button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="mb-8 flex h-12 items-center gap-4 text-4xl font-bold tracking-tight text-zinc-900 dark:text-white">
                    <span>₹ {amount || "0"}</span>
                    <motion.button
                      animate={isListening ? { scale: [1, 1.2, 1] } : {}}
                      transition={{ repeat: isListening ? Infinity : 0, duration: 1 }}
                      onClick={handleVoice}
                      className={`rounded-full p-3 transition-colors ${
                        isListening
                          ? "bg-red-500/20 text-red-500"
                          : isVoiceSupported
                            ? "bg-zinc-100 text-zinc-500 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
                            : "bg-zinc-100/70 text-zinc-400 dark:bg-zinc-800/50 dark:text-zinc-600"
                      }`}
                      title={isVoiceSupported ? "Voice Input" : "Voice input requires Chrome/Edge"}
                    >
                      <Microphone size={24} weight={isListening ? "fill" : "regular"} />
                    </motion.button>
                  </div>
                  {isListening && <div className="mb-2 text-xs font-medium text-red-500">Listening...</div>}
                  <div className="w-full max-w-[280px]">
                    <NumericKeypad
                      onDigit={(val) => {
                        if (amount.length < 8) setAmount((prev) => prev + val);
                      }}
                      onDelete={() => setAmount((prev) => prev.slice(0, -1))}
                    />
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleSave}
                    disabled={!amount || isSaving}
                    className="mt-6 w-full rounded-2xl bg-emerald-500 py-4 font-semibold text-white transition-colors hover:bg-emerald-600 disabled:bg-zinc-200 disabled:text-zinc-500 dark:disabled:bg-zinc-800"
                  >
                    {isSaving ? <Spinner size={20} weight="bold" className="mx-auto animate-spin" /> : "Save Expense"}
                  </motion.button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
```

### src/pages/SplitBills.tsx

`$ext
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, UsersThree, Trash, Check, CheckCircle, Circle } from "@phosphor-icons/react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import { v4 as uuidv4 } from "uuid";
import confetti from "canvas-confetti";
import { CATEGORY_CONFIG, CategoryIcon } from "../lib/categoryConfig";
import { BlurAmount } from "../components/ui/BlurAmount";
import type { SplitBill, SplitParticipant } from "../types";

function calculateEqualSplit(total: number, count: number): number {
  return Math.round((total / count) * 100) / 100;
}

function validateCustomSplit(participants: { share: number }[], total: number): boolean {
  const sum = participants.reduce((acc, p) => acc + (p.share || 0), 0);
  return Math.abs(sum - total) < 0.01;
}

const COLORS = [
  "bg-blue-500", "bg-emerald-500", "bg-purple-500", "bg-orange-500",
  "bg-pink-500", "bg-indigo-500", "bg-rose-500", "bg-cyan-500"
];
function getInitials(name: string) {
  return name.substring(0, 2).toUpperCase();
}
function getColorForName(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return COLORS[Math.abs(hash) % COLORS.length];
}

export function SplitBills() {
  const splitBills = useLiveQuery(() => db.splitBills.filter(b => !b.is_deleted).reverse().sortBy("date")) || [];
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [splitType, setSplitType] = useState<"EQUAL" | "CUSTOM">("EQUAL");
  const [category, setCategory] = useState("Food");
  
  // Equal Split State
  const [participantCount, setParticipantCount] = useState("2");
  
  // Custom Split State
  const [participants, setParticipants] = useState<SplitParticipant[]>([
    { name: "Me", share: 0, paid: true, is_me: true },
    { name: "Friend", share: 0, paid: false }
  ]);

  const numAmount = parseFloat(totalAmount) || 0;
  
  const customSum = useMemo(() => {
    return participants.reduce((acc, p) => acc + (p.share || 0), 0);
  }, [participants]);

  const handleSave = async () => {
    if (!title || numAmount <= 0) return;
    
    let finalParticipants: SplitParticipant[] = [];
    let myShare = 0;

    if (splitType === "EQUAL") {
      const count = parseInt(participantCount) || 2;
      const share = calculateEqualSplit(numAmount, count);
      finalParticipants = Array.from({ length: count }).map((_, i) => ({
        name: i === 0 ? "Me" : `Person ${i + 1}`,
        share,
        paid: i === 0, // I've paid my own share automatically
        is_me: i === 0
      }));
      myShare = share;
    } else {
      if (!validateCustomSplit(participants, numAmount)) {
        alert("Total shares must equal the total amount.");
        return;
      }
      finalParticipants = participants;
      const me = participants.find(p => p.is_me);
      if (!me) {
        alert("Please mark one participant as 'Me'.");
        return;
      }
      myShare = me.share;
    }

    const newSplit: SplitBill = {
      id: uuidv4(),
      title,
      total_amount: numAmount,
      participant_count: finalParticipants.length,
      split_type: splitType,
      my_share: myShare,
      participants: finalParticipants,
      category,
      date: Date.now(),
      settled: finalParticipants.every(p => p.paid),
      sync_status: "pending",
      updated_at: Date.now()
    };

    // Save Split Bill
    await db.splitBills.add(newSplit);

    // Save Transaction for user's share
    await db.transactions.add({
      id: uuidv4(),
      type: "EXPENSE",
      amount: myShare,
      category,
      currency_code: "INR",
      paymentMethod: "Cash",
      notes: `Split: ${title}`,
      timestamp: Date.now(),
      isRecurring: false,
      sync_status: "pending",
      updated_at: Date.now(),
      is_deleted: false,
    });

    if (newSplit.settled) fireConfetti();

    // Reset and close
    setTitle("");
    setTotalAmount("");
    setParticipantCount("2");
    setSplitType("EQUAL");
    setParticipants([
      { name: "Me", share: 0, paid: true, is_me: true },
      { name: "Friend", share: 0, paid: false }
    ]);
    setShowAddForm(false);
  };

  const togglePaid = async (billId: string, pIdx: number) => {
    const bill = await db.splitBills.get(billId);
    if (!bill) return;

    const newParticipants = [...bill.participants];
    newParticipants[pIdx].paid = !newParticipants[pIdx].paid;
    
    const allPaid = newParticipants.every(p => p.paid);
    const wasSettled = bill.settled;

    await db.splitBills.update(billId, {
      participants: newParticipants,
      settled: allPaid,
      updated_at: Date.now(),
      sync_status: "pending"
    });

    if (allPaid && !wasSettled) fireConfetti();
  };

  const deleteBill = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await db.splitBills.update(id, { is_deleted: true, sync_status: "pending", updated_at: Date.now() });
  };

  const fireConfetti = () => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ["#34d399", "#10b981", "#059669"]
    });
  };

  return (
    <div className="min-h-screen px-4 pb-32 pt-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Split Bills</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Calculate & track shared expenses</p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/20 active:scale-95"
        >
          <Plus size={20} weight="bold" />
        </button>
      </div>

      {splitBills.length === 0 && !showAddForm ? (
        <div className="mt-12 flex flex-col items-center justify-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-900 text-zinc-400">
            <UsersThree size={32} />
          </div>
          <h3 className="mb-1 text-lg font-semibold">No split bills yet</h3>
          <p className="mb-6 text-sm text-zinc-500 dark:text-zinc-400 max-w-[200px]">
            Add a shared expense to track who owes what.
          </p>
          <button
            onClick={() => setShowAddForm(true)}
            className="rounded-xl bg-zinc-900 px-6 py-2.5 text-sm font-semibold text-white dark:bg-white dark:text-zinc-900"
          >
            Create Split
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence>
            {splitBills.map(bill => (
              <motion.div
                key={bill.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={() => setExpandedId(expandedId === bill.id ? null : bill.id)}
                className={`relative overflow-hidden rounded-2xl border bg-white p-4 transition-all dark:bg-zinc-900 ${
                  bill.settled ? "border-emerald-200 dark:border-emerald-900/50" : "border-zinc-200 dark:border-zinc-800"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                      <CategoryIcon category={bill.category} />
                    </div>
                    <div>
                      <h3 className="font-semibold">{bill.title}</h3>
                      <p className="text-xs text-zinc-500">
                        {new Date(bill.date).toLocaleDateString()} • {bill.participant_count} people
                      </p>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-2">
                    <div>
                      <div className="font-bold">
                        ₹<BlurAmount value={bill.total_amount} />
                      </div>
                      <div className="text-xs text-emerald-600 dark:text-emerald-400">
                        You paid: ₹<BlurAmount value={bill.my_share} />
                      </div>
                    </div>
                    <button onClick={(e) => deleteBill(bill.id, e)} className="p-2 text-red-500 rounded-full hover:bg-red-50 dark:hover:bg-red-500/10">
                       <Trash size={18} />
                    </button>
                  </div>
                </div>

                <AnimatePresence>
                  {expandedId === bill.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800 space-y-3"
                    >
                      {bill.participants.map((p, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white ${getColorForName(p.name)}`}>
                              {getInitials(p.name)}
                            </div>
                            <span className="text-sm font-medium">{p.name} {p.is_me && "(You)"}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold">₹<BlurAmount value={p.share} /></span>
                            <button
                              onClick={(e) => { e.stopPropagation(); togglePaid(bill.id, idx); }}
                              className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                                p.paid ? "bg-emerald-500 text-white" : "bg-zinc-100 text-zinc-400 dark:bg-zinc-800"
                              }`}
                            >
                              {p.paid ? <Check size={14} weight="bold" /> : <Circle size={14} weight="bold" />}
                            </button>
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Add Form Modal */}
      <AnimatePresence>
        {showAddForm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowAddForm(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-zinc-950 pb-safe max-h-[85vh] overflow-y-auto"
            >
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-bold">New Split</h2>
                <button
                  onClick={() => setShowAddForm(false)}
                  className="rounded-full bg-zinc-100 p-2 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400"
                >
                  <X size={20} weight="bold" />
                </button>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-500">Bill Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Dinner at XYZ"
                    className="w-full rounded-xl border-none bg-zinc-100 px-4 py-3 text-base font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-zinc-900 dark:text-white"
                  />
                </div>

                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-500">Total Amount</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400">₹</span>
                      <input
                        type="number"
                        value={totalAmount}
                        onChange={e => setTotalAmount(e.target.value)}
                        placeholder="0"
                        className="w-full rounded-xl border-none bg-zinc-100 py-3 pl-8 pr-4 text-base font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-zinc-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <div className="flex-1">
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-500">Category</label>
                    <select
                      value={category}
                      onChange={e => setCategory(e.target.value)}
                      className="w-full rounded-xl border-none bg-zinc-100 px-4 py-3 text-base font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-zinc-900 dark:text-white appearance-none"
                    >
                      {Object.keys(CATEGORY_CONFIG).map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-900">
                  <button
                    onClick={() => setSplitType("EQUAL")}
                    className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                      splitType === "EQUAL" ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white" : "text-zinc-500"
                    }`}
                  >
                    Equal Split
                  </button>
                  <button
                    onClick={() => setSplitType("CUSTOM")}
                    className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                      splitType === "CUSTOM" ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white" : "text-zinc-500"
                    }`}
                  >
                    Custom Split
                  </button>
                </div>

                {splitType === "EQUAL" ? (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-500">Number of People</label>
                    <input
                      type="number"
                      value={participantCount}
                      onChange={e => setParticipantCount(e.target.value)}
                      min="2"
                      className="w-full rounded-xl border-none bg-zinc-100 px-4 py-3 text-base font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-zinc-900 dark:text-white"
                    />
                    {numAmount > 0 && parseInt(participantCount) > 0 && (
                      <p className="mt-2 text-center text-sm font-medium text-emerald-600 dark:text-emerald-400">
                        Each person pays ₹{calculateEqualSplit(numAmount, parseInt(participantCount))}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 border border-zinc-100 dark:border-zinc-800 rounded-xl p-4 bg-zinc-50 dark:bg-zinc-900/50">
                    <div className="flex justify-between items-center mb-2">
                       <label className="text-xs font-semibold text-zinc-500">Participants</label>
                       <span className={`text-xs font-bold ${Math.abs(customSum - numAmount) < 0.01 ? "text-emerald-500" : "text-amber-500"}`}>
                         ₹{customSum} / ₹{numAmount} allocated
                       </span>
                    </div>
                    {participants.map((p, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                           type="text"
                           value={p.name}
                           onChange={e => {
                             const newP = [...participants];
                             newP[idx].name = e.target.value;
                             setParticipants(newP);
                           }}
                           placeholder="Name"
                           className="flex-1 rounded-lg border-none bg-white dark:bg-zinc-800 px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500"
                        />
                        <div className="relative w-24">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">₹</span>
                          <input
                             type="number"
                             value={p.share || ""}
                             onChange={e => {
                               const newP = [...participants];
                               newP[idx].share = parseFloat(e.target.value) || 0;
                               setParticipants(newP);
                             }}
                             className="w-full rounded-lg border-none bg-white dark:bg-zinc-800 py-2 pl-6 pr-2 text-sm focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                        <button
                          onClick={() => {
                            const newP = [...participants];
                            // If unchecking, need to make sure someone else is 'me', but let's just make it a radio button style
                            participants.forEach(x => x.is_me = false);
                            newP[idx].is_me = true;
                            // Also mark 'me' as paid automatically
                            newP[idx].paid = true;
                            setParticipants(newP);
                          }}
                          className={`p-1.5 rounded-full ${p.is_me ? "bg-emerald-500 text-white" : "bg-zinc-200 dark:bg-zinc-700 text-zinc-400"}`}
                          title="This is my share"
                        >
                          <CheckCircle size={16} weight={p.is_me ? "fill" : "regular"} />
                        </button>
                        {idx > 0 && (
                          <button onClick={() => setParticipants(participants.filter((_, i) => i !== idx))} className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full">
                            <X size={16} />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      onClick={() => setParticipants([...participants, { name: "", share: 0, paid: false }])}
                      className="w-full mt-2 py-2 text-sm font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400 rounded-lg"
                    >
                      + Add Person
                    </button>
                  </div>
                )}

                <button
                  onClick={handleSave}
                  className="mt-6 w-full rounded-xl bg-zinc-900 py-4 text-sm font-bold text-white transition-transform active:scale-[0.98] dark:bg-white dark:text-zinc-900"
                >
                  Save Split Bill
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
```

### src/services/recurringService.ts

`$ext
import { db } from "../lib/db";
import type { Recurring } from "../types";

export async function addRecurring(item: Omit<Recurring, "id" | "updated_at" | "sync_status" | "is_deleted">): Promise<string> {
  const id = crypto.randomUUID();
  await db.recurring.add({
    ...item,
    id,
    updated_at: Date.now(),
    sync_status: "pending",
    is_deleted: false,
  });
  return id;
}

export async function deleteRecurring(id: string): Promise<number> {
  return db.recurring.update(id, { is_deleted: true, sync_status: "pending", updated_at: Date.now() });
}

export async function markAsPaid(recurringId: string): Promise<void> {
  const recurring = await db.recurring.get(recurringId);
  if (!recurring) return;

  await db.transactions.add({
    id: crypto.randomUUID(),
    amount: recurring.amount,
    type: "EXPENSE",
    category: recurring.category,
    currency_code: "INR",
    paymentMethod: "Cash",
    notes: `Recurring: ${recurring.name}`,
    timestamp: Date.now(),
    isRecurring: true,
    updated_at: Date.now(),
    sync_status: "pending",
    is_deleted: false,
  });

  await db.recurring.update(recurringId, { last_paid: new Date().toISOString(), updated_at: Date.now(), sync_status: "pending" });
}

export function getRecurringStatus(due_day: number, last_paid: string | null) {
  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();

  const paidThisMonth =
    last_paid &&
    new Date(last_paid).getMonth() === currentMonth &&
    new Date(last_paid).getFullYear() === currentYear;

  if (paidThisMonth) return "PAID";

  const daysUntilDue = due_day - today.getDate();

  if (daysUntilDue < 0) return "OVERDUE";
  if (daysUntilDue <= 3) return "DUE_SOON";
  return "UPCOMING";
}
```

### src/pages/Settings.tsx

`$ext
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
import { supabase } from "../lib/supabase";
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
    await supabase.auth.signOut();
    setCloudEnabled(false);
    await db.settings.put({ key: "cloud_backup_enabled", value: "false" });
  };

  const handleManualSync = async () => {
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
              <p className="mt-0.5 text-xs text-zinc-500">Sync data to Supabase when online</p>
            </div>
            <MotionSwitch
              checked={cloudEnabled}
              onCheckedChange={() => {
                void toggleCloudBackup();
              }}
              ariaLabel={cloudEnabled ? "Disable cloud backup" : "Enable cloud backup"}
            />
          </div>

          {showLoginForm && !currentUser && (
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
          )}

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

          {!currentUser && !showLoginForm && (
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
```

### src/components/dashboard/TransactionList.tsx

`$ext
import { motion, AnimatePresence } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { Bank, Trash } from "@phosphor-icons/react";
import type { Transaction } from "../../types";
import { BlurAmount } from "../ui/BlurAmount";
import { transactionService } from "../../services/transactionService";
import { CategoryIcon } from "../../lib/categoryConfig";
import { getTransactionAmountDisplay } from "../../lib/transactionDisplay";

interface TransactionListProps {
  transactions: Transaction[];
}

export function TransactionList({ transactions }: TransactionListProps) {
  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-zinc-500">
        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
        >
          <Bank size={48} weight="duotone" className="mb-4 opacity-40 text-zinc-600" />
        </motion.div>
        <p className="text-sm">No transactions yet.</p>
        <p className="text-xs mt-1">Add your first expense!</p>
      </div>
    );
  }

  const handleDelete = async (id: string) => {
    await transactionService.deleteTransaction(id);
  };

  const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
  const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } };

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="flex flex-col gap-3 pb-24">
      <AnimatePresence mode="popLayout">
        {transactions.map((tx) => {
          const amountDisplay = getTransactionAmountDisplay(tx.type);
          const AmountIcon = amountDisplay.Icon;

          return (
          <motion.div
            layout
            key={tx.id}
            variants={item}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
            className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800/50 dark:bg-zinc-900"
          >
            {/* Delete Background */}
            <div className="absolute inset-0 bg-red-500/20 flex items-center justify-end px-6 z-0">
              <Trash size={20} weight="fill" className="text-red-500" />
            </div>

            {/* Draggable Foreground */}
            <motion.div
              drag="x"
              dragConstraints={{ left: -100, right: 0 }}
              dragElastic={0.2}
              whileTap={{ scale: 0.98 }}
              onDragEnd={(_, info) => {
                if (info.offset.x < -60) {
                  handleDelete(tx.id);
                }
              }}
              className="relative z-10 flex cursor-grab items-center justify-between rounded-2xl bg-white p-4 active:cursor-grabbing dark:bg-zinc-900"
            >
              <div className="flex items-center gap-3">
                <CategoryIcon category={tx.category} size={20} />
                <div>
                  <h4 className="text-sm font-semibold text-zinc-900 dark:text-white">{tx.category}</h4>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {formatDistanceToNow(tx.timestamp, { addSuffix: true })}
                  </p>
                </div>
              </div>

              <div className={`flex items-center gap-1 text-sm font-semibold ${amountDisplay.colorClass}`}>
                <AmountIcon size={15} weight="bold" />
                <span>{amountDisplay.sign}</span>
                <BlurAmount value={tx.amount} currency={tx.currency_code} />
              </div>
            </motion.div>
          </motion.div>
          );
        })}
      </AnimatePresence>
    </motion.div>
  );
}
```

### src/components/transactions/DayTransactionRow.tsx

`$ext
import { format } from "date-fns";
import type { Transaction } from "../../types";
import { BlurAmount } from "../ui/BlurAmount";
import { CategoryIcon } from "../../lib/categoryConfig";
import { getTransactionAmountDisplay } from "../../lib/transactionDisplay";

interface DayTransactionRowProps {
  transaction: Transaction;
}

export function DayTransactionRow({ transaction }: DayTransactionRowProps) {
  const amountDisplay = getTransactionAmountDisplay(transaction.type);
  const AmountIcon = amountDisplay.Icon;

  return (
    <div className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex min-w-0 items-center gap-3">
        <CategoryIcon category={transaction.category} size={16} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-zinc-900 dark:text-white">{transaction.category}</p>
          <p className="truncate text-xs text-zinc-500">
            {transaction.notes || format(transaction.timestamp, "h:mm a")}
          </p>
        </div>
      </div>
      <div className={`flex items-center gap-1 text-sm font-semibold ${amountDisplay.colorClass}`}>
        <AmountIcon size={15} weight="bold" />
        <span>{amountDisplay.sign}</span>
        <BlurAmount value={transaction.amount} currency={transaction.currency_code} />
      </div>
    </div>
  );
}
```

### src/pages/History.tsx

`$ext
import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLiveQuery } from "dexie-react-hooks";
import { MagnifyingGlass, Funnel, Trash, X } from "@phosphor-icons/react";
import { format, isToday, isYesterday, isThisWeek, startOfWeek, startOfMonth, startOfYear } from "date-fns";
import { db } from "../lib/db";
import { BlurAmount } from "../components/ui/BlurAmount";
import { Skeleton } from "../components/ui/Skeleton";
import { transactionService } from "../services/transactionService";
import type { Transaction } from "../types";
import { getTransactionAmountDisplay } from "../lib/transactionDisplay";

// Helper for grouping
function getDateSection(timestamp: number) {
  const date = new Date(timestamp);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  if (isThisWeek(date)) return "This Week";
  return format(date, "MMM d, yyyy");
}

export function HistoryPage() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"All" | "INCOME" | "EXPENSE">("All");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [dateFilter, setDateFilter] = useState<"All Time" | "This Week" | "This Month" | "This Year" | "Custom">("All Time");
  
  // Custom date range state
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd, setCustomEnd] = useState<string>("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const rawTxns = useLiveQuery(
    () => db.transactions.orderBy("timestamp").reverse().filter(t => !t.is_deleted).toArray(),
    []
  );
  
  // Get unique categories for filter
  const categories = useMemo(() => {
    if (!rawTxns) return [];
    return Array.from(new Set(rawTxns.map((t) => t.category)));
  }, [rawTxns]);

  // Filtered transactions
  const filteredTxns = useMemo(() => {
    if (!rawTxns) return [];
    
    let txns = rawTxns;
    
    if (typeFilter !== "All") {
      txns = txns.filter((t) => t.type === typeFilter);
    }
    
    if (categoryFilter !== "All") {
      txns = txns.filter((t) => t.category === categoryFilter);
    }
    
    if (dateFilter !== "All Time") {
      const now = new Date();
      if (dateFilter === "This Week") {
        const start = startOfWeek(now).getTime();
        txns = txns.filter((t) => t.timestamp >= start);
      } else if (dateFilter === "This Month") {
        const start = startOfMonth(now).getTime();
        txns = txns.filter((t) => t.timestamp >= start);
      } else if (dateFilter === "This Year") {
        const start = startOfYear(now).getTime();
        txns = txns.filter((t) => t.timestamp >= start);
      } else if (dateFilter === "Custom" && customStart && customEnd) {
        const start = new Date(customStart).setHours(0,0,0,0);
        const end = new Date(customEnd).setHours(23,59,59,999);
        txns = txns.filter((t) => t.timestamp >= start && t.timestamp <= end);
      }
    }
    
    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      txns = txns.filter(
        (t) =>
          t.category.toLowerCase().includes(q) ||
          (t.notes && t.notes.toLowerCase().includes(q))
      );
    }
    
    return txns;
  }, [rawTxns, typeFilter, categoryFilter, dateFilter, customStart, customEnd, debouncedSearch]);

  // Group by date section
  const groupedTxns = useMemo(() => {
    const groups: Record<string, Transaction[]> = {};
    for (const tx of filteredTxns) {
      const section = getDateSection(tx.timestamp);
      if (!groups[section]) groups[section] = [];
      groups[section].push(tx);
    }
    return groups;
  }, [filteredTxns]);

  const handleDelete = async (id: string) => {
    await transactionService.deleteTransaction(id);
  };

  const handleClearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setTypeFilter("All");
    setCategoryFilter("All");
    setDateFilter("All Time");
  };

  const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
  const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } };

  return (
    <div className="flex h-full flex-col bg-zinc-50 pb-safe-offset-24 dark:bg-zinc-950">
      {/* Sticky Header / Search */}
      <div className="sticky top-0 z-30 border-b border-zinc-200 bg-zinc-50/90 px-4 pb-2 pt-6 backdrop-blur-lg dark:border-zinc-800 dark:bg-zinc-950/80">
        <div className="relative">
          <MagnifyingGlass size={16} weight="bold" className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            placeholder="Search notes or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-9 pr-4 text-sm text-zinc-900 placeholder-zinc-500 transition-colors focus:border-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-900 dark:hover:text-white">
              <X size={16} weight="bold" />
            </button>
          )}
        </div>

        <div className="mt-3 flex w-full rounded-full bg-zinc-100 p-1 dark:bg-zinc-900">
          {[
            { label: "All", value: "All" },
            { label: "Income", value: "INCOME" },
            { label: "Expense", value: "EXPENSE" },
          ].map((option) => {
            const isActive = typeFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setTypeFilter(option.value as "All" | "INCOME" | "EXPENSE")}
                className={`flex-1 rounded-full px-3 py-2 text-xs font-semibold transition-colors ${
                  isActive
                    ? option.value === "INCOME"
                      ? "bg-emerald-500/15 text-emerald-500"
                      : option.value === "EXPENSE"
                        ? "bg-red-500/15 text-red-500"
                        : "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                    : "text-zinc-500"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {/* Filter Chips */}
        <div className="mt-3 flex gap-2 overflow-x-auto pb-2 text-xs whitespace-nowrap scrollbar-hide">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="appearance-none rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-800 dark:text-white"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as any)}
            className="appearance-none rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-800 dark:text-white"
          >
            <option value="All Time">All Time</option>
            <option value="This Week">This Week</option>
            <option value="This Month">This Month</option>
            <option value="This Year">This Year</option>
            <option value="Custom">Custom Range</option>
          </select>
        </div>
        
        {dateFilter === "Custom" && (
          <div className="flex items-center gap-2 mt-2">
            <input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)} className="rounded border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-900 dark:border-zinc-800 dark:bg-zinc-800 dark:text-white" />
            <span className="text-zinc-500 text-xs">to</span>
            <input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)} className="rounded border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-900 dark:border-zinc-800 dark:bg-zinc-800 dark:text-white" />
          </div>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {!rawTxns ? (
          <div className="space-y-4 pt-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="flex items-center gap-3 rounded-xl bg-white p-3 dark:bg-zinc-900">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="mt-2 h-3 w-32" />
                </div>
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        ) : filteredTxns.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
            <Funnel size={48} weight="duotone" className="mb-4 opacity-30" />
            <p className="text-sm">No transactions match your filters.</p>
            <button onClick={handleClearFilters} className="mt-4 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-sm transition-colors">
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedTxns).map(([section, txns]) => (
              <div key={section}>
                <div className="sticky top-0 z-20 bg-zinc-50/90 py-2 dark:bg-zinc-950/90">
                  <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">{section}</h3>
                </div>
                <motion.div variants={container} initial="hidden" animate="show" className="space-y-2 mt-2">
                  <AnimatePresence mode="popLayout">
                    {txns.map((tx) => {
                      const amountDisplay = getTransactionAmountDisplay(tx.type);

                      return (
                      <motion.div
                        layout
                        variants={item}
                        key={tx.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                        className="relative overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        {/* Delete Background */}
                        <div className="absolute inset-0 bg-red-500/20 flex items-center justify-end px-4 z-0">
                          <Trash size={20} weight="fill" className="text-red-500" />
                        </div>

                        {/* Draggable Foreground */}
                        <motion.div
                          drag="x"
                          dragConstraints={{ left: -80, right: 0 }}
                          dragElastic={0.2}
                          whileTap={{ scale: 0.98, backgroundColor: "rgba(39,39,42,1)" }}
                          onDragEnd={(_, info) => {
                            if (info.offset.x < -50) handleDelete(tx.id);
                          }}
                          className="relative z-10 flex cursor-grab items-center justify-between bg-white p-3 active:cursor-grab dark:bg-zinc-900"
                        >
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-zinc-900 dark:text-white">{tx.category}</span>
                            {tx.notes && <span className="text-xs text-zinc-400 mt-0.5">{tx.notes}</span>}
                          </div>
                          
                          <div className="text-right">
                            <div className={`text-sm font-semibold ${amountDisplay.colorClass}`}>
                              {amountDisplay.sign}<BlurAmount value={tx.amount} currency={tx.currency_code} />
                            </div>
                            <span className="text-[10px] text-zinc-500">{format(tx.timestamp, "h:mm a")}</span>
                          </div>
                        </motion.div>
                      </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

