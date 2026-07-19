import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Spinner, X, Microphone } from "@phosphor-icons/react";
import { transactionService } from "../../services/transactionService";
import { NumericKeypad } from "../pin/NumericKeypad";
import { CategoryIcon, getCategoryConfig } from "../../lib/categoryConfig";
import { useToast } from "../ui/ToastProvider";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { parseVoiceInput } from "../../services/voiceParseService";

export function QuickAddWidget() {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [topCategories, setTopCategories] = useState<string[]>(["Food", "Travel", "Shopping"]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { isListening, transcript, startListening, isVoiceSupported, setTranscript } = useVoiceInput();

  const handleVoice = () => {
    if (!isVoiceSupported) {
      toast("Voice input requires Chrome or Edge browser");
      return;
    }
    startListening();
  };

  // Voice Input Effect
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
      transactionService.getTopExpenseCategories().then(setTopCategories);
    }
  }, [isOpen]);

  const handleOpen = () => setIsOpen(true);
  const handleClose = () => {
    setIsOpen(false);
    setSelectedCategory(null);
    setAmount("");
    setTranscript("");
  };

  const handleSave = async () => {
    if (!selectedCategory || !amount || isSaving) return;
    setIsSaving(true);
    try {
      await transactionService.addTransaction(Number(amount), "EXPENSE", selectedCategory);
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
      {/* FAB */}
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.96 }}
        onClick={handleOpen}
        className="fixed bottom-20 right-4 w-14 h-14 bg-emerald-500 text-white rounded-2xl shadow-lg shadow-emerald-500/30 flex items-center justify-center z-40"
      >
        <Plus size={28} weight="bold" />
      </motion.button>

      {/* Bottom Sheet */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end justify-center"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-zinc-900 rounded-t-3xl border-t border-zinc-800 p-6 shadow-2xl"
              style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
            >
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  {selectedConfig && selectedCategory && (
                    <CategoryIcon category={selectedCategory} size={18} />
                  )}
                  <h3 className="text-xl font-semibold text-white">
                    {selectedCategory ? `Add ${selectedCategory}` : "Quick Add Expense"}
                  </h3>
                </div>
                <button
                  onClick={handleClose}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
                >
                  <X size={20} weight="bold" />
                </button>
              </div>

              {transcript && (
                <div className="mb-4 text-center text-sm text-zinc-400 italic">
                  Heard: "{transcript}"
                </div>
              )}

              {!selectedCategory ? (
                <div className="grid grid-cols-3 gap-3">
                  {topCategories.map((cat) => {
                    const config = getCategoryConfig(cat);
                    return (
                      <motion.button
                        key={cat}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setSelectedCategory(cat)}
                        className="flex flex-col items-center gap-2.5 p-4 bg-zinc-800/50 rounded-2xl border border-zinc-700/50 hover:bg-zinc-800 transition-colors"
                      >
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center ${config.bgClass}`}
                        >
                          <config.Icon size={24} weight="duotone" className={config.textClass} />
                        </div>
                        <span className="text-xs font-medium text-zinc-300">{cat}</span>
                      </motion.button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="text-4xl font-bold text-white mb-8 tracking-tight h-12 flex items-center gap-4">
                    <span>₹ {amount || "0"}</span>
                    <motion.button
                      animate={isListening ? { scale: [1, 1.2, 1] } : {}}
                      transition={{ repeat: isListening ? Infinity : 0, duration: 1 }}
                      onClick={handleVoice}
                      className={`p-3 rounded-full ${
                        isListening
                          ? "bg-red-500/20 text-red-500"
                          : isVoiceSupported
                          ? "bg-zinc-800 text-zinc-400 hover:text-white"
                          : "bg-zinc-800/50 text-zinc-600"
                      } transition-colors`}
                      title={isVoiceSupported ? "Voice Input" : "Voice input requires Chrome/Edge"}
                    >
                      <Microphone size={24} weight={isListening ? "fill" : "regular"} />
                    </motion.button>
                  </div>
                  {isListening && <div className="text-xs text-red-500 mb-2 font-medium">Listening...</div>}
                  <div className="w-full max-w-[280px]">
                    <NumericKeypad
                      onDigit={(val) => {
                        if (amount.length < 8) setAmount((prev) => prev + val);
                      }}
                      onDelete={() => setAmount((prev) => prev.slice(0, -1))}
                    />
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleSave}
                    disabled={!amount || isSaving}
                    className="w-full mt-6 py-4 bg-emerald-500 hover:bg-emerald-600 disabled:bg-zinc-800 disabled:text-zinc-500 text-white font-semibold rounded-2xl transition-colors"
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
