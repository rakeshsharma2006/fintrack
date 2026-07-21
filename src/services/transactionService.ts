import { v4 as uuidv4 } from "uuid";
import { db } from "../lib/db";
import type { PaymentMethod, Transaction, TransactionType } from "../types";

export const transactionService = {
  /**
   * Adds a new transaction to the database.
   */
  async addTransaction(
    amount: number,
    type: TransactionType,
    category: string,
    notes: string = "",
    currency_code: string = "INR",
    timestamp: number = Date.now(),
    paymentMethod: PaymentMethod = "Cash"
  ): Promise<string> {
    const newTransaction: Transaction = {
      id: uuidv4(),
      amount,
      type,
      category,
      currency_code,
      paymentMethod,
      notes,
      timestamp,
      isRecurring: false,
      updated_at: Date.now(),
      sync_status: "pending",
      is_deleted: false,
    };
    return db.transactions.add(newTransaction);
  },

  /**
   * Retrieves all transactions, sorted by timestamp descending.
   */
  async getTransactions(limit?: number): Promise<Transaction[]> {
    let query = db.transactions.orderBy("timestamp").reverse().filter(t => !t.is_deleted);
    if (limit) {
      return query.limit(limit).toArray();
    }
    return query.toArray();
  },

  /**
   * Updates an existing transaction.
   */
  async updateTransaction(id: string, updates: Partial<Transaction>): Promise<number> {
    return db.transactions.update(id, {
      ...updates,
      updated_at: Date.now(),
      sync_status: "pending"
    });
  },

  /**
   * Deletes a transaction by ID.
   */
  async deleteTransaction(id: string): Promise<number> {
    return db.transactions.update(id, { is_deleted: true, sync_status: "pending", updated_at: Date.now() });
  },

  /**
   * Gets the top 3 most frequently used expense categories.
   * Scans history to provide quick-add shortcuts.
   */
  async getTopExpenseCategories(): Promise<string[]> {
    const expenses = await db.transactions
      .where("type")
      .equals("EXPENSE")
      .filter(t => !t.is_deleted)
      .toArray();

    const counts: Record<string, number> = {};
    expenses.forEach((tx) => {
      counts[tx.category] = (counts[tx.category] || 0) + 1;
    });

    // Sort descending by count
    const sorted = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([cat]) => cat);

    // Provide fallbacks if not enough data
    const fallbacks = ["Food", "Travel", "Shopping"];
    const result = new Set([...sorted, ...fallbacks]);
    
    return Array.from(result).slice(0, 3);
  },
};
