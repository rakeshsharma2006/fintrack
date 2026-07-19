import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus, ArrowsClockwise, Trash, CheckCircle, Check, Spinner } from "@phosphor-icons/react";
import { db } from "../lib/db";
import { BlurAmount } from "../components/ui/BlurAmount";
import { Skeleton } from "../components/ui/Skeleton";
import { useToast } from "../components/ui/ToastProvider";
import { addRecurring, deleteRecurring, markAsPaid, getRecurringStatus } from "../services/recurringService";
import { usePrivacyStore } from "../store/privacyStore";
import { CATEGORY_CONFIG, CategoryIcon } from "../lib/categoryConfig";

const CATEGORY_KEYS = Object.keys(CATEGORY_CONFIG) as Array<keyof typeof CATEGORY_CONFIG>;

export function RecurringPage() {
  const { toast } = useToast();
  const recurringItems = useLiveQuery(() => db.recurring.filter(r => !r.is_deleted).toArray(), []);
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<keyof typeof CATEGORY_CONFIG>("Bills");
  const [dueDay, setDueDay] = useState("1");
  const [isSaving, setIsSaving] = useState(false);
  
  const { isPrivacyMode } = usePrivacyStore();

  const handleSave = async () => {
    if (!name || !amount || isNaN(Number(amount)) || isSaving) return;
    setIsSaving(true);
    try {
      await addRecurring({
        name: name.trim(),
        amount: Number(amount),
        category,
        due_day: parseInt(dueDay, 10),
        last_paid: null,
      });
      setName("");
      setAmount("");
      setCategory("Bills");
      setDueDay("1");
      setIsAdding(false);
      toast("Recurring expense saved");
    } catch {
      toast("Unable to save recurring expense", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkPaid = async (id: string) => {
    try {
      await markAsPaid(id);
      toast("Recurring expense marked paid");
    } catch {
      toast("Unable to mark as paid", "error");
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 pb-safe-offset-24">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Recurring</h2>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setIsAdding(!isAdding)}
          className="text-emerald-400 text-sm font-medium flex items-center gap-1 bg-emerald-400/10 px-3 py-1.5 rounded-full"
        >
          {isAdding ? "Cancel" : <><Plus size={16} weight="bold" /> Add</>}
        </motion.button>
      </div>

      {isAdding && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h3 className="mb-4 font-semibold text-zinc-900 dark:text-white">Add Recurring Expense</h3>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-zinc-500 uppercase">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Netflix"
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              />
            </div>

            <div className="flex gap-3">
              <div className="flex-1">
                <label className="text-xs font-medium text-zinc-500 uppercase">Amount</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                />
              </div>
              <div className="flex-1">
                <label className="text-xs font-medium text-zinc-500 uppercase">Due Day (1-31)</label>
                <select
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-500 uppercase block mb-2">Category</label>
              <div className="grid grid-cols-4 gap-2">
                {CATEGORY_KEYS.map((catKey) => {
                  const isSelected = category === catKey;
                  const color = CATEGORY_CONFIG[catKey].color;
                  return (
                    <button
                      key={catKey}
                      onClick={() => setCategory(catKey)}
                      className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all ${
                        isSelected 
                          ? `bg-${color}-500/20 border-${color}-500/50` 
                          : 'bg-zinc-950 border-zinc-800/50 hover:bg-zinc-900'
                      }`}
                    >
                      <CategoryIcon category={catKey} size={20} className={isSelected ? `text-${color}-400` : 'text-zinc-500'} />
                      <span className={`text-[10px] mt-1.5 font-medium truncate w-full text-center ${isSelected ? 'text-white' : 'text-zinc-500'}`}>
                        {catKey}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleSave}
              disabled={isSaving}
              className="w-full bg-emerald-500 text-white font-semibold py-3 rounded-xl mt-4 hover:bg-emerald-600 transition-colors"
            >
              {isSaving ? <Spinner size={18} weight="bold" className="mx-auto animate-spin" /> : "Save Recurring"}
            </motion.button>
          </div>
        </motion.div>
      )}

      <div className="flex flex-col gap-3 pb-24">
        {recurringItems === undefined ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/50 dark:bg-zinc-900">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="mt-2 h-3 w-20" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="mt-4 h-8 w-28 rounded-lg" />
            </div>
          ))
        ) : recurringItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-zinc-500">
            <ArrowsClockwise size={48} weight="duotone" className="mb-4 opacity-50" />
            <p className="text-sm">No recurring expenses.</p>
            <p className="text-xs mt-1">Add subscriptions, rent, or bills.</p>
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {recurringItems?.map((item) => {
              const status = getRecurringStatus(item.due_day, item.last_paid);

              let badgeColor = "bg-zinc-800 text-zinc-400";
              let badgeText = "UPCOMING";
              let BadgeAnim = {};

              if (status === "PAID") {
                badgeColor = "bg-emerald-500/20 text-emerald-400";
                badgeText = "PAID";
              } else if (status === "DUE_SOON") {
                badgeColor = "bg-amber-500/20 text-amber-400";
                badgeText = "DUE SOON";
              } else if (status === "OVERDUE") {
                badgeColor = "bg-red-500/20 text-red-400";
                badgeText = "OVERDUE";
                BadgeAnim = {
                  animate: { opacity: [1, 0.5, 1] },
                  transition: { repeat: Infinity, duration: 1.5 },
                };
              }

              return (
                <motion.div
                  layout
                  key={item.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                  className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800/50 dark:bg-zinc-900"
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
                    whileTap={{ scale: 0.98, backgroundColor: "rgba(39,39,42,1)" }}
                    onDragEnd={(_, info) => {
                      if (info.offset.x < -60) {
                        deleteRecurring(item.id);
                      }
                    }}
                    className="relative z-10 cursor-grab rounded-2xl bg-white p-4 active:cursor-grabbing dark:bg-zinc-900"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center">
                          <CategoryIcon category={item.category} size={20} className="text-zinc-300" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-zinc-900 dark:text-white">
                            {item.name.replace(/\p{Emoji}/gu, "").trim() || item.name}
                          </h4>
                          <p className="text-xs text-zinc-500">{item.category}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`font-bold ${isPrivacyMode ? "blur-sm" : ""}`}>
                          <BlurAmount value={item.amount} />
                        </div>
                        <motion.div
                          {...BadgeAnim}
                          className={`mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full inline-block ${badgeColor}`}
                        >
                          {badgeText}
                        </motion.div>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-zinc-200/80 pt-3 dark:border-zinc-800/50">
                      <div className="text-xs text-zinc-400">
                        Due: <span className="text-zinc-200">{item.due_day} of month</span>
                      </div>
                      {status !== "PAID" ? (
                        <button
                          onClick={() => handleMarkPaid(item.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 text-xs font-semibold hover:bg-emerald-500/20 transition-colors z-20 relative"
                        >
                          <Check size={14} weight="bold" /> Mark Paid
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 text-emerald-500 text-xs font-semibold">
                          <CheckCircle size={16} weight="fill" /> Paid
                        </div>
                      )}
                    </div>
                  </motion.div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
