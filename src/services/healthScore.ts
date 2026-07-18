import { db } from "../lib/db";
import {
  startOfWeek,
  endOfWeek,
  subWeeks,
  startOfMonth,
  endOfMonth,
} from "date-fns";
import type { Transaction, Budget, WishlistItem } from "../types";

export interface HealthScoreFactors {
  budgetAdherence: number;
  savingsGoalProgress: number;
  spendingConsistency: number;
  spendingToIncomeRatio: number;
  totalScore: number;
  lowestFactor: keyof Omit<HealthScoreFactors, "totalScore" | "lowestFactor" | "suggestion">;
  suggestion: string;
}

const SUGGESTIONS: Record<string, string> = {
  budgetAdherence:
    "You're over budget this month. Try identifying your top spending category and cutting back.",
  savingsGoalProgress:
    "Your savings goals need attention. Even small, consistent contributions add up fast.",
  spendingConsistency:
    "Your spending varies a lot week to week. Try setting a weekly allowance to stay consistent.",
  spendingToIncomeRatio:
    "You're spending a high portion of your income. Aim to keep expenses below 50% of income.",
};

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function getWeeklySpendTotals(transactions: Transaction[]): number[] {
  const now = new Date();
  // Get the last 4 week windows
  const weeks: number[] = [];
  for (let i = 0; i < 4; i++) {
    const weekStart = startOfWeek(subWeeks(now, i)).getTime();
    const weekEnd = endOfWeek(subWeeks(now, i)).getTime();
    const weekTotal = transactions
      .filter(
        (t) =>
          t.type === "EXPENSE" &&
          t.timestamp >= weekStart &&
          t.timestamp <= weekEnd
      )
      .reduce((sum, t) => sum + t.amount, 0);
    weeks.push(weekTotal);
  }
  return weeks;
}

export async function calculateHealthScore(): Promise<HealthScoreFactors> {
  const now = new Date();

  // Load all data from DB
  const allTransactions = await db.transactions.filter(t => !t.is_deleted).toArray();
  const budgets: Budget[] = await db.budgets.filter(b => !b.is_deleted).toArray();
  const wishlistGoals: WishlistItem[] = await db.wishlist.filter(g => !g.is_deleted).toArray();

  const monthStart = startOfMonth(now).getTime();
  const monthEnd = endOfMonth(now).getTime();

  const monthTxns = allTransactions.filter(
    (t) => t.timestamp >= monthStart && t.timestamp <= monthEnd
  );
  const last30DaysTxns = allTransactions.filter(
    (t) => t.timestamp >= now.getTime() - 30 * 24 * 60 * 60 * 1000
  );

  // ─── Factor 1: Budget Adherence (30%) ────────────────────────────────────
  const nowIso = now.toISOString();
  const overallBudget = budgets.find(
    (b) =>
      !b.category && b.start_date <= nowIso && b.end_date >= nowIso
  );
  const totalBudget = overallBudget ? overallBudget.amount_limit : 0;
  const totalSpent = monthTxns
    .filter((t) => t.type === "EXPENSE")
    .reduce((sum, t) => sum + t.amount, 0);

  const budgetAdherence =
    totalBudget > 0
      ? clamp(100 - ((totalSpent - totalBudget) / totalBudget) * 100)
      : 100; // No budget set → neutral full score

  // ─── Factor 2: Savings Goal Progress (25%) ────────────────────────────────
  const pendingGoals = wishlistGoals.filter((g) => g.status === "PENDING");
  const avgGoalProgress =
    pendingGoals.length > 0
      ? clamp(
          pendingGoals.reduce(
            (sum, g) => sum + (g.saved_amount / g.target_price) * 100,
            0
          ) / pendingGoals.length
        )
      : 50; // Neutral if no goals

  // ─── Factor 3: Spending Consistency (25%) ────────────────────────────────
  const weeklyTotals = getWeeklySpendTotals(last30DaysTxns);
  const mean =
    weeklyTotals.reduce((a, b) => a + b, 0) / weeklyTotals.length || 0;
  const variance =
    weeklyTotals.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) /
    weeklyTotals.length;
  const stdDev = Math.sqrt(variance);
  const consistencyScore =
    mean > 0 ? clamp(100 - (stdDev / mean) * 100) : 100;

  // ─── Factor 4: Spending-to-Income Ratio (20%) ────────────────────────────
  const totalIncome = monthTxns
    .filter((t) => t.type === "INCOME")
    .reduce((sum, t) => sum + t.amount, 0);
  const ratio = totalIncome > 0 ? totalSpent / totalIncome : 1;
  // 50% spend-to-income = 100 score, scales down after
  const ratioScore = clamp(100 - (ratio * 100 - 50));

  // ─── Final Score ──────────────────────────────────────────────────────────
  const totalScore = Math.round(
    budgetAdherence * 0.3 +
      avgGoalProgress * 0.25 +
      consistencyScore * 0.25 +
      ratioScore * 0.2
  );

  // Determine the lowest-scoring factor
  const factors = {
    budgetAdherence,
    savingsGoalProgress: avgGoalProgress,
    spendingConsistency: consistencyScore,
    spendingToIncomeRatio: ratioScore,
  };
  const lowestFactor = (
    Object.entries(factors) as [
      keyof typeof factors,
      number
    ][]
  ).sort(([, a], [, b]) => a - b)[0][0];

  return {
    budgetAdherence,
    savingsGoalProgress: avgGoalProgress,
    spendingConsistency: consistencyScore,
    spendingToIncomeRatio: ratioScore,
    totalScore: clamp(totalScore),
    lowestFactor,
    suggestion: SUGGESTIONS[lowestFactor] ?? "Keep it up! You're doing great.",
  };
}
