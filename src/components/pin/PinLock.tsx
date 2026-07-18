import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, WarningCircle } from "@phosphor-icons/react";
import { NumericKeypad } from "./NumericKeypad";
import { verifyPin } from "../../lib/crypto";
import { useAppStore } from "../../store/appStore";

const MAX_LENGTH = 6;
const MAX_ATTEMPTS = 5;

interface PinLockProps {
  storedHash: string;
}

export function PinLock({ storedHash }: PinLockProps) {
  const { unlock } = useAppStore();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const shakeTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerShake = () => {
    setShaking(true);
    if (shakeTimeout.current) clearTimeout(shakeTimeout.current);
    shakeTimeout.current = setTimeout(() => setShaking(false), 600);
  };

  const handleDigit = (d: string) => {
    if (verifying || pin.length >= MAX_LENGTH) return;
    const next = pin + d;
    setPin(next);
    setError("");
    // Auto-submit when max length reached
    if (next.length === MAX_LENGTH) {
      handleVerify(next);
    }
  };

  const handleDelete = () => {
    if (verifying) return;
    setPin((p) => p.slice(0, -1));
    setError("");
  };

  const handleVerify = async (pinToVerify?: string) => {
    const value = pinToVerify ?? pin;
    if (value.length < 4) {
      setError("Enter at least 4 digits");
      return;
    }
    setVerifying(true);
    try {
      const ok = await verifyPin(value, storedHash);
      if (ok) {
        unlock();
      } else {
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        const remaining = MAX_ATTEMPTS - newAttempts;
        setError(remaining > 0 ? `Wrong PIN. ${remaining} attempt${remaining === 1 ? "" : "s"} left.` : "Too many attempts. App locked.");
        triggerShake();
        setPin("");
      }
    } finally {
      setVerifying(false);
    }
  };

  const tooManyAttempts = attempts >= MAX_ATTEMPTS;
  const dots = Array.from({ length: MAX_LENGTH }, (_, i) => ({ filled: i < pin.length }));

  return (
    <motion.div
      className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center px-6 py-12"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
    >
      {/* Lock icon */}
      <motion.div
        animate={{ scale: tooManyAttempts ? [1, 1.1, 0.95, 1] : 1 }}
        className="mb-8 w-20 h-20 rounded-3xl bg-zinc-800 border border-zinc-700 flex items-center justify-center"
      >
        <Lock size={40} weight="duotone" className="text-zinc-300" />
      </motion.div>

      {/* Heading */}
      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold text-white mb-2">Welcome Back</h1>
        <p className="text-zinc-400 text-sm">Enter your PIN to unlock</p>
      </div>

      {/* PIN dots with shake */}
      <motion.div
        className="flex gap-3 mb-8"
        animate={shaking ? { x: [-12, 12, -8, 8, -4, 4, 0] } : { x: 0 }}
        transition={{ duration: 0.5, ease: "easeInOut" }}
        aria-label="PIN input indicator"
      >
        {dots.map((dot, i) => (
          <motion.div
            key={i}
            animate={{
              backgroundColor: dot.filled
                ? shaking
                  ? "#ef4444"
                  : "#10b981"
                : "transparent",
              scale: dot.filled ? 1.15 : 1,
            }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="w-4 h-4 rounded-full border-2 border-zinc-600"
          />
        ))}
      </motion.div>

      {/* Error message */}
      <AnimatePresence mode="wait">
        {error && (
          <motion.div
            key={error}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 text-red-400 text-sm mb-4"
          >
            <WarningCircle size={16} weight="bold" className="flex-shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Keypad */}
      <NumericKeypad
        onDigit={handleDigit}
        onDelete={handleDelete}
        onConfirm={pin.length >= 4 ? () => handleVerify() : undefined}
        confirmLabel={verifying ? "Verifying…" : "Unlock"}
        disabled={tooManyAttempts || verifying}
      />

      {tooManyAttempts && (
        <p className="mt-6 text-zinc-500 text-xs text-center">
          Restart the app or clear site data to reset.
        </p>
      )}
    </motion.div>
  );
}
