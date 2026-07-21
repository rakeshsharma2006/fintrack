import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Check, Spinner, Microphone } from "@phosphor-icons/react";
import { transactionService } from "../../services/transactionService";
import { useToast } from "../ui/ToastProvider";
import { db } from "../../lib/db";
import { useExpenseDraftStore } from "../../store/expenseDraftStore";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { parseVoiceInput } from "../../services/voiceParseService";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../../lib/categoryConfig";
import type { PaymentMethod } from "../../types";

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CURRENCIES = ["INR", "USD", "EUR", "GBP"];
const PAYMENT_METHODS: PaymentMethod[] = ["Cash", "Card", "UPI"];

export function AddExpenseModal({ isOpen, onClose }: AddExpenseModalProps) {
  const { toast } = useToast();
  const amountInputRef = useRef<HTMLInputElement>(null);
  const { lastCategory, setLastCategory } = useExpenseDraftStore();
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [customIncomeCategory, setCustomIncomeCategory] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const { isListening, transcript, startListening, isVoiceSupported, setTranscript } = useVoiceInput();
  const availableCategories = type === "INCOME" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const isCustomIncomeCategory = type === "INCOME" && category === "Other";
  const finalCategory = isCustomIncomeCategory ? customIncomeCategory.trim() || "Other" : category;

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
    setCustomIncomeCategory("");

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

  useEffect(() => {
    setCategory(availableCategories[0]);
    setCustomIncomeCategory("");
  }, [type]);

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
        finalCategory,
        notes,
        currency,
        timestamp,
        paymentMethod
      );

      setAmount("");
      setNotes("");
      setLastCategory(finalCategory);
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
                  {availableCategories.map((cat) => (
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
              {isCustomIncomeCategory && (
                <input
                  type="text"
                  value={customIncomeCategory}
                  onChange={(e) => setCustomIncomeCategory(e.target.value)}
                  placeholder="Custom income category"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3.5 text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              )}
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
