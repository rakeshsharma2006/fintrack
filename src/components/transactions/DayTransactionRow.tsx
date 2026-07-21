import { format } from "date-fns";
import type { Transaction } from "../../types";
import { BlurAmount } from "../ui/BlurAmount";
import { CategoryIcon } from "../../lib/categoryConfig";
import { getTransactionAmountDisplay } from "../../lib/transactionDisplay";

interface DayTransactionRowProps {
  transaction: Transaction;
}

export function DayTransactionRow({ transaction }: DayTransactionRowProps) {
  const amountDisplay = getTransactionAmountDisplay(transaction.type);
  const AmountIcon = amountDisplay.Icon;

  return (
    <div className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex min-w-0 items-center gap-3">
        <CategoryIcon category={transaction.category} size={16} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-zinc-900 dark:text-white">{transaction.category}</p>
          <p className="truncate text-xs text-zinc-500">
            {transaction.notes || format(transaction.timestamp, "h:mm a")}
          </p>
        </div>
      </div>
      <div className={`flex items-center gap-1 text-sm font-semibold ${amountDisplay.colorClass}`}>
        <AmountIcon size={15} weight="bold" />
        <span>{amountDisplay.sign}</span>
        <BlurAmount value={transaction.amount} currency={transaction.currency_code} />
      </div>
    </div>
  );
}
