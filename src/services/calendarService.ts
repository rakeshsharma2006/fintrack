import { format } from "date-fns";
import { db } from "../lib/db";
import type { Recurring, Transaction } from "../types";

export interface DaySummary {
  income: number;
  expense: number;
  transactions: Transaction[];
  recurringDue: Recurring[];
}

export interface MonthCalendarData {
  dayMap: Map<string, DaySummary>;
  totalIncome: number;
  totalExpense: number;
  busiestSpendingDay: { dateKey: string; amount: number } | null;
  maxExpenseDay: number;
}

export async function getMonthCalendarData(year: number, month: number): Promise<MonthCalendarData> {
  const startOfMonthTs = new Date(year, month, 1).getTime();
  const endOfMonthTs = new Date(year, month + 1, 0, 23, 59, 59, 999).getTime();

  const [txns, recurring] = await Promise.all([
    db.transactions.where("timestamp").between(startOfMonthTs, endOfMonthTs).filter((tx) => !tx.is_deleted).toArray(),
    db.recurring.filter((item) => !item.is_deleted).toArray(),
  ]);

  const dayMap = new Map<string, DaySummary>();
  let totalIncome = 0;
  let totalExpense = 0;

  for (const transaction of txns) {
    const dateKey = format(new Date(transaction.timestamp), "yyyy-MM-dd");
    const existing = dayMap.get(dateKey) ?? { income: 0, expense: 0, transactions: [], recurringDue: [] };
    if (transaction.type === "INCOME") {
      existing.income += transaction.amount;
      totalIncome += transaction.amount;
    } else {
      existing.expense += transaction.amount;
      totalExpense += transaction.amount;
    }
    existing.transactions.push(transaction);
    dayMap.set(dateKey, existing);
  }

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (const item of recurring) {
    if (item.due_day <= daysInMonth) {
      const dateKey = format(new Date(year, month, item.due_day), "yyyy-MM-dd");
      const existing = dayMap.get(dateKey) ?? { income: 0, expense: 0, transactions: [], recurringDue: [] };
      existing.recurringDue.push(item);
      dayMap.set(dateKey, existing);
    }
  }

  let busiestSpendingDay: { dateKey: string; amount: number } | null = null;
  let maxExpenseDay = 0;
  dayMap.forEach((summary, dateKey) => {
    if (summary.expense > maxExpenseDay) {
      maxExpenseDay = summary.expense;
      busiestSpendingDay = { dateKey, amount: summary.expense };
    }
  });

  return {
    dayMap,
    totalIncome,
    totalExpense,
    busiestSpendingDay,
    maxExpenseDay,
  };
}
