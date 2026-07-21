import { motion, AnimatePresence } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { Bank, Trash } from "@phosphor-icons/react";
import type { Transaction } from "../../types";
import { BlurAmount } from "../ui/BlurAmount";
import { transactionService } from "../../services/transactionService";
import { CategoryIcon } from "../../lib/categoryConfig";
import { getTransactionAmountDisplay } from "../../lib/transactionDisplay";

interface TransactionListProps {
  transactions: Transaction[];
}

export function TransactionList({ transactions }: TransactionListProps) {
  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-zinc-500">
        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
        >
          <Bank size={48} weight="duotone" className="mb-4 opacity-40 text-zinc-600" />
        </motion.div>
        <p className="text-sm">No transactions yet.</p>
        <p className="text-xs mt-1">Add your first expense!</p>
      </div>
    );
  }

  const handleDelete = async (id: string) => {
    await transactionService.deleteTransaction(id);
  };

  const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
  const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } };

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="flex flex-col gap-3 pb-24">
      <AnimatePresence mode="popLayout">
        {transactions.map((tx) => {
          const amountDisplay = getTransactionAmountDisplay(tx.type);
          const AmountIcon = amountDisplay.Icon;

          return (
          <motion.div
            layout
            key={tx.id}
            variants={item}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
            className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800/50 dark:bg-zinc-900"
          >
            {/* Delete Background */}
            <div className="absolute inset-0 bg-red-500/20 flex items-center justify-end px-6 z-0">
              <Trash size={20} weight="fill" className="text-red-500" />
            </div>

            {/* Draggable Foreground */}
            <motion.div
              drag="x"
              dragConstraints={{ left: -100, right: 0 }}
              dragElastic={0.2}
              whileTap={{ scale: 0.98 }}
              onDragEnd={(_, info) => {
                if (info.offset.x < -60) {
                  handleDelete(tx.id);
                }
              }}
              className="relative z-10 flex cursor-grab items-center justify-between rounded-2xl bg-white p-4 active:cursor-grabbing dark:bg-zinc-900"
            >
              <div className="flex items-center gap-3">
                <CategoryIcon category={tx.category} size={20} />
                <div>
                  <h4 className="text-sm font-semibold text-zinc-900 dark:text-white">{tx.category}</h4>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {formatDistanceToNow(tx.timestamp, { addSuffix: true })}
                  </p>
                </div>
              </div>

              <div className={`flex items-center gap-1 text-sm font-semibold ${amountDisplay.colorClass}`}>
                <AmountIcon size={15} weight="bold" />
                <span>{amountDisplay.sign}</span>
                <BlurAmount value={tx.amount} currency={tx.currency_code} />
              </div>
            </motion.div>
          </motion.div>
          );
        })}
      </AnimatePresence>
    </motion.div>
  );
}
