import { v4 as uuidv4 } from "uuid";
import { db } from "../lib/db";
import type { WishlistItem } from "../types";
import { transactionService } from "./transactionService";

export const wishlistService = {
  /**
   * Adds a new wishlist/savings goal.
   */
  async addGoal(item_name: string, target_price: number, category: string = "Shopping"): Promise<string> {
    const newItem: WishlistItem = {
      id: uuidv4(),
      item_name,
      target_price,
      saved_amount: 0,
      category,
      status: "PENDING",
      updated_at: Date.now(),
      sync_status: "pending",
      is_deleted: false,
    };
    return db.wishlist.add(newItem);
  },

  /**
   * Retrieves all goals.
   */
  async getGoals(): Promise<WishlistItem[]> {
    return db.wishlist.filter(g => !g.is_deleted).toArray();
  },

  /**
   * Deletes a goal by ID.
   */
  async deleteGoal(id: string): Promise<number> {
    return db.wishlist.update(id, { is_deleted: true, sync_status: "pending", updated_at: Date.now() });
  },

  /**
   * Adds savings to a goal and logs an EXPENSE transaction.
   */
  async addSavings(id: string, amount: number, currency: string = "INR"): Promise<void> {
    const goal = await db.wishlist.get(id);
    if (!goal) return;

    const newSaved = goal.saved_amount + amount;
    const isPurchased = newSaved >= goal.target_price;

    await db.wishlist.update(id, {
      saved_amount: newSaved,
      status: isPurchased ? "PURCHASED" : "PENDING",
      updated_at: Date.now(),
      sync_status: "pending",
    });

    // Log this savings contribution as an expense so it reflects in analytics/budget
    await transactionService.addTransaction(
      amount,
      "EXPENSE",
      "Savings",
      `Saved for ${goal.item_name}`,
      currency
    );
  },
  
  /**
   * Marks a goal as purchased and optionally logs the final purchase.
   */
  async completePurchase(id: string, targetPrice: number, currency: string = "INR"): Promise<void> {
    await db.wishlist.update(id, { status: "PURCHASED", updated_at: Date.now(), sync_status: "pending" });
    
    // Log the actual purchase
    await transactionService.addTransaction(
      targetPrice,
      "EXPENSE",
      "Wishlist Purchase",
      "Final purchase completion",
      currency
    );
  }
};
