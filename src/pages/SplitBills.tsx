import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, UsersThree, Trash, Check, CheckCircle, Circle } from "@phosphor-icons/react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import { v4 as uuidv4 } from "uuid";
import confetti from "canvas-confetti";
import { CATEGORY_CONFIG, CategoryIcon } from "../lib/categoryConfig";
import { BlurAmount } from "../components/ui/BlurAmount";
import type { SplitBill, SplitParticipant } from "../types";

function calculateEqualSplit(total: number, count: number): number {
  return Math.round((total / count) * 100) / 100;
}

function validateCustomSplit(participants: { share: number }[], total: number): boolean {
  const sum = participants.reduce((acc, p) => acc + (p.share || 0), 0);
  return Math.abs(sum - total) < 0.01;
}

const COLORS = [
  "bg-blue-500", "bg-emerald-500", "bg-purple-500", "bg-orange-500",
  "bg-pink-500", "bg-indigo-500", "bg-rose-500", "bg-cyan-500"
];
function getInitials(name: string) {
  return name.substring(0, 2).toUpperCase();
}
function getColorForName(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return COLORS[Math.abs(hash) % COLORS.length];
}

export function SplitBills() {
  const splitBills = useLiveQuery(() => db.splitBills.filter(b => !b.is_deleted).reverse().sortBy("date")) || [];
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [splitType, setSplitType] = useState<"EQUAL" | "CUSTOM">("EQUAL");
  const [category, setCategory] = useState("Food");
  
  // Equal Split State
  const [participantCount, setParticipantCount] = useState("2");
  
  // Custom Split State
  const [participants, setParticipants] = useState<SplitParticipant[]>([
    { name: "Me", share: 0, paid: true, is_me: true },
    { name: "Friend", share: 0, paid: false }
  ]);

  const numAmount = parseFloat(totalAmount) || 0;
  
  const customSum = useMemo(() => {
    return participants.reduce((acc, p) => acc + (p.share || 0), 0);
  }, [participants]);

  const handleSave = async () => {
    if (!title || numAmount <= 0) return;
    
    let finalParticipants: SplitParticipant[] = [];
    let myShare = 0;

    if (splitType === "EQUAL") {
      const count = parseInt(participantCount) || 2;
      const share = calculateEqualSplit(numAmount, count);
      finalParticipants = Array.from({ length: count }).map((_, i) => ({
        name: i === 0 ? "Me" : `Person ${i + 1}`,
        share,
        paid: i === 0, // I've paid my own share automatically
        is_me: i === 0
      }));
      myShare = share;
    } else {
      if (!validateCustomSplit(participants, numAmount)) {
        alert("Total shares must equal the total amount.");
        return;
      }
      finalParticipants = participants;
      const me = participants.find(p => p.is_me);
      if (!me) {
        alert("Please mark one participant as 'Me'.");
        return;
      }
      myShare = me.share;
    }

    const newSplit: SplitBill = {
      id: uuidv4(),
      title,
      total_amount: numAmount,
      participant_count: finalParticipants.length,
      split_type: splitType,
      my_share: myShare,
      participants: finalParticipants,
      category,
      date: Date.now(),
      settled: finalParticipants.every(p => p.paid),
      sync_status: "pending",
      updated_at: Date.now()
    };

    // Save Split Bill
    await db.splitBills.add(newSplit);

    // Save Transaction for user's share
    await db.transactions.add({
      id: uuidv4(),
      type: "EXPENSE",
      amount: myShare,
      category,
      currency_code: "INR",
      paymentMethod: "Cash",
      notes: `Split: ${title}`,
      timestamp: Date.now(),
      isRecurring: false,
      sync_status: "pending",
      updated_at: Date.now(),
      is_deleted: false,
    });

    if (newSplit.settled) fireConfetti();

    // Reset and close
    setTitle("");
    setTotalAmount("");
    setParticipantCount("2");
    setSplitType("EQUAL");
    setParticipants([
      { name: "Me", share: 0, paid: true, is_me: true },
      { name: "Friend", share: 0, paid: false }
    ]);
    setShowAddForm(false);
  };

  const togglePaid = async (billId: string, pIdx: number) => {
    const bill = await db.splitBills.get(billId);
    if (!bill) return;

    const newParticipants = [...bill.participants];
    newParticipants[pIdx].paid = !newParticipants[pIdx].paid;
    
    const allPaid = newParticipants.every(p => p.paid);
    const wasSettled = bill.settled;

    await db.splitBills.update(billId, {
      participants: newParticipants,
      settled: allPaid,
      updated_at: Date.now(),
      sync_status: "pending"
    });

    if (allPaid && !wasSettled) fireConfetti();
  };

  const deleteBill = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await db.splitBills.update(id, { is_deleted: true, sync_status: "pending", updated_at: Date.now() });
  };

  const fireConfetti = () => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ["#34d399", "#10b981", "#059669"]
    });
  };

  return (
    <div className="min-h-screen px-4 pb-32 pt-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Split Bills</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Calculate & track shared expenses</p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/20 active:scale-95"
        >
          <Plus size={20} weight="bold" />
        </button>
      </div>

      {splitBills.length === 0 && !showAddForm ? (
        <div className="mt-12 flex flex-col items-center justify-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-900 text-zinc-400">
            <UsersThree size={32} />
          </div>
          <h3 className="mb-1 text-lg font-semibold">No split bills yet</h3>
          <p className="mb-6 text-sm text-zinc-500 dark:text-zinc-400 max-w-[200px]">
            Add a shared expense to track who owes what.
          </p>
          <button
            onClick={() => setShowAddForm(true)}
            className="rounded-xl bg-zinc-900 px-6 py-2.5 text-sm font-semibold text-white dark:bg-white dark:text-zinc-900"
          >
            Create Split
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence>
            {splitBills.map(bill => (
              <motion.div
                key={bill.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={() => setExpandedId(expandedId === bill.id ? null : bill.id)}
                className={`relative overflow-hidden rounded-2xl border bg-white p-4 transition-all dark:bg-zinc-900 ${
                  bill.settled ? "border-emerald-200 dark:border-emerald-900/50" : "border-zinc-200 dark:border-zinc-800"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                      <CategoryIcon category={bill.category} />
                    </div>
                    <div>
                      <h3 className="font-semibold">{bill.title}</h3>
                      <p className="text-xs text-zinc-500">
                        {new Date(bill.date).toLocaleDateString()} • {bill.participant_count} people
                      </p>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-2">
                    <div>
                      <div className="font-bold">
                        ₹<BlurAmount value={bill.total_amount} />
                      </div>
                      <div className="text-xs text-emerald-600 dark:text-emerald-400">
                        You paid: ₹<BlurAmount value={bill.my_share} />
                      </div>
                    </div>
                    <button onClick={(e) => deleteBill(bill.id, e)} className="p-2 text-red-500 rounded-full hover:bg-red-50 dark:hover:bg-red-500/10">
                       <Trash size={18} />
                    </button>
                  </div>
                </div>

                <AnimatePresence>
                  {expandedId === bill.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800 space-y-3"
                    >
                      {bill.participants.map((p, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white ${getColorForName(p.name)}`}>
                              {getInitials(p.name)}
                            </div>
                            <span className="text-sm font-medium">{p.name} {p.is_me && "(You)"}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold">₹<BlurAmount value={p.share} /></span>
                            <button
                              onClick={(e) => { e.stopPropagation(); togglePaid(bill.id, idx); }}
                              className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                                p.paid ? "bg-emerald-500 text-white" : "bg-zinc-100 text-zinc-400 dark:bg-zinc-800"
                              }`}
                            >
                              {p.paid ? <Check size={14} weight="bold" /> : <Circle size={14} weight="bold" />}
                            </button>
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Add Form Modal */}
      <AnimatePresence>
        {showAddForm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowAddForm(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-zinc-950 pb-safe max-h-[85vh] overflow-y-auto"
            >
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-bold">New Split</h2>
                <button
                  onClick={() => setShowAddForm(false)}
                  className="rounded-full bg-zinc-100 p-2 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400"
                >
                  <X size={20} weight="bold" />
                </button>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-500">Bill Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Dinner at XYZ"
                    className="w-full rounded-xl border-none bg-zinc-100 px-4 py-3 text-base font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-zinc-900 dark:text-white"
                  />
                </div>

                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-500">Total Amount</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400">₹</span>
                      <input
                        type="number"
                        value={totalAmount}
                        onChange={e => setTotalAmount(e.target.value)}
                        placeholder="0"
                        className="w-full rounded-xl border-none bg-zinc-100 py-3 pl-8 pr-4 text-base font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-zinc-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <div className="flex-1">
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-500">Category</label>
                    <select
                      value={category}
                      onChange={e => setCategory(e.target.value)}
                      className="w-full rounded-xl border-none bg-zinc-100 px-4 py-3 text-base font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-zinc-900 dark:text-white appearance-none"
                    >
                      {Object.keys(CATEGORY_CONFIG).map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-900">
                  <button
                    onClick={() => setSplitType("EQUAL")}
                    className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                      splitType === "EQUAL" ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white" : "text-zinc-500"
                    }`}
                  >
                    Equal Split
                  </button>
                  <button
                    onClick={() => setSplitType("CUSTOM")}
                    className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                      splitType === "CUSTOM" ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white" : "text-zinc-500"
                    }`}
                  >
                    Custom Split
                  </button>
                </div>

                {splitType === "EQUAL" ? (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-500">Number of People</label>
                    <input
                      type="number"
                      value={participantCount}
                      onChange={e => setParticipantCount(e.target.value)}
                      min="2"
                      className="w-full rounded-xl border-none bg-zinc-100 px-4 py-3 text-base font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-zinc-900 dark:text-white"
                    />
                    {numAmount > 0 && parseInt(participantCount) > 0 && (
                      <p className="mt-2 text-center text-sm font-medium text-emerald-600 dark:text-emerald-400">
                        Each person pays ₹{calculateEqualSplit(numAmount, parseInt(participantCount))}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 border border-zinc-100 dark:border-zinc-800 rounded-xl p-4 bg-zinc-50 dark:bg-zinc-900/50">
                    <div className="flex justify-between items-center mb-2">
                       <label className="text-xs font-semibold text-zinc-500">Participants</label>
                       <span className={`text-xs font-bold ${Math.abs(customSum - numAmount) < 0.01 ? "text-emerald-500" : "text-amber-500"}`}>
                         ₹{customSum} / ₹{numAmount} allocated
                       </span>
                    </div>
                    {participants.map((p, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                           type="text"
                           value={p.name}
                           onChange={e => {
                             const newP = [...participants];
                             newP[idx].name = e.target.value;
                             setParticipants(newP);
                           }}
                           placeholder="Name"
                           className="flex-1 rounded-lg border-none bg-white dark:bg-zinc-800 px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500"
                        />
                        <div className="relative w-24">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">₹</span>
                          <input
                             type="number"
                             value={p.share || ""}
                             onChange={e => {
                               const newP = [...participants];
                               newP[idx].share = parseFloat(e.target.value) || 0;
                               setParticipants(newP);
                             }}
                             className="w-full rounded-lg border-none bg-white dark:bg-zinc-800 py-2 pl-6 pr-2 text-sm focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                        <button
                          onClick={() => {
                            const newP = [...participants];
                            // If unchecking, need to make sure someone else is 'me', but let's just make it a radio button style
                            participants.forEach(x => x.is_me = false);
                            newP[idx].is_me = true;
                            // Also mark 'me' as paid automatically
                            newP[idx].paid = true;
                            setParticipants(newP);
                          }}
                          className={`p-1.5 rounded-full ${p.is_me ? "bg-emerald-500 text-white" : "bg-zinc-200 dark:bg-zinc-700 text-zinc-400"}`}
                          title="This is my share"
                        >
                          <CheckCircle size={16} weight={p.is_me ? "fill" : "regular"} />
                        </button>
                        {idx > 0 && (
                          <button onClick={() => setParticipants(participants.filter((_, i) => i !== idx))} className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full">
                            <X size={16} />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      onClick={() => setParticipants([...participants, { name: "", share: 0, paid: false }])}
                      className="w-full mt-2 py-2 text-sm font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400 rounded-lg"
                    >
                      + Add Person
                    </button>
                  </div>
                )}

                <button
                  onClick={handleSave}
                  className="mt-6 w-full rounded-xl bg-zinc-900 py-4 text-sm font-bold text-white transition-transform active:scale-[0.98] dark:bg-white dark:text-zinc-900"
                >
                  Save Split Bill
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
