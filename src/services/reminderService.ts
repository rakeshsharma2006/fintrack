import { db } from "../lib/db";
import { budgetService } from "./budgetService";
import { getRecurringStatus } from "./recurringService";

export type ReminderSeverity = "high" | "medium" | "low" | "positive";

export interface Reminder {
  id: string;
  type: "BUDGET" | "RECURRING" | "LOGGING" | "GOAL";
  message: string;
  severity: ReminderSeverity;
}

export async function getSmartReminders(): Promise<Reminder[]> {
  const reminders: Reminder[] = [];
  
  // 1. Budget almost exhausted
  const budgets = await db.budgets.toArray();
  for (const b of budgets) {
    const spent = await budgetService.getBudgetSpent(
      b.category || null,
      new Date(b.start_date),
      new Date(b.end_date)
    );
    const pct = (spent / b.amount_limit) * 100;
    if (pct >= 90) {
      reminders.push({
        id: `budget-${b.id}`,
        type: "BUDGET",
        message: `${b.category || "Overall"} budget ${Math.round(pct)}% used`,
        severity: pct >= 100 ? "high" : "medium",
      });
    }
  }
  
  // 2. Recurring payment due soon/overdue
  const recurring = await db.recurring.toArray();
  for (const r of recurring) {
    const status = getRecurringStatus(r.due_day, r.last_paid);
    if (status === "DUE_SOON") {
      reminders.push({
        id: `rec-${r.id}`,
        type: "RECURRING",
        message: `${r.name.replace(/\p{Emoji}/gu, "").trim()} payment due soon`,
        severity: "medium",
      });
    }
    if (status === "OVERDUE") {
      reminders.push({
        id: `rec-${r.id}`,
        type: "RECURRING",
        message: `${r.name.replace(/\p{Emoji}/gu, "").trim()} payment overdue`,
        severity: "high",
      });
    }
  }
  
  // 3. Expense not logged today
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  
  const todayTxns = await db.transactions
    .where("timestamp")
    .aboveOrEqual(todayStart.getTime())
    .count();
    
  if (todayTxns === 0 && new Date().getHours() >= 18) {
    reminders.push({
      id: "no-log-today",
      type: "LOGGING",
      message: "You haven't logged any expense today",
      severity: "low",
    });
  }
  
  // 4. Savings goal progressing (positive reinforcement)
  const goals = await db.wishlist.where("status").equals("PENDING").toArray();
  for (const g of goals) {
    const pct = (g.saved_amount / g.target_price) * 100;
    if (pct >= 50 && pct < 100) {
      reminders.push({
        id: `goal-${g.id}`,
        type: "GOAL",
        message: `${g.item_name.replace(/\p{Emoji}/gu, "").trim()} goal is ${Math.round(pct)}% complete!`,
        severity: "positive",
      });
    }
  }
  
  return reminders;
}
