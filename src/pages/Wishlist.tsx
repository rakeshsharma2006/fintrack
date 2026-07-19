import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLiveQuery } from "dexie-react-hooks";
import confetti from "canvas-confetti";
import { Plus, Target, CheckCircle, CaretRight, Spinner, X } from "@phosphor-icons/react";
import { db } from "../lib/db";
import { wishlistService } from "../services/wishlistService";
import { BlurAmount } from "../components/ui/BlurAmount";
import { Skeleton } from "../components/ui/Skeleton";
import { useToast } from "../components/ui/ToastProvider";
import type { WishlistItem } from "../types";
import { CATEGORY_CONFIG, CategoryIcon } from "../lib/categoryConfig";

const CATEGORY_KEYS = Object.keys(CATEGORY_CONFIG) as Array<keyof typeof CATEGORY_CONFIG>;

function GoalCard({ item }: { item: WishlistItem }) {
  const { toast } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [addAmount, setAddAmount] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  
  const [avgSavings, setAvgSavings] = useState(0);

  useEffect(() => {
    // Calculate average monthly savings
    // Simplified for demo: just fetch all transactions in last 90 days
    const now = Date.now();
    const ninetyDaysAgo = now - 90 * 24 * 60 * 60 * 1000;
    
    db.transactions.where("timestamp").between(ninetyDaysAgo, now).toArray().then(txns => {
      let income = 0;
      let expense = 0;
      txns.forEach(t => {
        if (t.type === "INCOME") income += t.amount;
        else expense += t.amount;
      });
      const net = income - expense;
      // Average over 3 months
      setAvgSavings(net / 3);
    });
  }, []);

  const percent = Math.min((item.saved_amount / item.target_price) * 100, 100);
  
  let estimateText = "Calculate estimate...";
  if (item.status === "PURCHASED") {
    estimateText = "Goal Reached!";
  } else if (avgSavings > 0) {
    const remaining = item.target_price - item.saved_amount;
    const months = Math.ceil(remaining / avgSavings);
    estimateText = `~${months} month${months !== 1 ? 's' : ''} left`;
  } else {
    estimateText = "Add savings to estimate";
  }

  const handleAddSavings = async () => {
    if (!addAmount || isNaN(Number(addAmount)) || isSaving) return;
    setIsSaving(true);
    const amount = Number(addAmount);
    
    const wasPurchased = item.status === "PURCHASED";
    const newTotal = item.saved_amount + amount;
    
    try {
      await wishlistService.addSavings(item.id, amount);

      if (newTotal >= item.target_price && !wasPurchased) {
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#34d399', '#fcd34d', '#3b82f6']
        });
        await wishlistService.completePurchase(item.id, item.target_price);
        toast("Goal reached and purchase logged");
      } else {
        toast("Savings added");
      }
      setIsAdding(false);
      setAddAmount("");
    } catch {
      toast("Unable to update goal", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <motion.div whileTap={{ scale: 0.98 }} className="rounded-2xl border border-zinc-200/80 bg-white/85 p-5 shadow-sm backdrop-blur dark:border-zinc-800/50 dark:bg-zinc-900/50">
      <div className="flex justify-between items-start mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center text-xl">
            {item.category ? (
              <CategoryIcon category={item.category} size={20} className="text-zinc-300" />
            ) : (
              item.item_name.match(/\p{Emoji}/u)?.[0] || <Target size={20} className="text-zinc-300" />
            )}
          </div>
          <div>
            <h3 className="font-semibold text-zinc-900 dark:text-white">
              {item.item_name.replace(/\p{Emoji}/gu, '').trim() || item.item_name}
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">{estimateText}</p>
          </div>
        </div>
        {item.status === "PURCHASED" ? (
          <CheckCircle size={24} weight="fill" className="text-emerald-400" />
        ) : (
          <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs font-bold text-zinc-900 dark:bg-zinc-800 dark:text-white">
            {Math.round(percent)}%
          </span>
        )}
      </div>

      <div className="flex items-end justify-between mb-2">
        <div className="text-emerald-400 font-bold">
          <BlurAmount value={item.saved_amount} />
        </div>
        <div className="text-zinc-500 text-sm font-medium">
          <BlurAmount value={item.target_price} />
        </div>
      </div>

      <div className="mb-4 h-3 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <motion.div
          className={`h-full rounded-full ${item.status === 'PURCHASED' ? 'bg-emerald-400' : 'bg-emerald-500'}`}
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </div>

      {item.status === "PENDING" && (
        <AnimatePresence mode="wait">
          {!isAdding ? (
            <motion.button
              key="add-btn"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setIsAdding(true)}
              className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-medium text-white transition-colors flex items-center justify-center gap-2"
            >
              Add Savings <CaretRight size={16} weight="bold" />
            </motion.button>
          ) : (
            <motion.div
              key="add-form"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex gap-2"
            >
              <input
                type="number"
                value={addAmount}
                onChange={(e) => setAddAmount(e.target.value)}
                placeholder="Amount"
                className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
              />
              <button
                onClick={handleAddSavings}
                disabled={isSaving}
                className="px-4 bg-emerald-500 text-white font-medium rounded-xl text-sm"
              >
                {isSaving ? <Spinner size={16} weight="bold" className="animate-spin" /> : "Save"}
              </button>
              <button
                onClick={() => setIsAdding(false)}
                className="px-3 bg-zinc-800 text-zinc-400 rounded-xl flex items-center justify-center"
              >
                <X size={16} weight="bold" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </motion.div>
  );
}

export function Wishlist() {
  const { toast } = useToast();
  const goals = useLiveQuery(() => db.wishlist.filter(g => !g.is_deleted).toArray(), []);
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<keyof typeof CATEGORY_CONFIG>("Shopping");
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!name || !price || isNaN(Number(price)) || isSaving) return;
    setIsSaving(true);
    try {
      await wishlistService.addGoal(name.trim(), Number(price), category);
      setName("");
      setPrice("");
      setCategory("Shopping");
      setIsAdding(false);
      toast("Savings goal created");
    } catch {
      toast("Unable to create goal", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 pb-safe-offset-24">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Wishlist</h2>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setIsAdding(!isAdding)}
          className="text-emerald-400 text-sm font-medium flex items-center gap-1 bg-emerald-400/10 px-3 py-1.5 rounded-full"
        >
          {isAdding ? "Cancel" : <><Plus size={16} weight="bold" /> Goal</>}
        </motion.button>
      </div>

      {isAdding && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h3 className="mb-4 font-semibold text-zinc-900 dark:text-white">Create Savings Goal</h3>
          
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-zinc-500 uppercase">Item Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="MacBook Pro"
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              />
            </div>
            
            <div>
              <label className="text-xs font-medium text-zinc-500 uppercase">Target Price</label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-zinc-900 outline-none focus:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              />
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
              {isSaving ? <Spinner size={18} weight="bold" className="mx-auto animate-spin" /> : "Start Saving"}
            </motion.button>
          </div>
        </motion.div>
      )}

      <div className="flex flex-col gap-4">
        {goals === undefined ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="rounded-2xl border border-zinc-200/80 bg-white/85 p-5 dark:border-zinc-800/50 dark:bg-zinc-900/50">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="flex-1">
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="mt-2 h-3 w-24" />
                </div>
              </div>
              <Skeleton className="mt-4 h-3 w-full rounded-full" />
              <Skeleton className="mt-4 h-10 w-full rounded-xl" />
            </div>
          ))
        ) : goals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-zinc-500">
            <Target size={48} weight="duotone" className="mb-4 opacity-50" />
            <p className="text-sm font-medium">No active goals</p>
            <p className="text-xs mt-1 text-center max-w-[200px]">
              Set a savings target for something you really want.
            </p>
          </div>
        ) : (
          goals.map((g) => <GoalCard key={g.id} item={g} />)
        )}
      </div>
    </div>
  );
}
