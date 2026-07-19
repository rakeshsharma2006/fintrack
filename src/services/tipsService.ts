import {
  Calendar,
  Coins,
  ForkKnife,
  Heartbeat,
  PiggyBank,
  Receipt,
  ShieldCheck,
  Target,
  TrendUp,
  Trophy,
  Wallet,
  WarningCircle,
} from "@phosphor-icons/react";
import { db } from "../lib/db";
import { calculateHealthScore } from "./healthScore";
import type { Recurring, Transaction, WishlistItem } from "../types";

export type TipCategory = "budgeting" | "saving" | "spending" | "general";

export interface GoalSnapshot {
  id: string;
  name: string;
  progress: number;
}

export interface UserFinancialSnapshot {
  transactionCount: number;
  categoryPercentages: Record<string, number>;
  activeGoals: number;
  healthScore: number;
  weekendSpendRatio: number;
  consistencyScore: number;
  recurringToIncomeRatio: number;
  totalBalance: number;
  avgMonthlySpend: number;
  goals: GoalSnapshot[];
  currentMonthIncome: number;
  currentMonthExpense: number;
}

export interface Tip {
  id: string;
  category: TipCategory;
  condition: (data: UserFinancialSnapshot) => boolean;
  message: string;
  icon: string;
}

export const TIP_ICON_MAP = {
  Calendar,
  Coins,
  ForkKnife,
  Heartbeat,
  PiggyBank,
  Receipt,
  ShieldCheck,
  Target,
  TrendUp,
  Trophy,
  Wallet,
  WarningCircle,
} as const;

export const TIP_CATEGORY_STYLES: Record<TipCategory, { border: string; iconBg: string; iconText: string }> = {
  budgeting: {
    border: "border-amber-400",
    iconBg: "bg-amber-500/15",
    iconText: "text-amber-400",
  },
  saving: {
    border: "border-emerald-400",
    iconBg: "bg-emerald-500/15",
    iconText: "text-emerald-400",
  },
  spending: {
    border: "border-red-400",
    iconBg: "bg-red-500/15",
    iconText: "text-red-400",
  },
  general: {
    border: "border-sky-400",
    iconBg: "bg-sky-500/15",
    iconText: "text-sky-400",
  },
};

export const tips: Tip[] = [
  {
    id: "high-food-spend",
    category: "spending",
    condition: (data) => (data.categoryPercentages.Food ?? 0) > 35,
    message: "You're spending over a third of your budget on food. Try meal planning to cut costs.",
    icon: "ForkKnife",
  },
  {
    id: "no-savings-goal",
    category: "saving",
    condition: (data) => data.activeGoals === 0,
    message: "You don't have any savings goals yet. Setting one can help you save faster.",
    icon: "Target",
  },
  {
    id: "low-health-score",
    category: "general",
    condition: (data) => data.healthScore < 50,
    message: "Your financial health score is low. Focus on staying within budget this month.",
    icon: "Heartbeat",
  },
  {
    id: "weekend-overspend",
    category: "spending",
    condition: (data) => data.weekendSpendRatio > 1.5,
    message: "You tend to spend significantly more on weekends. Setting a weekend budget could help.",
    icon: "Calendar",
  },
  {
    id: "good-consistency",
    category: "general",
    condition: (data) => data.consistencyScore > 80,
    message: "Great job keeping your spending consistent! This is a strong financial habit.",
    icon: "TrendUp",
  },
  {
    id: "recurring-heavy",
    category: "budgeting",
    condition: (data) => data.recurringToIncomeRatio > 0.4,
    message: "Your recurring expenses take up a large share of your income. Review subscriptions you may not need.",
    icon: "Receipt",
  },
  {
    id: "no-emergency-buffer",
    category: "saving",
    condition: (data) => data.totalBalance < data.avgMonthlySpend * 0.5,
    message: "Consider building an emergency fund covering at least 1-2 months of expenses.",
    icon: "ShieldCheck",
  },
  {
    id: "goal-almost-done",
    category: "saving",
    condition: (data) => data.goals.some((g) => g.progress >= 80 && g.progress < 100),
    message: "You're close to completing a savings goal! A little more and you'll get there.",
    icon: "Trophy",
  },
  {
    id: "expense-over-income",
    category: "budgeting",
    condition: (data) => data.currentMonthExpense > data.currentMonthIncome && data.currentMonthIncome > 0,
    message: "Your expenses are outpacing income this month. Trim one flexible category before month-end.",
    icon: "Wallet",
  },
  {
    id: "strong-balance",
    category: "saving",
    condition: (data) => data.totalBalance > data.avgMonthlySpend * 2,
    message: "Your balance is covering multiple months of spending. That's a solid safety cushion.",
    icon: "PiggyBank",
  },
  {
    id: "track-small-expenses",
    category: "general",
    condition: () => true,
    message: "Small daily purchases add up quickly. Logging them consistently improves your visibility.",
    icon: "Coins",
  },
  {
    id: "review-weekly",
    category: "general",
    condition: () => true,
    message: "A quick weekly review helps catch overspending before it becomes a monthly problem.",
    icon: "Calendar",
  },
  {
    id: "set-category-cap",
    category: "budgeting",
    condition: () => true,
    message: "Try setting at least one category budget to make overspending visible sooner.",
    icon: "WarningCircle",
  },
];

export const onboardingTips: Tip[] = [
  {
    id: "onboard-budget",
    category: "budgeting",
    condition: () => true,
    message: "Add your first budget to start tracking your limits and monthly pace.",
    icon: "Wallet",
  },
  {
    id: "onboard-goal",
    category: "saving",
    condition: () => true,
    message: "Create a savings goal so the app can track progress toward something concrete.",
    icon: "Target",
  },
  {
    id: "onboard-log",
    category: "general",
    condition: () => true,
    message: "Log a few more transactions to unlock more personalized suggestions.",
    icon: "TrendUp",
  },
];

