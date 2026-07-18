import { motion } from "framer-motion";
import { Backspace } from "@phosphor-icons/react";

interface NumericKeypadProps {
  onDigit: (digit: string) => void;
  onDelete: () => void;
  onConfirm?: () => void;
  confirmLabel?: string;
  disabled?: boolean;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

export function NumericKeypad({
  onDigit,
  onDelete,
  onConfirm,
  confirmLabel = "OK",
  disabled = false,
}: NumericKeypadProps) {
  const handleKey = (key: string) => {
    if (disabled) return;
    if (key === "⌫") {
      onDelete();
    } else if (key === "") {
      // empty slot — no action
    } else {
      onDigit(key);
    }
  };

  return (
    <div className="grid grid-cols-3 gap-3 w-full max-w-xs mx-auto select-none">
      {KEYS.map((key, i) => {
        const isEmpty = key === "";
        const isDelete = key === "⌫";

        return (
          <motion.button
            key={i}
            whileTap={!isEmpty ? { scale: 0.88 } : {}}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            onClick={() => handleKey(key)}
            disabled={isEmpty || disabled}
            aria-label={isDelete ? "Delete" : key || undefined}
            className={[
              "h-16 rounded-2xl flex items-center justify-center text-xl font-semibold",
              "transition-colors duration-150",
              isEmpty
                ? "pointer-events-none"
                : isDelete
                ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-300 active:bg-zinc-600"
                : "bg-zinc-800 hover:bg-zinc-700 text-white active:bg-zinc-600",
              disabled ? "opacity-40" : "",
            ].join(" ")}
          >
            {isDelete ? <Backspace size={20} weight="bold" /> : key}
          </motion.button>
        );
      })}

      {/* Confirm button spans full row below if provided */}
      {onConfirm && (
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={onConfirm}
          disabled={disabled}
          className="col-span-3 h-12 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-semibold text-base transition-colors duration-150 mt-1 disabled:opacity-40"
        >
          {confirmLabel}
        </motion.button>
      )}
    </div>
  );
}
