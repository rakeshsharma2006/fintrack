import { useMemo, useState } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  eachDayOfInterval,
  eachMonthOfInterval,
  eachWeekOfInterval,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from "date-fns";
import { db } from "../lib/db";
import { getCategoryConfig } from "../lib/categoryConfig";
import { HealthScoreGauge } from "../components/analytics/HealthScoreGauge";
import { BlurAmount } from "../components/ui/BlurAmount";
import { Skeleton } from "../components/ui/Skeleton";
import { usePrivacyStore } from "../store/privacyStore";
import type { Transaction } from "../types";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

const BASE_CHART_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "#18181b",
      titleColor: "#fff",
      bodyColor: "#a1a1aa",
      borderColor: "#27272a",
      borderWidth: 1,
    },
  },
  scales: {
    x: {
      grid: { color: "#27272a" },
      ticks: { color: "#a1a1aa", font: { size: 10 } },
    },
    y: {
      grid: { color: "#27272a" },
      ticks: { color: "#a1a1aa", font: { size: 10 } },
    },
  },
} as const;

const CATEGORY_COLORS = ["#34d399", "#60a5fa", "#f472b6", "#fbbf24", "#a78bfa", "#f87171", "#2dd4bf"];

type Range = "Week" | "Month" | "Year";

const RANGES: Range[] = ["Week", "Month", "Year"];

function getInterval(range: Range) {
  const now = new Date();
  if (range === "Week") return { start: startOfDay(subDays(now, 6)), end: endOfDay(now) };
  if (range === "Month") return { start: startOfDay(subDays(now, 29)), end: endOfDay(now) };
  return { start: startOfMonth(subMonths(now, 11)), end: endOfMonth(now) };
}

function groupByPeriod(transactions: Transaction[], range: Range) {
  const { start, end } = getInterval(range);
  const now = new Date();

  if (range === "Week") {
    return eachDayOfInterval({ start, end }).map((day) => {
      const label = format(day, "EEE");
      const dayStart = startOfDay(day).getTime();
      const dayEnd = endOfDay(day).getTime();
      const income = transactions
        .filter((t) => t.type === "INCOME" && t.timestamp >= dayStart && t.timestamp <= dayEnd)
        .reduce((sum, t) => sum + t.amount, 0);
      const expense = transactions
        .filter((t) => t.type === "EXPENSE" && t.timestamp >= dayStart && t.timestamp <= dayEnd)
        .reduce((sum, t) => sum + t.amount, 0);
      return { label, income, expense };
    });
  }

  if (range === "Month") {
    return eachWeekOfInterval({ start, end }).map((week, index) => {
      const weekStart = startOfWeek(week).getTime();
      const weekEnd = endOfWeek(week).getTime();
      const income = transactions
        .filter((t) => t.type === "INCOME" && t.timestamp >= weekStart && t.timestamp <= weekEnd)
        .reduce((sum, t) => sum + t.amount, 0);
      const expense = transactions
        .filter((t) => t.type === "EXPENSE" && t.timestamp >= weekStart && t.timestamp <= weekEnd)
        .reduce((sum, t) => sum + t.amount, 0);
      return { label: `W${index + 1}`, income, expense };
    });
  }

  return eachMonthOfInterval({ start: startOfMonth(subMonths(now, 11)), end: endOfMonth(now) }).map((month) => {
    const monthStart = startOfMonth(month).getTime();
    const monthEnd = endOfMonth(month).getTime();
    const income = transactions
      .filter((t) => t.type === "INCOME" && t.timestamp >= monthStart && t.timestamp <= monthEnd)
      .reduce((sum, t) => sum + t.amount, 0);
    const expense = transactions
      .filter((t) => t.type === "EXPENSE" && t.timestamp >= monthStart && t.timestamp <= monthEnd)
      .reduce((sum, t) => sum + t.amount, 0);
    return { label: format(month, "MMM"), income, expense };
  });
}

function getCategoryTotals(transactions: Transaction[]) {
  const totals: Record<string, number> = {};
  transactions
    .filter((t) => t.type === "EXPENSE")
    .forEach((t) => {
      totals[t.category] = (totals[t.category] ?? 0) + t.amount;
    });

  const sorted = Object.entries(totals).sort(([, a], [, b]) => b - a);
  if (sorted.length <= 6) return sorted;
  const top6 = sorted.slice(0, 6);
  const othersTotal = sorted.slice(6).reduce((sum, [, value]) => sum + value, 0);
  return [...top6, ["Others", othersTotal]] as [string, number][];
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{children}</h3>;
}

