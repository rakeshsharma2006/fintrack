import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useLiveQuery } from "dexie-react-hooks";
import { differenceInDays, startOfMonth, endOfMonth } from "date-fns";
import { Plus, Spinner, Trash, ChartPieSlice } from "@phosphor-icons/react";
import { db } from "../lib/db";
import { budgetService } from "../services/budgetService";
import { BlurAmount } from "../components/ui/BlurAmount";
import { Skeleton } from "../components/ui/Skeleton";
import { useToast } from "../components/ui/ToastProvider";
import type { Budget } from "../types";

import { CATEGORY_CONFIG } from "../lib/categoryConfig";

function getBudgetColor(percent: number) {
  if (percent < 70) return "#34d399"; // emerald-400
  if (percent < 90) return "#fbbf24"; // amber-400
  return "#f87171"; // red-400
}

function BudgetRing({ spent, limit }: { spent: number; limit: number }) {
  const percent = limit > 0 ? (spent / limit) * 100 : 0;
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(percent, 100) / 100) * circumference;

  return (
    <div className="relative w-24 h-24 flex items-center justify-center">
      <svg width="120" height="120" className="absolute" style={{ transform: 'scale(0.8)' }}>
        <circle cx="60" cy="60" r={radius} stroke="#27272a" strokeWidth="8" fill="none" />
        <motion.circle
          cx="60" cy="60" r={radius}
          stroke={getBudgetColor(percent)}
          strokeWidth="8" fill="none"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1, ease: "easeOut" }}
          strokeLinecap="round"
          transform="rotate(-90 60 60)"
        />
      </svg>
      <div className="flex flex-col items-center justify-center">
        <span className="text-sm font-bold text-zinc-900 dark:text-white">
          {Math.round(percent)}%
        </span>
      </div>
    </div>
  );
}

function BudgetCard({ budget }: { budget: Budget }) {
  const [spent, setSpent] = useState(0);

  useEffect(() => {
    budgetService
      .getBudgetSpent(budget.category || null, new Date(budget.start_date), new Date(budget.end_date))
      .then(setSpent);
  }, [budget]);

  const daysLeft = differenceInDays(new Date(budget.end_date), new Date());
  
  return (
    <motion.div whileTap={{ scale: 0.98 }} className="flex items-center gap-4 rounded-2xl border border-zinc-200/80 bg-white/80 p-4 shadow-sm backdrop-blur dark:border-zinc-800/50 dark:bg-zinc-900/50">
      <BudgetRing spent={spent} limit={budget.amount_limit} />
      
      <div className="flex-1">
        <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">
          {budget.category || "Overall Budget"}
        </h3>
        
        <div className="flex items-end gap-1 mt-1">
          <span className="text-emerald-400 font-bold">
            <BlurAmount value={spent} />
          </span>
          <span className="text-zinc-500 text-sm mb-[1px]">/</span>
          <span className="text-zinc-400 text-sm mb-[1px]">
            <BlurAmount value={budget.amount_limit} />
          </span>
        </div>

        <p className="text-xs text-zinc-500 mt-2">
          {daysLeft > 0 ? `${daysLeft} days left in period` : "Period ended"}
        </p>
      </div>

      <button 
        onClick={() => budgetService.deleteBudget(budget.id)}
        className="w-8 h-8 rounded-full bg-zinc-800/50 flex items-center justify-center text-zinc-400 hover:text-red-400 hover:bg-zinc-800 transition-colors"
      >
        <Trash size={16} weight="bold" />
      </button>
    </motion.div>
  );
}

const CATEGORY_KEYS = Object.keys(CATEGORY_CONFIG);

export function Budget() {
  const { toast } = useToast();
  const budgets = useLiveQuery(() => db.budgets.filter(b => !b.is_deleted).toArray(), []);
  
  const [isAdding, setIsAdding] = useState(false);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(""); // empty means overall
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!amount || isNaN(Number(amount)) || isSaving) return;
    
    setIsSaving(true);
    try {
      const now = new Date();
      await budgetService.addBudget(
        Number(amount),
        category || null,
        startOfMonth(now).toISOString(),
        endOfMonth(now).toISOString()
      );

      setAmount("");
      setCategory("");
      setIsAdding(false);
      toast("Budget saved");
    } catch {
      toast("Unable to save budget", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 pb-safe-offset-24">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Budgets</h2>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setIsAdding(!isAdding)}
          className="text-emerald-400 text-sm font-medium flex items-center gap-1 bg-emerald-400/10 px-3 py-1.5 rounded-full"
        >
          {isAdding ? "Cancel" : <><Plus size={16} weight="bold" /> Add</>}
        </motion.button>
      </div>

      {isAdding && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h3 className="mb-4 font-semibold text-zinc-900 dark:text-white">Set New Budget</h3>
          
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-zinc-500 uppercase">Limit</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              />
            </div>
            
            <div>
              <label className="text-xs font-medium text-zinc-500 uppercase">Category (Optional)</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full appearance-none rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              >
                <option value="">Overall Budget (All Categories)</option>
                {CATEGORY_KEYS.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleSave}
              disabled={isSaving}
              className="w-full bg-emerald-500 text-white font-semibold py-3 rounded-xl mt-2 hover:bg-emerald-600 transition-colors"
            >
              {isSaving ? <Spinner size={18} weight="bold" className="mx-auto animate-spin" /> : "Save Budget"}
            </motion.button>
          </div>
        </motion.div>
      )}

      <div className="flex flex-col gap-4">
        {budgets === undefined ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 rounded-2xl border border-zinc-200/80 bg-white/80 p-4 dark:border-zinc-800/50 dark:bg-zinc-900/50">
              <Skeleton className="h-24 w-24 rounded-full" />
              <div className="flex-1">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="mt-3 h-4 w-28" />
                <Skeleton className="mt-3 h-3 w-24" />
              </div>
            </div>
          ))
        ) : budgets.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-zinc-500">
            <ChartPieSlice size={48} weight="duotone" className="mb-4 opacity-50" />
            <p className="text-sm font-medium">No budgets set</p>
            <p className="text-xs mt-1 text-center max-w-[200px]">
              Set an overall budget or category limits to track your spending.
            </p>
          </div>
        ) : (
          budgets.map((b) => <BudgetCard key={b.id} budget={b} />)
        )}
      </div>
    </div>
  );
}
