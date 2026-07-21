import Dexie, { type Table } from "dexie";
import type { Transaction, Budget, WishlistItem, Recurring, Setting, SplitBill } from "../types";

export class FinanceDB extends Dexie {
  transactions!: Table<Transaction, string>;
  budgets!: Table<Budget, string>;
  wishlist!: Table<WishlistItem, string>;
  recurring!: Table<Recurring, string>;
  settings!: Table<Setting, string>;
  splitBills!: Table<SplitBill, string>;

  constructor() {
    super("FinanceDB");

    this.version(1).stores({
      // Primary key first, then indexed fields
      transactions: "id, type, category, currency_code, timestamp, isRecurring",
      budgets:      "id, category, start_date, end_date",
      wishlist:     "id, status",
      recurring:    "id, category, due_day",
      settings:     "key", // key-value store — key is the primary key
    });

    this.version(2).stores({
      transactions: "id, type, category, currency_code, timestamp, isRecurring, sync_status",
      budgets:      "id, category, start_date, end_date, sync_status",
      wishlist:     "id, status, sync_status",
      recurring:    "id, category, due_day, sync_status",
    }).upgrade(tx => {
      const now = Date.now();
      return Promise.all([
        tx.table("transactions").toCollection().modify(item => {
          item.sync_status = "pending";
          item.updated_at = now;
        }),
        tx.table("budgets").toCollection().modify(item => {
          item.sync_status = "pending";
          item.updated_at = now;
        }),
        tx.table("wishlist").toCollection().modify(item => {
          item.sync_status = "pending";
          item.updated_at = now;
        }),
        tx.table("recurring").toCollection().modify(item => {
          item.sync_status = "pending";
          item.updated_at = now;
        })
      ]);
    });

    this.version(3).stores({
      splitBills: "id, date, settled, sync_status"
    });

    this.version(4).stores({
      transactions: "id, type, category, currency_code, timestamp, isRecurring, sync_status",
      budgets: "id, category, start_date, end_date, sync_status",
      wishlist: "id, status, sync_status",
      recurring: "id, category, due_day, sync_status",
      settings: "key",
      splitBills: "id, date, settled, sync_status",
    }).upgrade((tx) => {
      return tx.table("transactions").toCollection().modify((item) => {
        item.paymentMethod = item.paymentMethod ?? "Cash";
      });
    });
  }
}

/** Singleton DB instance — import this everywhere */
export const db = new FinanceDB();
