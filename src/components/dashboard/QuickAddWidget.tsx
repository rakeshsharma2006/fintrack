import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Spinner, X, Microphone, SquaresFour } from "@phosphor-icons/react";
import { transactionService } from "../../services/transactionService";
import { NumericKeypad } from "../pin/NumericKeypad";
import { CategoryIcon, EXPENSE_CATEGORIES, getCategoryConfig } from "../../lib/categoryConfig";
import { useToast } from "../ui/ToastProvider";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { parseVoiceInput } from "../../services/voiceParseService";
import type { PaymentMethod } from "../../types";

const PAYMENT_METHODS: PaymentMethod[] = ["Cash", "Card", "UPI"];

export function QuickAddWidget() {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [topCategories, setTopCategories] = useState<string[]>(["Food", "Travel", "Shopping"]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { isListening, transcript, startListening, isVoiceSupported, setTranscript } = useVoiceInput();

  const handleVoice = () => {
    if (!isVoiceSupported) {
      toast("Voice input requires Chrome or Edge browser", "warning");
      return;
    }
    void startListening();
  };

  useEffect(() => {
    if (transcript && !isListening) {
      const { amount: parsedAmount, category: parsedCategory } = parseVoiceInput(transcript);
      if (parsedAmount) {
        setAmount(parsedAmount.toString());
      }
      if (parsedCategory) {
        setSelectedCategory(parsedCategory);
      }
      if (!parsedAmount && !parsedCategory) {
        toast("Couldn't detect amount, please enter manually");
      }
    }
  }, [transcript, isListening, toast]);

  useEffect(() => {
    if (isOpen) {
      transactionService.getTopExpenseCategories().then((categories) => {
        const validCategories = categories.filter((category) =>
          EXPENSE_CATEGORIES.includes(category as (typeof EXPENSE_CATEGORIES)[number]),
        );
        setTopCategories(validCategories.slice(0, 4));
      });
    }
  }, [isOpen]);

  const handleOpen = () => setIsOpen(true);
  const handleClose = () => {
    setIsOpen(false);
    setSelectedCategory(null);
    setShowAllCategories(false);
    setAmount("");
    setPaymentMethod("Cash");
    setNotes("");
    setShowNotes(false);
    setTranscript("");
  };

  const handleSave = async () => {
    if (!selectedCategory || !amount || isSaving) return;
    setIsSaving(true);
    try {
      await transactionService.addTransaction(
        Number(amount),
        "EXPENSE",
        selectedCategory,
        notes,
        "INR",
        Date.now(),
        paymentMethod,
      );
      toast("Expense saved");
      handleClose();
    } catch {
      toast("Unable to save expense", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const selectedConfig = selectedCategory ? getCategoryConfig(selectedCategory) : null;

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.96 }}
        onClick={handleOpen}
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/30"
      >
        <Plus size={28} weight="bold" />
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl border-t border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
              style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
            >
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {selectedConfig && selectedCategory && (
                    <CategoryIcon category={selectedCategory} size={18} />
                  )}
                  <h3 className="text-xl font-semibold text-zinc-900 dark:text-white">
                    {selectedCategory ? `Add ${selectedCategory}` : "Quick Add Expense"}
                  </h3>
                </div>
                <button
                  onClick={handleClose}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition-colors hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
                >
                  <X size={20} weight="bold" />
                </button>
              </div>

              {transcript && (
                <div className="mb-4 text-center text-sm italic text-zinc-500 dark:text-zinc-400">
                  Heard: "{transcript}"
                </div>
              )}

              {!selectedCategory ? (
                <div className="max-h-[60vh] overflow-y-auto pr-1">
                  <div className="grid grid-cols-3 gap-3">
                    {topCategories.map((cat) => {
                      const config = getCategoryConfig(cat);
                      return (
                        <motion.button
                          key={cat}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => setSelectedCategory(cat)}
                          className="flex flex-col items-center gap-2.5 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 transition-colors hover:bg-zinc-100 dark:border-zinc-700/50 dark:bg-zinc-800/50 dark:hover:bg-zinc-800"
                        >
                          <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${config.bgClass}`}>
                            <config.Icon size={24} weight="duotone" className={config.textClass} />
                          </div>
                          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{cat}</span>
                        </motion.button>
                      );
                    })}
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setShowAllCategories((value) => !value)}
                      className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-zinc-300 bg-white p-4 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/30 dark:hover:bg-zinc-800"
                    >
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 dark:bg-zinc-800">
                        <SquaresFour size={24} weight="duotone" className="text-zinc-500 dark:text-zinc-300" />
                      </div>
                      <span className="text-center text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        {showAllCategories ? "Hide categories" : "More categories"}
                      </span>
                    </motion.button>
                  </div>

                  <AnimatePresence initial={false}>
                    {showAllCategories && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {EXPENSE_CATEGORIES.map((cat) => {
                            const config = getCategoryConfig(cat);
                            return (
                              <motion.button
                                key={`all-${cat}`}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.96 }}
                                onClick={() => setSelectedCategory(cat)}
                                className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-left transition-colors hover:bg-zinc-100 dark:border-zinc-700/50 dark:bg-zinc-800/50 dark:hover:bg-zinc-800"
                              >
                                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${config.bgClass}`}>
                                  <config.Icon size={20} weight="duotone" className={config.textClass} />
                                </div>
                                <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{cat}</span>
                              </motion.button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="mb-8 flex h-12 items-center gap-4 text-4xl font-bold tracking-tight text-zinc-900 dark:text-white">
                    <span>₹ {amount || "0"}</span>
                    <motion.button
                      animate={isListening ? { scale: [1, 1.2, 1] } : {}}
                      transition={{ repeat: isListening ? Infinity : 0, duration: 1 }}
                      onClick={handleVoice}
                      className={`rounded-full p-3 transition-colors ${
                        isListening
                          ? "bg-red-500/20 text-red-500"
                          : isVoiceSupported
                            ? "bg-zinc-100 text-zinc-500 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
                            : "bg-zinc-100/70 text-zinc-400 dark:bg-zinc-800/50 dark:text-zinc-600"
                      }`}
                      title={isVoiceSupported ? "Voice Input" : "Voice input requires Chrome/Edge"}
                    >
                      <Microphone size={24} weight={isListening ? "fill" : "regular"} />
                    </motion.button>
                  </div>

                  {isListening && <div className="mb-2 text-xs font-medium text-red-500">Listening...</div>}

                  <div className="mb-3 flex w-full max-w-[280px] flex-wrap justify-center gap-2">
                    {PAYMENT_METHODS.map((method) => {
                      const isActive = paymentMethod === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                            isActive
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500"
                              : "border-zinc-200 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                          }`}
                        >
                          {method}
                        </button>
                      );
                    })}
                  </div>

                  <div className="w-full max-w-[280px]">
                    <NumericKeypad
                      onDigit={(val) => {
                        if (amount.length < 8) setAmount((prev) => prev + val);
                      }}
                      onDelete={() => setAmount((prev) => prev.slice(0, -1))}
                    />
                  </div>

                  <div className="mt-3 w-full max-w-[280px]">
                    {!showNotes ? (
                      <button
                        type="button"
                        onClick={() => setShowNotes(true)}
                        className="text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-700 dark:hover:text-zinc-300"
                      >
                        + Add note
                      </button>
                    ) : (
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Optional note"
                        className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
                      />
                    )}
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleSave}
                    disabled={!amount || isSaving}
                    className="mt-6 w-full rounded-2xl bg-emerald-500 py-4 font-semibold text-white transition-colors hover:bg-emerald-600 disabled:bg-zinc-200 disabled:text-zinc-500 dark:disabled:bg-zinc-800"
                  >
                    {isSaving ? <Spinner size={20} weight="bold" className="mx-auto animate-spin" /> : "Save Expense"}
                  </motion.button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
