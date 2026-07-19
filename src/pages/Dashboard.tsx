import { useState, useEffect } from "react";
import { animate, motion } from "framer-motion";
import { useLiveQuery } from "dexie-react-hooks";
import { startOfMonth, endOfMonth } from "date-fns";
import { db } from "../lib/db";
import { BlurAmount } from "../components/ui/BlurAmount";
import { TransactionList } from "../components/dashboard/TransactionList";
import { QuickAddWidget } from "../components/dashboard/QuickAddWidget";
import { AddExpenseModal } from "../components/dashboard/AddExpenseModal";
import { HealthScoreGauge } from "../components/analytics/HealthScoreGauge";
import { ReminderBanners } from "../components/dashboard/ReminderBanners";
import { Skeleton } from "../components/ui/Skeleton";
import { TipsPanel } from "../components/insights/TipsPanel";

// A small component for animated numbers
function CountUpNumber({ value, currency }: { value: number; currency: string }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const controls = animate(displayValue, value, {
      duration: 0.8,
      ease: "easeOut",
      onUpdate: (latest) => setDisplayValue(latest),
    });
    return () => controls.stop();
  }, [value]);

  return <BlurAmount value={displayValue} currency={currency} />;
}

export function Dashboard() {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const currentCurrency = "INR"; // This would normally come from settings

  // Live queries
  const transactions = useLiveQuery(() => 
    db.transactions.orderBy("timestamp").reverse().filter(t => !t.is_deleted).toArray()
  );

  const budgets = useLiveQuery(() => 
    db.budgets.filter(b => !b.is_deleted).toArray()
  );

  // Calculate metrics
  const stats = {
    balance: 0,
    spentThisMonth: 0,
    budgetRemaining: 0,
  };

  if (transactions) {
    const now = Date.now();
    const startOfCurrentMonth = startOfMonth(now).getTime();
    const endOfCurrentMonth = endOfMonth(now).getTime();

    // Filter to strictly the current currency
    const currentCurrencyTxs = transactions.filter((tx) => tx.currency_code === currentCurrency);

    currentCurrencyTxs.forEach((tx) => {
      // Balance
      if (tx.type === "INCOME") {
        stats.balance += tx.amount;
      } else {
        stats.balance -= tx.amount;
      }

      // This Month Spent
      if (
        tx.type === "EXPENSE" &&
        tx.timestamp >= startOfCurrentMonth &&
        tx.timestamp <= endOfCurrentMonth
      ) {
        stats.spentThisMonth += tx.amount;
      }
    });

    // Budget Logic (simple global budget for this example)
    const nowIso = new Date(now).toISOString();
    const activeBudget = budgets?.find(
      (b) => !b.category && b.start_date <= nowIso && b.end_date >= nowIso
    );
    const budgetLimit = activeBudget ? activeBudget.amount_limit : 50000; // Default 50k
    stats.budgetRemaining = budgetLimit - stats.spentThisMonth;
  }

  const recentTransactions = transactions?.slice(0, 5) || [];
  const isLoading = transactions === undefined || budgets === undefined;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 px-4 py-6 pb-safe-offset-24 dark:bg-zinc-950">
      {/* Reminders Stack */}
      <ReminderBanners />

      {isLoading ? (
        <>
          <div className="mb-8 grid grid-cols-2 gap-4">
            <Skeleton className="col-span-2 h-32 rounded-3xl" />
            <Skeleton className="h-24 rounded-3xl" />
            <Skeleton className="h-24 rounded-3xl" />
          </div>
          <div className="mb-6 rounded-2xl border border-zinc-200/80 bg-white/90 p-4 dark:border-zinc-800/50 dark:bg-zinc-900/60">
            <Skeleton className="mb-4 h-4 w-28" />
            <div className="flex flex-col items-center">
              <Skeleton className="h-28 w-48 rounded-[999px]" />
              <Skeleton className="mt-4 h-8 w-24" />
              <Skeleton className="mt-2 h-4 w-20" />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 mb-8">
            <div className="col-span-2 relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-500 to-emerald-700 p-6 shadow-lg shadow-emerald-900/20">
              <div className="absolute top-0 right-0 -mt-8 -mr-8 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
              <p className="text-emerald-50 text-sm font-medium opacity-90 mb-1">
                Total Balance
              </p>
              <h2 className="text-3xl font-bold text-white tracking-tight">
                <CountUpNumber value={stats.balance} currency={currentCurrency} />
              </h2>
            </div>

            <div className="col-span-1 rounded-3xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">Spent (This Month)</p>
              <h3 className="text-lg font-bold text-zinc-900 dark:text-white">
                <CountUpNumber value={stats.spentThisMonth} currency={currentCurrency} />
              </h3>
            </div>

            <div className="col-span-1 rounded-3xl bg-gradient-to-br from-amber-500/10 to-amber-900/10 border border-amber-500/20 p-5">
              <p className="text-amber-500/80 text-xs font-medium mb-1">Budget Left</p>
              <h3 className="text-lg font-bold text-amber-500">
                <CountUpNumber value={stats.budgetRemaining} currency={currentCurrency} />
              </h3>
            </div>
          </div>

          <HealthScoreGauge compact />
        </>
      )}

      {/* Recent Transactions Section */}
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-white">Recent</h3>
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.96 }}
          onClick={() => setIsAddModalOpen(true)}
          className="text-sm font-medium text-emerald-400 hover:text-emerald-300"
        >
          Add New
        </motion.button>
      </div>

      {isLoading ? (
        <div className="space-y-3 pb-24">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/50 dark:bg-zinc-900">
              <Skeleton className="h-12 w-12 rounded-xl" />
              <div className="flex-1">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-2 h-3 w-20" />
              </div>
              <Skeleton className="h-4 w-16" />
            </div>
          ))}
        </div>
      ) : (
        <TransactionList transactions={recentTransactions} />
      )}

      <div className="mb-4 mt-6">
        <h3 className="mb-3 text-lg font-bold tracking-tight text-zinc-900 dark:text-white">Tips for You</h3>
        <TipsPanel count={3} />
      </div>

      {/* Widgets */}
      <QuickAddWidget />
      <AddExpenseModal 
        isOpen={isAddModalOpen} 
        onClose={() => setIsAddModalOpen(false)} 
      />
    </div>
  );
}
