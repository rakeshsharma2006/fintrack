import { v4 as uuidv4 } from "uuid";
import { db } from "../lib/db";
import type { Budget } from "../types";

export const budgetService = {
  /**
   * Calculates the total amount spent on expenses for a given category (or overall) within a time range.
   */
  async getBudgetSpent(category: string | null, start: Date, end: Date): Promise<number> {
    const txns = await db.transactions
      .where("timestamp").between(start.getTime(), end.getTime())
      .and(t => t.type === "EXPENSE" && (!category || t.category === category) && !t.is_deleted)
      .toArray();
    return txns.reduce((sum, t) => sum + t.amount, 0);
  },

  /**
   * Adds a new budget.
   */
  async addBudget(
    amount_limit: number,
    category: string | null,
    start_date: string,
    end_date: string
  ): Promise<string> {
    const newBudget: Budget = {
      id: uuidv4(),
      amount_limit,
      category,
      start_date,
      end_date,
      updated_at: Date.now(),
      sync_status: "pending",
      is_deleted: false,
    };
    return db.budgets.add(newBudget);
  },

  /**
   * Retrieves all budgets.
   */
  async getBudgets(): Promise<Budget[]> {
    return db.budgets.filter(b => !b.is_deleted).toArray();
  },

  /**
   * Deletes a budget by ID.
   */
  async deleteBudget(id: string): Promise<number> {
    return db.budgets.update(id, { is_deleted: true, sync_status: "pending", updated_at: Date.now() });
  },
};