function ChartCard({
  title,
  children,
  isPrivacy,
}: {
  title: string;
  children: React.ReactNode;
  isPrivacy: boolean;
}) {
  return (
    <div className="mb-5 rounded-2xl border border-zinc-200/80 bg-white/85 p-4 dark:border-zinc-800/50 dark:bg-zinc-900/50">
      <SectionTitle>{title}</SectionTitle>
      <div className={`relative ${isPrivacy ? "pointer-events-none select-none blur-md" : ""}`}>{children}</div>
    </div>
  );
}

export function Analytics() {
  const [range, setRange] = useState<Range>("Month");
  const { isPrivacyMode } = usePrivacyStore();

  const transactions = useLiveQuery(() => db.transactions.filter((t) => !t.is_deleted).toArray(), []);

  const { start: rangeStart, end: rangeEnd } = getInterval(range);
  const rangeTxns = useMemo(() => {
    if (!transactions) return [];
    return transactions.filter((t) => t.timestamp >= rangeStart.getTime() && t.timestamp <= rangeEnd.getTime());
  }, [transactions, rangeStart, rangeEnd]);

  const grouped = useMemo(() => groupByPeriod(rangeTxns, range), [rangeTxns, range]);
  const categoryTotals = useMemo(() => getCategoryTotals(rangeTxns), [rangeTxns]);
  const totalExpense = rangeTxns.filter((t) => t.type === "EXPENSE").reduce((sum, t) => sum + t.amount, 0);
  const isLoading = transactions === undefined;

  const isDark = document.documentElement.classList.contains("dark");
  const sharedChartOptions = {
    ...BASE_CHART_OPTIONS,
    plugins: {
      ...BASE_CHART_OPTIONS.plugins,
      tooltip: {
        ...BASE_CHART_OPTIONS.plugins.tooltip,
        backgroundColor: isDark ? "#18181b" : "#ffffff",
        titleColor: isDark ? "#ffffff" : "#18181b",
        bodyColor: isDark ? "#a1a1aa" : "#52525b",
        borderColor: isDark ? "#27272a" : "#e4e4e7",
      },
    },
    scales: {
      x: {
        ...BASE_CHART_OPTIONS.scales.x,
        grid: { color: isDark ? "#27272a" : "#e4e4e7" },
        ticks: { color: isDark ? "#a1a1aa" : "#52525b", font: { size: 10 } },
      },
      y: {
        ...BASE_CHART_OPTIONS.scales.y,
        grid: { color: isDark ? "#27272a" : "#e4e4e7" },
        ticks: { color: isDark ? "#a1a1aa" : "#52525b", font: { size: 10 } },
      },
    },
  } as const;

  const spendingBarData = {
    labels: grouped.map((g) => g.label),
    datasets: [
      {
        label: "Expense",
        data: grouped.map((g) => g.expense),
        backgroundColor: "#34d399",
        borderRadius: 6,
        borderSkipped: false as const,
      },
    ],
  };

  const incomeExpenseData = {
    labels: grouped.map((g) => g.label),
    datasets: [
      {
        label: "Income",
        data: grouped.map((g) => g.income),
        backgroundColor: "#34d399",
        borderRadius: 4,
        borderSkipped: false as const,
      },
      {
        label: "Expense",
        data: grouped.map((g) => g.expense),
        backgroundColor: "#f87171",
        borderRadius: 4,
        borderSkipped: false as const,
      },
    ],
  };

  const donutData = {
    labels: categoryTotals.map(([cat]) => cat),
    datasets: [
      {
        data: categoryTotals.map(([, value]) => value),
        backgroundColor: CATEGORY_COLORS,
        borderColor: isDark ? "#09090b" : "#fafafa",
        borderWidth: 3,
        hoverOffset: 4,
      },
    ],
  };

  const donutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: sharedChartOptions.plugins.tooltip,
    },
    cutout: "68%",
  } as const;

  const groupedBarOptions = {
    ...sharedChartOptions,
    plugins: {
      ...BASE_CHART_OPTIONS.plugins,
      legend: { display: true, labels: { color: isDark ? "#a1a1aa" : "#52525b", boxWidth: 12, font: { size: 11 } } },
    },
  } as const;

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 pb-safe-offset-24">
      <h2 className="mb-5 text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Analytics</h2>

      <LayoutGroup>
        <div className="mb-6 flex w-fit rounded-full border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
          {RANGES.map((entry) => (
            <button
              key={entry}
              onClick={() => setRange(entry)}
              className="relative z-10 px-5 py-1.5 text-sm font-medium transition-colors"
              style={{ color: range === entry ? "#fff" : isDark ? "#71717a" : "#52525b" }}
            >
              {range === entry && (
                <motion.div
                  layoutId="range-pill"
                  className="absolute inset-0 -z-10 rounded-full bg-emerald-500"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
              {entry}
            </button>
          ))}
        </div>
      </LayoutGroup>

      {isLoading ? (
        <>
          <div className="mb-6 rounded-2xl border border-zinc-200/80 bg-white/85 p-5 dark:border-zinc-800/50 dark:bg-zinc-900/50">
            <Skeleton className="mb-3 h-4 w-36" />
            <div className="flex flex-col items-center">
              <Skeleton className="h-28 w-48 rounded-[999px]" />
              <Skeleton className="mt-4 h-10 w-24" />
              <Skeleton className="mt-2 h-4 w-20" />
            </div>
          </div>
          {[0, 1, 2].map((item) => (
            <div key={item} className="mb-5 rounded-2xl border border-zinc-200/80 bg-white/85 p-4 dark:border-zinc-800/50 dark:bg-zinc-900/50">
              <Skeleton className="mb-3 h-4 w-32" />
              <Skeleton className="h-44 w-full rounded-2xl" />
            </div>
          ))}
        </>
      ) : (
        <>
          <HealthScoreGauge />

          <ChartCard title={`Spending - ${range}`} isPrivacy={isPrivacyMode}>
            <div className="h-44">
              <Bar data={spendingBarData} options={sharedChartOptions} />
            </div>
          </ChartCard>

          <ChartCard title="Income vs Expense" isPrivacy={isPrivacyMode}>
            <div className="h-44">
              <Bar data={incomeExpenseData} options={groupedBarOptions} />
            </div>
          </ChartCard>

          <ChartCard title="Spending by Category" isPrivacy={isPrivacyMode}>
            <div className="flex items-start gap-4">
              <div className="h-40 w-40 shrink-0">
                <Doughnut data={donutData} options={donutOptions} />
              </div>
              <div className="flex flex-1 flex-col gap-2 pt-1">
                {categoryTotals.map(([cat, value], index) => {
                  const pct = totalExpense > 0 ? ((value / totalExpense) * 100).toFixed(1) : "0.0";
                  const config = getCategoryConfig(cat);
                  return (
                    <div key={cat} className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <div
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }}
                        />
                        <div className="flex min-w-0 items-center gap-2">
                          <config.Icon size={14} weight="duotone" style={{ color: config.color }} />
                          <span className="truncate text-xs text-zinc-600 dark:text-zinc-300">{cat}</span>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-xs font-semibold text-zinc-900 dark:text-white">
                          <BlurAmount value={value} />
                        </div>
                        <div className="text-[10px] text-zinc-500">{pct}%</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </ChartCard>

          <div className="mb-5 rounded-2xl border border-zinc-200/80 bg-white/85 p-4 dark:border-zinc-800/50 dark:bg-zinc-900/50">
            <SectionTitle>Top Categories</SectionTitle>
            {categoryTotals.length === 0 ? (
              <p className="py-4 text-center text-sm text-zinc-500">No expense data yet.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {categoryTotals.slice(0, 5).map(([cat, value], index) => {
                  const pct = totalExpense > 0 ? (value / totalExpense) * 100 : 0;
                  const config = getCategoryConfig(cat);
                  return (
                    <div key={cat} className="flex items-center gap-3">
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-100 text-[10px] font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        {index + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2">
                            <config.Icon size={16} weight="duotone" style={{ color: config.color }} />
                            <span className="truncate text-sm text-zinc-700 dark:text-zinc-200">{cat}</span>
                          </div>
                          <span className={`text-sm font-semibold ${isPrivacyMode ? "blur-sm" : ""}`}>
                            <BlurAmount value={value} />
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                          <motion.div
                            className="h-full rounded-full"
                            style={{ backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }}
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.7, ease: "easeOut", delay: index * 0.08 }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
