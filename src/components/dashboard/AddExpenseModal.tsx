import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Check, Spinner } from "@phosphor-icons/react";
import { transactionService } from "../../services/transactionService";
import { useToast } from "../ui/ToastProvider";

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES = ["Food", "Travel", "Shopping", "Entertainment", "Utilities", "Health", "Other"];
const CURRENCIES = ["INR", "USD", "EUR", "GBP"];

export function AddExpenseModal({ isOpen, onClose }: AddExpenseModalProps) {
  const { toast } = useToast();
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [category, setCategory] = useState("Food");
  const [currency, setCurrency] = useState("INR");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  // simple date string for input type="date"
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);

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
        timestamp
      );

      setAmount("");
      setNotes("");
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
          className="fixed inset-0 z-50 bg-zinc-950 flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-4 border-b border-zinc-800">
            <button
              onClick={onClose}
              disabled={isSaving}
              className="w-10 h-10 flex items-center justify-center rounded-full bg-zinc-900 text-zinc-400"
            >
              <X size={20} weight="bold" />
            </button>
            <h2 className="text-lg font-semibold text-white">New Transaction</h2>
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
                  className="bg-transparent text-zinc-400 text-xl font-medium outline-none appearance-none"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c} className="bg-zinc-900 text-white">
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="bg-transparent text-5xl font-bold text-white outline-none w-[180px] text-center"
                  required
                />
              </div>
            </div>

            {/* Type Toggle */}
            <div className="flex bg-zinc-900 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setType("EXPENSE")}
                disabled={isSaving}
                className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  type === "EXPENSE" ? "bg-red-500/20 text-red-400" : "text-zinc-400"
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => setType("INCOME")}
                disabled={isSaving}
                className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  type === "INCOME" ? "bg-emerald-500/20 text-emerald-400" : "text-zinc-400"
                }`}
              >
                Income
              </button>
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider pl-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-4 py-3.5 outline-none focus:border-emerald-500/50 appearance-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider pl-1">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-4 py-3.5 outline-none focus:border-emerald-500/50 block"
              />
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider pl-1">
                Notes
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional description"
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-4 py-3.5 outline-none focus:border-emerald-500/50 min-h-[100px] resize-none"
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
