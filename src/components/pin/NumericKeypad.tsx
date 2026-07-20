import { motion } from "framer-motion";
import { Backspace } from "@phosphor-icons/react";

interface NumericKeypadProps {
  onDigit: (digit: string) => void;
  onDelete: () => void;
  onConfirm?: () => void;
  confirmLabel?: string;
  disabled?: boolean;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "BACKSPACE"];

export function NumericKeypad({
  onDigit,
  onDelete,
  onConfirm,
  confirmLabel = "OK",
  disabled = false,
}: NumericKeypadProps) {
  const handleKey = (key: string) => {
    if (disabled) return;
    if (key === "BACKSPACE") {
      onDelete();
    } else if (key === "") {
      return;
    } else {
      onDigit(key);
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-xs select-none grid-cols-3 gap-3">
      {KEYS.map((key, i) => {
        const isEmpty = key === "";
        const isDelete = key === "BACKSPACE";

        return (
          <motion.button
            key={i}
            whileTap={!isEmpty ? { scale: 0.88 } : {}}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            onClick={() => handleKey(key)}
            disabled={isEmpty || disabled}
            aria-label={isDelete ? "Delete" : key || undefined}
            className={[
              "flex h-16 items-center justify-center rounded-2xl text-xl font-semibold transition-colors duration-150",
              isEmpty
                ? "pointer-events-none"
                : isDelete
                  ? "bg-zinc-100 text-zinc-500 hover:bg-zinc-200 active:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:active:bg-zinc-600"
                  : "bg-zinc-100 text-zinc-900 hover:bg-zinc-200 active:bg-zinc-300 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700 dark:active:bg-zinc-600",
              disabled ? "opacity-40" : "",
            ].join(" ")}
          >
            {isDelete ? <Backspace size={20} weight="bold" /> : key}
          </motion.button>
        );
      })}

      {onConfirm && (
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={onConfirm}
          disabled={disabled}
          className="col-span-3 mt-1 h-12 rounded-2xl bg-emerald-500 text-base font-semibold text-white transition-colors duration-150 hover:bg-emerald-400 disabled:opacity-40"
        >
          {confirmLabel}
        </motion.button>
      )}
    </div>
  );
}
