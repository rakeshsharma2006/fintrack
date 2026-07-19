import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDots,
  CaretLeft,
  CaretRight,
  Receipt,
} from "@phosphor-icons/react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { BlurAmount } from "../components/ui/BlurAmount";
import { Skeleton } from "../components/ui/Skeleton";
import { DayTransactionRow } from "../components/transactions/DayTransactionRow";
import { getMonthCalendarData } from "../services/calendarService";
import { markAsPaid } from "../services/recurringService";
import { useToast } from "../components/ui/ToastProvider";
import { usePrivacyStore } from "../store/privacyStore";

function MonthSummarySkeleton() {
  return (
    <div className="mb-5 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <Skeleton className="mb-4 h-5 w-40" />
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((item) => (
          <div key={item} className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="mt-3 h-6 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CalendarPage() {
  const { toast } = useToast();
  const { isPrivacyMode } = usePrivacyStore();
  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [direction, setDirection] = useState(1);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const calendarData = useLiveQuery(() => getMonthCalendarData(year, month), [year, month]);

  useEffect(() => {
    if (!isSameMonth(selectedDate, viewDate)) {
      setSelectedDate(startOfMonth(viewDate));
    }
  }, [selectedDate, viewDate]);

  const days = useMemo(() => {
    const monthStart = startOfMonth(viewDate);
    const monthEnd = endOfMonth(viewDate);
    return eachDayOfInterval({
      start: startOfWeek(monthStart, { weekStartsOn: 0 }),
      end: endOfWeek(monthEnd, { weekStartsOn: 0 }),
    });
  }, [viewDate]);

  const selectedKey = format(selectedDate, "yyyy-MM-dd");
  const selectedSummary = calendarData?.dayMap.get(selectedKey);
  const net = (selectedSummary?.income ?? 0) - (selectedSummary?.expense ?? 0);

  const handleMonthChange = (nextDirection: 1 | -1) => {
    setDirection(nextDirection);
    setViewDate((current) => (nextDirection === 1 ? addMonths(current, 1) : subMonths(current, 1)));
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 pb-safe-offset-24">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Calendar</h2>
          <p className="text-sm text-zinc-500">Daily patterns, recurring dues, and month totals.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleMonthChange(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            aria-label="Previous month"
          >
            <CaretLeft size={18} weight="bold" />
          </button>
          <button
            type="button"
            onClick={() => handleMonthChange(1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            aria-label="Next month"
          >
            <CaretRight size={18} weight="bold" />
          </button>
        </div>
      </div>

      {!calendarData ? (
        <>
          <MonthSummarySkeleton />
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <Skeleton className="mb-4 h-6 w-36" />
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 35 }).map((_, index) => (
                <Skeleton key={index} className="h-16 rounded-xl" />
              ))}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="mb-5 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">{format(viewDate, "MMMM yyyy")}</h3>
              {calendarData.busiestSpendingDay && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(parseISO(calendarData.busiestSpendingDay!.dateKey))}
                  className="rounded-full bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-400"
                >
                  Busiest: {format(parseISO(calendarData.busiestSpendingDay.dateKey), "MMM d")}
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="text-xs uppercase tracking-wide text-zinc-500">Income</p>
                <div className={`mt-2 text-lg font-bold ${isPrivacyMode ? "blur-sm" : ""} text-emerald-400`}>
                  <BlurAmount value={calendarData.totalIncome} />
                </div>
              </div>
              <div className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="text-xs uppercase tracking-wide text-zinc-500">Expense</p>
                <div className={`mt-2 text-lg font-bold ${isPrivacyMode ? "blur-sm" : ""} text-red-400`}>
                  <BlurAmount value={calendarData.totalExpense} />
                </div>
              </div>
              <div className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="text-xs uppercase tracking-wide text-zinc-500">Net</p>
                <div className={`mt-2 text-lg font-bold ${isPrivacyMode ? "blur-sm" : ""} ${calendarData.totalIncome - calendarData.totalExpense >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                  <BlurAmount value={calendarData.totalIncome - calendarData.totalExpense} />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-3 grid grid-cols-7 gap-2 text-center text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day}>{day}</div>
              ))}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${year}-${month}`}
                initial={{ opacity: 0, x: direction * 32 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -32 }}
                transition={{ duration: 0.22, ease: "easeInOut" }}
                className="grid grid-cols-7 gap-2"
              >
                {days.map((day) => {
                  const dateKey = format(day, "yyyy-MM-dd");
                  const summary = calendarData.dayMap.get(dateKey);
                  const expense = summary?.expense ?? 0;
                  const income = summary?.income ?? 0;
                  const hasTransactions = Boolean(summary?.transactions.length);
                  const isSelected = isSameDay(day, selectedDate);
                  const intensity = calendarData.maxExpenseDay > 0 ? Math.max(expense / calendarData.maxExpenseDay, 0.25) : 0.35;

                  return (
                    <motion.button
                      key={dateKey}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setSelectedDate(day)}
                      className={`relative flex h-16 flex-col items-start rounded-xl border p-2 text-left transition-colors ${
                        isSelected
                          ? "border-emerald-500 bg-emerald-500/10"
                          : "border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:bg-zinc-900"
                      } ${!isSameMonth(day, viewDate) ? "opacity-45" : ""} ${isToday(day) ? "ring-2 ring-emerald-500/50" : ""}`}
                    >
                      <span className="text-xs font-semibold text-zinc-900 dark:text-white">{format(day, "d")}</span>
                      {summary?.recurringDue.length ? (
                        <Receipt size={12} weight="fill" className="absolute right-2 top-2 text-amber-400" />
                      ) : null}
                      {hasTransactions ? (
                        <div
                          className={`mt-auto rounded-full ${income >= expense ? "bg-emerald-400" : "bg-red-400"}`}
                          style={{
                            width: `${8 + intensity * 8}px`,
                            height: `${8 + intensity * 8}px`,
                            opacity: 0.55 + intensity * 0.45,
                          }}
                        />
                      ) : (
                        <div className="mt-auto h-2" />
                      )}
                    </motion.button>
                  );
                })}
              </motion.div>
            </AnimatePresence>

            <div className="mt-4 flex flex-wrap gap-4 rounded-2xl bg-zinc-50 px-3 py-2 text-xs text-zinc-500 dark:bg-zinc-950">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                Net positive / income day
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                Expense-heavy day
              </div>
              <div className="flex items-center gap-2">
                <Receipt size={12} weight="fill" className="text-amber-400" />
                Recurring due
              </div>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={selectedKey}
              initial={{ opacity: 0, height: 0, y: 8 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={{ opacity: 0, height: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="mt-5 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">{format(selectedDate, "EEEE, MMM d")}</h3>
                  <p className="text-xs text-zinc-500">
                    {selectedSummary?.transactions.length || selectedSummary?.recurringDue.length
                      ? "Daily detail"
                      : "No activity yet"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase tracking-wide text-zinc-500">Net</p>
                  <div className={`text-sm font-semibold ${net >= 0 ? "text-emerald-400" : "text-red-400"} ${isPrivacyMode ? "blur-sm" : ""}`}>
                    <BlurAmount value={net} />
                  </div>
                </div>
              </div>

              {selectedSummary?.recurringDue.length ? (
                <div className="mb-4 space-y-2">
                  {selectedSummary.recurringDue.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-2xl border border-amber-500/20 bg-amber-500/10 p-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-zinc-900 dark:text-white">{item.name} due today</p>
                        <p className="text-xs text-zinc-500">
                          <BlurAmount value={item.amount} /> • {item.category}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await markAsPaid(item.id);
                          toast("Recurring expense marked paid");
                        }}
                        className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-white"
                      >
                        Mark as Paid
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              {selectedSummary?.transactions.length ? (
                <div className="space-y-3">
                  {selectedSummary.transactions
                    .slice()
                    .sort((a, b) => b.timestamp - a.timestamp)
                    .map((transaction) => (
                      <DayTransactionRow key={transaction.id} transaction={transaction} />
                    ))}
                </div>
              ) : !selectedSummary?.recurringDue.length ? (
                <div className="flex flex-col items-center justify-center rounded-2xl bg-zinc-50 py-10 text-zinc-500 dark:bg-zinc-950">
                  <CalendarDots size={40} weight="duotone" className="mb-3 opacity-50" />
                  <p className="text-sm">No transactions on this day</p>
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
