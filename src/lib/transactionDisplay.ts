import { TrendDown, TrendUp } from "@phosphor-icons/react";
import type { TransactionType } from "../types";

export function getTransactionAmountDisplay(type: TransactionType) {
  if (type === "INCOME") {
    return {
      sign: "+",
      colorClass: "text-emerald-400",
      Icon: TrendUp,
    };
  }

  return {
    sign: "-",
    colorClass: "text-red-400",
    Icon: TrendDown,
  };
}
