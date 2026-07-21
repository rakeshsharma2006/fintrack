// ─── Transaction ──────────────────────────────────────────────────────────────
export type TransactionType = "INCOME" | "EXPENSE";
export type PaymentMethod = "Cash" | "Card" | "UPI";

export interface Transaction {
  id: string;
  amount: number;
  type: TransactionType;
  category: string;
  currency_code: string; // default "INR"
  paymentMethod: PaymentMethod;
  notes: string;
  timestamp: number; // Unix ms
  isRecurring: boolean;
  updated_at: number;
  sync_status: "pending" | "synced";
  is_deleted?: boolean;
}

// ─── Budget ───────────────────────────────────────────────────────────────────
export interface Budget {
  id: string;
  amount_limit: number;
  category?: string | null; // null/undefined = overall budget
  start_date: string; // ISO date string
  end_date: string;   // ISO date string
  updated_at: number;
  sync_status: "pending" | "synced";
  is_deleted?: boolean;
}

// ─── Wishlist ─────────────────────────────────────────────────────────────────
export type WishlistStatus = "PENDING" | "PURCHASED";

export interface WishlistItem {
  id: string;
  item_name: string;
  target_price: number;
  saved_amount: number;
  category?: string;
  status: WishlistStatus;
  updated_at: number;
  sync_status: "pending" | "synced";
  is_deleted?: boolean;
}

// ─── Recurring ────────────────────────────────────────────────────────────────
export interface Recurring {
  id: string;
  name: string;
  amount: number;
  category: string;
  due_day: number; // 1–31
  last_paid: string | null; // ISO date string or null
  updated_at: number;
  sync_status: "pending" | "synced";
  is_deleted?: boolean;
}

// ─── Settings ─────────────────────────────────────────────────────────────────
export interface Setting {
  key: string;
  value: string;
}

// ─── Settings Keys ────────────────────────────────────────────────────────────
export const SETTING_KEYS = {
  PIN_HASH: "pin_hash",
  THEME: "theme",
  CURRENCY: "currency",
  PRIVACY_MODE: "privacy_mode",
} as const;

export type SettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS];

// ─── Split Bills ──────────────────────────────────────────────────────────────
export interface SplitParticipant {
  name: string;
  share: number;
  paid: boolean;
  is_me?: boolean;
}

export interface SplitBill {
  id: string;
  title: string;
  total_amount: number;
  participant_count: number;
  split_type: "EQUAL" | "CUSTOM";
  my_share: number;
  participants: SplitParticipant[];
  category: string;
  date: number; // Unix ms
  settled: boolean;
  sync_status: "pending" | "synced";
  updated_at: number;
  is_deleted?: boolean;
}

// ─── Shared Wallets ───────────────────────────────────────────────────────────
export interface SharedWallet {
  id: string;
  name: string;
  owner_id: string;
  invite_code: string;
  created_at: string;
}

export interface WalletMember {
  id: string;
  wallet_id: string;
  user_id: string;
  joined_at: string;
}

export interface WalletTransaction {
  id: string;
  wallet_id: string;
  user_id: string; // The user who added it
  amount: number;
  type: TransactionType;
  category: string;
  notes: string;
  timestamp: number; // Unix ms
  created_at: string;
}
