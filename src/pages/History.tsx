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
