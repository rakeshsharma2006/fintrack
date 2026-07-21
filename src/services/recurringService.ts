import { db } from "../lib/db";
import type { Recurring } from "../types";

export async function addRecurring(item: Omit<Recurring, "id" | "updated_at" | "sync_status" | "is_deleted">): Promise<string> {
  const id = crypto.randomUUID();
  await db.recurring.add({
    ...item,
    id,
    updated_at: Date.now(),
    sync_status: "pending",
    is_deleted: false,
  });
  return id;
}

export async function deleteRecurring(id: string): Promise<number> {
  return db.recurring.update(id, { is_deleted: true, sync_status: "pending", updated_at: Date.now() });
}

export async function markAsPaid(recurringId: string): Promise<void> {
  const recurring = await db.recurring.get(recurringId);
  if (!recurring) return;

  await db.transactions.add({
    id: crypto.randomUUID(),
    amount: recurring.amount,
    type: "EXPENSE",
    category: recurring.category,
    currency_code: "INR",
    paymentMethod: "Cash",
    notes: `Recurring: ${recurring.name}`,
    timestamp: Date.now(),
    isRecurring: true,
    updated_at: Date.now(),
    sync_status: "pending",
    is_deleted: false,
  });

  await db.recurring.update(recurringId, { last_paid: new Date().toISOString(), updated_at: Date.now(), sync_status: "pending" });
}

export function getRecurringStatus(due_day: number, last_paid: string | null) {
  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();

  const paidThisMonth =
    last_paid &&
    new Date(last_paid).getMonth() === currentMonth &&
    new Date(last_paid).getFullYear() === currentYear;

  if (paidThisMonth) return "PAID";

  const daysUntilDue = due_day - today.getDate();

  if (daysUntilDue < 0) return "OVERDUE";
  if (daysUntilDue <= 3) return "DUE_SOON";
  return "UPCOMING";
}