function average(values: number[]) {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function getMonthKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}`;
}

function buildCategoryPercentages(expenses: Transaction[]) {
  const totalExpense = expenses.reduce((sum, tx) => sum + tx.amount, 0);
  if (totalExpense === 0) return {};

  const totals = expenses.reduce<Record<string, number>>((acc, tx) => {
    acc[tx.category] = (acc[tx.category] ?? 0) + tx.amount;
    return acc;
  }, {});

  return Object.fromEntries(
    Object.entries(totals).map(([category, amount]) => [category, (amount / totalExpense) * 100]),
  );
}

function getWeekendSpendRatio(expenses: Transaction[]) {
  const weekend = expenses.filter((tx) => {
    const day = new Date(tx.timestamp).getDay();
    return day === 0 || day === 6;
  });
  const weekday = expenses.filter((tx) => {
    const day = new Date(tx.timestamp).getDay();
    return day !== 0 && day !== 6;
  });

  const weekendAvg = average(weekend.map((tx) => tx.amount));
  const weekdayAvg = average(weekday.map((tx) => tx.amount));
  if (weekdayAvg === 0) return weekendAvg > 0 ? 2 : 1;
  return weekendAvg / weekdayAvg;
}

function getAverageMonthlySpend(expenses: Transaction[]) {
  const monthlyTotals = expenses.reduce<Record<string, number>>((acc, tx) => {
    acc[getMonthKey(new Date(tx.timestamp))] = (acc[getMonthKey(new Date(tx.timestamp))] ?? 0) + tx.amount;
    return acc;
  }, {});
  return average(Object.values(monthlyTotals));
}

function getRecurringToIncomeRatio(recurring: Recurring[], transactions: Transaction[]) {
  const recurringTotal = recurring.reduce((sum, item) => sum + item.amount, 0);
  const incomeByMonth = transactions
    .filter((tx) => tx.type === "INCOME")
    .reduce<Record<string, number>>((acc, tx) => {
      acc[getMonthKey(new Date(tx.timestamp))] = (acc[getMonthKey(new Date(tx.timestamp))] ?? 0) + tx.amount;
      return acc;
    }, {});
  const avgMonthlyIncome = average(Object.values(incomeByMonth));
  if (avgMonthlyIncome === 0) return recurringTotal > 0 ? 1 : 0;
  return recurringTotal / avgMonthlyIncome;
}

function buildGoalSnapshots(goals: WishlistItem[]): GoalSnapshot[] {
  return goals
    .filter((goal) => !goal.is_deleted)
    .map((goal) => ({
      id: goal.id,
      name: goal.item_name,
      progress: goal.target_price > 0 ? Math.min((goal.saved_amount / goal.target_price) * 100, 100) : 0,
    }));
}

export async function buildFinancialSnapshot(): Promise<UserFinancialSnapshot> {
  const [transactions, recurring, wishlistGoals, healthScore] = await Promise.all([
    db.transactions.filter((tx) => !tx.is_deleted).toArray(),
    db.recurring.filter((item) => !item.is_deleted).toArray(),
    db.wishlist.filter((goal) => !goal.is_deleted).toArray(),
    calculateHealthScore(),
  ]);

  const expenses = transactions.filter((tx) => tx.type === "EXPENSE");
  const now = new Date();
  const currentMonthKey = getMonthKey(now);

  const currentMonthIncome = transactions
    .filter((tx) => tx.type === "INCOME" && getMonthKey(new Date(tx.timestamp)) === currentMonthKey)
    .reduce((sum, tx) => sum + tx.amount, 0);
  const currentMonthExpense = expenses
    .filter((tx) => getMonthKey(new Date(tx.timestamp)) === currentMonthKey)
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalBalance = transactions.reduce(
    (sum, tx) => sum + (tx.type === "INCOME" ? tx.amount : -tx.amount),
    0,
  );

  const goals = buildGoalSnapshots(wishlistGoals);

  return {
    transactionCount: transactions.length,
    categoryPercentages: buildCategoryPercentages(expenses),
    activeGoals: wishlistGoals.filter((goal) => goal.status === "PENDING").length,
    healthScore: healthScore.totalScore,
    weekendSpendRatio: getWeekendSpendRatio(expenses),
    consistencyScore: healthScore.spendingConsistency,
    recurringToIncomeRatio: getRecurringToIncomeRatio(recurring, transactions),
    totalBalance,
    avgMonthlySpend: getAverageMonthlySpend(expenses),
    goals,
    currentMonthIncome,
    currentMonthExpense,
  };
}

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getRelevantTips(snapshot: UserFinancialSnapshot, count = 3): Tip[] {
  if (snapshot.transactionCount < 5) {
    return onboardingTips.slice(0, count);
  }

  const matching = tips.filter((tip) => tip.condition(snapshot));
  const specific = shuffle(matching.filter((tip) => tip.category !== "general"));
  const general = shuffle(matching.filter((tip) => tip.category === "general"));
  return [...specific, ...general].slice(0, count);
}

export function getAllMatchingTips(snapshot: UserFinancialSnapshot): Tip[] {
  if (snapshot.transactionCount < 5) return onboardingTips;

  const matching = tips.filter((tip) => tip.condition(snapshot));
  return [...matching].sort((a, b) => {
    if (a.category === b.category) return a.id.localeCompare(b.id);
    if (a.category === "general") return 1;
    if (b.category === "general") return -1;
    return a.category.localeCompare(b.category);
  });
}
