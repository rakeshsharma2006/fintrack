/**
 * Shared category configuration — single source of truth for
 * category colors, Phosphor icons, and display names across the app.
 */
import {
  ForkKnife,
  Car,
  ShoppingBag,
  FilmSlate,
  Receipt,
  Heartbeat,
  PiggyBank,
  Trophy,
  Briefcase,
  House,
  GraduationCap,
  Lightning,
  Question,
} from "@phosphor-icons/react";

export interface CategoryConfig {
  color: string;       // Tailwind-compatible hex
  bgClass: string;     // e.g. "bg-amber-500/15"
  textClass: string;   // e.g. "text-amber-400"
  Icon: React.ElementType;
}

export const EXPENSE_CATEGORIES = [
  "Food",
  "Travel",
  "Shopping",
  "Entertainment",
  "Utilities",
  "Health",
  "Other",
] as const;

export const INCOME_CATEGORIES = [
  "Salary",
  "Freelance",
  "Gift",
  "Interest",
  "Investment",
  "Other",
] as const;

export const CATEGORY_CONFIG: Record<string, CategoryConfig> = {
  Food: {
    color: "#f59e0b",
    bgClass: "bg-amber-500/15",
    textClass: "text-amber-400",
    Icon: ForkKnife,
  },
  Travel: {
    color: "#a855f7",
    bgClass: "bg-purple-500/15",
    textClass: "text-purple-400",
    Icon: Car,
  },
  Shopping: {
    color: "#3b82f6",
    bgClass: "bg-blue-500/15",
    textClass: "text-blue-400",
    Icon: ShoppingBag,
  },
  Entertainment: {
    color: "#ec4899",
    bgClass: "bg-pink-500/15",
    textClass: "text-pink-400",
    Icon: FilmSlate,
  },
  Bills: {
    color: "#f97316",
    bgClass: "bg-orange-500/15",
    textClass: "text-orange-400",
    Icon: Receipt,
  },
  Health: {
    color: "#ef4444",
    bgClass: "bg-red-500/15",
    textClass: "text-red-400",
    Icon: Heartbeat,
  },
  Savings: {
    color: "#10b981",
    bgClass: "bg-emerald-500/15",
    textClass: "text-emerald-400",
    Icon: PiggyBank,
  },
  Wishlist: {
    color: "#10b981",
    bgClass: "bg-emerald-500/15",
    textClass: "text-emerald-400",
    Icon: Trophy,
  },
  "Wishlist Purchase": {
    color: "#10b981",
    bgClass: "bg-emerald-500/15",
    textClass: "text-emerald-400",
    Icon: Trophy,
  },
  Work: {
    color: "#6366f1",
    bgClass: "bg-indigo-500/15",
    textClass: "text-indigo-400",
    Icon: Briefcase,
  },
  Housing: {
    color: "#14b8a6",
    bgClass: "bg-teal-500/15",
    textClass: "text-teal-400",
    Icon: House,
  },
  Education: {
    color: "#8b5cf6",
    bgClass: "bg-violet-500/15",
    textClass: "text-violet-400",
    Icon: GraduationCap,
  },
  Utilities: {
    color: "#f97316",
    bgClass: "bg-orange-500/15",
    textClass: "text-orange-400",
    Icon: Lightning,
  },
  Salary: {
    color: "#10b981",
    bgClass: "bg-emerald-500/15",
    textClass: "text-emerald-400",
    Icon: Briefcase,
  },
  Freelance: {
    color: "#6366f1",
    bgClass: "bg-indigo-500/15",
    textClass: "text-indigo-400",
    Icon: Briefcase,
  },
  Gift: {
    color: "#ec4899",
    bgClass: "bg-pink-500/15",
    textClass: "text-pink-400",
    Icon: Trophy,
  },
  Interest: {
    color: "#14b8a6",
    bgClass: "bg-teal-500/15",
    textClass: "text-teal-400",
    Icon: PiggyBank,
  },
  Investment: {
    color: "#8b5cf6",
    bgClass: "bg-violet-500/15",
    textClass: "text-violet-400",
    Icon: PiggyBank,
  },
  Other: {
    color: "#71717a",
    bgClass: "bg-zinc-500/15",
    textClass: "text-zinc-400",
    Icon: Question,
  },
};

/** Fallback for unknown categories */
export const DEFAULT_CATEGORY_CONFIG: CategoryConfig = {
  color: "#71717a",
  bgClass: "bg-zinc-700/30",
  textClass: "text-zinc-400",
  Icon: Question,
};

export function getCategoryConfig(category: string): CategoryConfig {
  return CATEGORY_CONFIG[category] ?? DEFAULT_CATEGORY_CONFIG;
}

/** CategoryIcon renders the icon in its colored badge */
interface CategoryIconProps {
  category: string;
  size?: number;
  className?: string;
}

export function CategoryIcon({ category, size = 20, className = "" }: CategoryIconProps) {
  const config = getCategoryConfig(category);
  const { Icon, bgClass, textClass } = config;
  return (
    <div className={`rounded-xl flex items-center justify-center ${bgClass} ${className}`}
         style={{ width: size + 20, height: size + 20 }}>
      <Icon size={size} weight="duotone" className={textClass} />
    </div>
  );
}
