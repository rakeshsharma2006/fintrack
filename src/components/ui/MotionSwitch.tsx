import { motion } from "framer-motion";

interface MotionSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
}

export function MotionSwitch({ checked, onCheckedChange, disabled = false, ariaLabel }: MotionSwitchProps) {
  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      whileHover={!disabled ? { scale: 1.02 } : undefined}
      whileTap={!disabled ? { scale: 0.96 } : undefined}
      disabled={disabled}
      onClick={() => !disabled && onCheckedChange(!checked)}
      className={`relative h-7 w-12 rounded-full transition-colors duration-200 ${
        checked ? "bg-emerald-500" : "bg-zinc-700"
      } ${disabled ? "opacity-60" : ""}`}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 480, damping: 32, duration: 0.22 }}
        className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow ${
          checked ? "left-6" : "left-1"
        }`}
      />
    </motion.button>
  );
}
