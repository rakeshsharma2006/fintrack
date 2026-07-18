import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, CaretRight } from "@phosphor-icons/react";
import { NumericKeypad } from "./NumericKeypad";
import { hashPin } from "../../lib/crypto";
import { db } from "../../lib/db";
import { SETTING_KEYS } from "../../types";
import { useAppStore } from "../../store/appStore";

const MIN_LENGTH = 4;
const MAX_LENGTH = 6;

type Step = "enter" | "confirm";

export function PinSetup() {
  const { unlock, skipPin } = useAppStore();
  const [step, setStep] = useState<Step>("enter");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const current = step === "enter" ? pin : confirmPin;
  const setter = step === "enter" ? setPin : setConfirmPin;

  const handleDigit = (d: string) => {
    if (current.length >= MAX_LENGTH) return;
    setter((p) => p + d);
    setError("");
  };

  const handleDelete = () => {
    setter((p) => p.slice(0, -1));
    setError("");
  };

  const handleNext = async () => {
    if (step === "enter") {
      if (pin.length < MIN_LENGTH) {
        setError(`PIN must be at least ${MIN_LENGTH} digits`);
        return;
      }
      setStep("confirm");
      return;
    }

    // Confirm step
    if (confirmPin !== pin) {
      setError("PINs don't match. Try again.");
      setConfirmPin("");
      return;
    }

    setSaving(true);
    try {
      const hash = await hashPin(pin);
      await db.settings.put({ key: SETTING_KEYS.PIN_HASH, value: hash });
      unlock();
    } catch (e) {
      setError("Failed to save PIN. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const dots = Array.from({ length: MAX_LENGTH }, (_, i) => ({
    filled: i < current.length,
  }));

  return (
    <motion.div
      className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center px-6 py-12"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      {/* Icon */}
      <motion.div
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.1 }}
        className="mb-8 w-20 h-20 rounded-3xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center"
      >
        <ShieldCheck size={40} weight="duotone" className="text-emerald-400" />
      </motion.div>

      {/* Title */}
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="text-center mb-8"
      >
        <h1 className="text-2xl font-bold text-white mb-2">
          {step === "enter" ? "Create Your PIN" : "Confirm Your PIN"}
        </h1>
        <p className="text-zinc-400 text-sm">
          {step === "enter"
            ? "Choose a 4–6 digit PIN to secure your data"
            : "Re-enter your PIN to confirm"}
        </p>
      </motion.div>

      {/* PIN dots */}
      <div className="flex gap-3 mb-8" aria-label="PIN input indicator">
        {dots.map((dot, i) => (
          <motion.div
            key={i}
            animate={{
              backgroundColor: dot.filled ? "#10b981" : "transparent",
              scale: dot.filled ? 1.15 : 1,
            }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="w-4 h-4 rounded-full border-2 border-zinc-600"
          />
        ))}
      </div>

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="text-red-400 text-sm mb-4 text-center"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      {/* Keypad */}
      <NumericKeypad
        onDigit={handleDigit}
        onDelete={handleDelete}
        onConfirm={handleNext}
        confirmLabel={step === "enter" ? "Next" : saving ? "Saving…" : "Set PIN"}
        disabled={saving}
      />

      {/* Skip */}
      <motion.button
        whileTap={{ scale: 0.95 }}
        onClick={skipPin}
        className="mt-8 flex items-center gap-1 text-zinc-500 hover:text-zinc-300 text-sm transition-colors"
      >
        Skip for now <CaretRight size={16} weight="bold" />
      </motion.button>
    </motion.div>
  );
}
