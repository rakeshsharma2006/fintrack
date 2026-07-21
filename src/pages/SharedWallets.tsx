import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Wallet,
  Plus,
  SignIn,
  CircleNotch,
  CheckCircle,
  Copy,
  Users,
  ArrowLeft,
  Info,
  UserPlus
} from "@phosphor-icons/react";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { useToast } from "../components/ui/ToastProvider";
import type { SharedWallet, WalletMember, WalletTransaction } from "../types";
import { format } from "date-fns";

const CATEGORIES = ["Food", "Travel", "Shopping", "Entertainment", "Utilities", "Health", "Other"];

export function SharedWallets() {
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Auth state
  const [loginEmail, setLoginEmail] = useState("");
  const [isSendingLink, setIsSendingLink] = useState(false);
  const [linkSent, setLinkSent] = useState(false);

  // Wallets state
  const [wallets, setWallets] = useState<SharedWallet[]>([]);
  const [activeWallet, setActiveWallet] = useState<SharedWallet | null>(null);
  const [isFetchingWallets, setIsFetchingWallets] = useState(false);

  // Create / Join state
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [newWalletName, setNewWalletName] = useState("");
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Wallet detail state
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [members, setMembers] = useState<WalletMember[]>([]);
  
  // Add Expense state
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setCurrentUser(null);
      setIsLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      setCurrentUser(session?.user ?? null);
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    if (currentUser && !activeWallet) {
      fetchWallets();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, activeWallet]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    if (activeWallet) {
      const client = supabase;
      fetchWalletDetails(activeWallet.id);

      const channel = client
        .channel(`wallet-${activeWallet.id}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "wallet_transactions", filter: `wallet_id=eq.${activeWallet.id}` },
          (payload) => {
            const newTx = payload.new as WalletTransaction;
            setTransactions((prev) => [newTx, ...prev]);
            
            // Show toast if the transaction was added by someone else
            if (newTx.user_id !== currentUser?.id) {
              toast(`New shared expense added: ${newTx.amount}`, "success");
            }
          }
        )
        .subscribe();

      return () => {
        client.removeChannel(channel);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWallet]);

  const fetchWallets = async () => {
    if (!isSupabaseConfigured || !supabase || !currentUser) return;
    setIsFetchingWallets(true);
    try {
      const { data: memberData, error: memberError } = await supabase
        .from("wallet_members")
        .select("wallet_id")
        .eq("user_id", currentUser.id);

      if (memberError) throw memberError;

      const walletIds = memberData.map((m) => m.wallet_id);
      
      if (walletIds.length > 0) {
        const { data: walletData, error: walletError } = await supabase
          .from("shared_wallets")
          .select("*")
          .in("id", walletIds)
          .order("created_at", { ascending: false });

        if (walletError) throw walletError;
        setWallets(walletData);
      } else {
        setWallets([]);
      }
    } catch (error: any) {
      console.error(error);
      toast("Error fetching wallets", "error");
    } finally {
      setIsFetchingWallets(false);
    }
  };

  const fetchWalletDetails = async (walletId: string) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const { data: txData, error: txError } = await supabase
        .from("wallet_transactions")
        .select("*")
        .eq("wallet_id", walletId)
        .order("timestamp", { ascending: false });

      if (txError) throw txError;
      setTransactions(txData);

      const { data: memData, error: memError } = await supabase
        .from("wallet_members")
        .select("*")
        .eq("wallet_id", walletId);

      if (memError) throw memError;
      setMembers(memData);
    } catch (error: any) {
      console.error(error);
      toast("Error fetching wallet details", "error");
    }
  };

  const signInWithEmail = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    if (!loginEmail.trim()) return;
    setIsSendingLink(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ email: loginEmail.trim() });
      if (error) throw error;
      setLinkSent(true);
    } catch (error: any) {
      toast(`Login error: ${error.message}`, "error");
    } finally {
      setIsSendingLink(false);
    }
  };

  const handleCreateWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured || !supabase) return;
    if (!newWalletName.trim() || !currentUser) return;
    setIsSubmitting(true);
    
    try {
      const inviteCode = crypto.randomUUID().slice(0, 6).toUpperCase();
      
      const { data: newWallet, error: walletError } = await supabase
        .from("shared_wallets")
        .insert({
          name: newWalletName,
          owner_id: currentUser.id,
          invite_code: inviteCode
        })
        .select()
        .single();

      if (walletError) throw walletError;

      const { error: memberError } = await supabase
        .from("wallet_members")
        .insert({
          wallet_id: newWallet.id,
          user_id: currentUser.id
        });

      if (memberError) throw memberError;

      toast("Wallet created successfully!");
      setShowCreate(false);
      setNewWalletName("");
      fetchWallets();
    } catch (error: any) {
      toast(`Error creating wallet: ${error.message}`, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJoinWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured || !supabase) return;
    if (!inviteCodeInput.trim() || !currentUser) return;
    setIsSubmitting(true);

    try {
      const { data: walletData, error: walletError } = await supabase
        .from("shared_wallets")
        .select("id")
        .eq("invite_code", inviteCodeInput.trim().toUpperCase())
        .single();

      if (walletError || !walletData) {
        toast("Wallet not found. Check the invite code.", "error");
        setIsSubmitting(false);
        return;
      }

      // Check if already a member
      const { data: existingMember } = await supabase
        .from("wallet_members")
        .select("id")
        .eq("wallet_id", walletData.id)
        .eq("user_id", currentUser.id)
        .single();

      if (existingMember) {
        toast("You are already a member of this wallet", "warning");
        setShowJoin(false);
        setInviteCodeInput("");
        setIsSubmitting(false);
        return;
      }

      const { error: memberError } = await supabase
        .from("wallet_members")
        .insert({
          wallet_id: walletData.id,
          user_id: currentUser.id
        });

      if (memberError) throw memberError;

      toast("Joined wallet successfully!");
      setShowJoin(false);
      setInviteCodeInput("");
      fetchWallets();
    } catch (error: any) {
      toast(`Error joining wallet: ${error.message}`, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured || !supabase) return;
    if (!amount || isNaN(Number(amount)) || !activeWallet || !currentUser) return;
    setIsSubmitting(true);

    try {
      const { error } = await supabase
        .from("wallet_transactions")
        .insert({
          wallet_id: activeWallet.id,
          user_id: currentUser.id,
          amount: Number(amount),
          type: "EXPENSE",
          category,
          notes,
          timestamp: Date.now()
        });

      if (error) throw error;

      toast("Shared expense added!");
      setShowAddExpense(false);
      setAmount("");
      setNotes("");
    } catch (error: any) {
      console.error(error);
      toast("Error adding expense", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyInviteCode = () => {
    if (!activeWallet) return;
    navigator.clipboard.writeText(activeWallet.invite_code);
    toast("Invite code copied to clipboard!");
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center pt-20">
        <CircleNotch size={32} className="animate-spin text-emerald-500" />
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="space-y-6 px-4 py-8">
        <div className="flex flex-col items-center justify-center space-y-4 pt-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
            <Wallet size={32} weight="duotone" />
          </div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Shared Wallets</h2>
          <p className="max-w-xs text-sm text-zinc-500">
            Cloud features are not configured for this build. Add Supabase environment variables to enable shared wallets.
          </p>
        </div>

        <div className="mx-auto max-w-sm rounded-2xl border border-dashed border-zinc-300 bg-white p-5 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          This screen depends on Supabase auth and realtime tables. Local finance tracking features continue to work without it.
        </div>
      </div>
    );
  }

  // --- LOGIN VIEW ---
  if (!currentUser) {
    return (
      <div className="space-y-6 px-4 py-8">
        <div className="flex flex-col items-center justify-center text-center space-y-4 pt-10">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500">
            <Wallet size={32} weight="duotone" />
          </div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Shared Wallets</h2>
          <p className="text-sm text-zinc-500 max-w-xs">
            Sign in to use Shared Wallets. This feature requires an internet connection to sync expenses in real-time with your friends.
          </p>
        </div>

        <div className="mx-auto max-w-xs space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mt-8">
          {!linkSent ? (
            <>
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
              />
              <button
                onClick={signInWithEmail}
                disabled={isSendingLink || !loginEmail.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-medium text-white transition-colors hover:bg-emerald-600 disabled:opacity-50"
              >
                {isSendingLink ? <CircleNotch className="h-4 w-4 animate-spin" /> : <SignIn className="h-4 w-4" />}
                Send Magic Link
              </button>
            </>
          ) : (
            <div className="py-4 text-center">
              <CheckCircle className="mx-auto mb-3 h-10 w-10 text-emerald-500" />
              <p className="text-base font-bold text-zinc-900 dark:text-white">Check your email!</p>
              <p className="mt-2 text-sm text-zinc-500">Click the link in the email to log in automatically.</p>
              <button onClick={() => setLinkSent(false)} className="mt-4 text-sm text-emerald-500 font-medium">
                Try another email
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- WALLET DETAIL VIEW ---
  if (activeWallet) {
    // Calculate per member spend
    const spendByMember = members.map(m => {
      const total = transactions
        .filter(t => t.user_id === m.user_id)
        .reduce((sum, t) => sum + Number(t.amount), 0);
      return { ...m, total };
    }).sort((a, b) => b.total - a.total);

    const maxSpend = Math.max(...spendByMember.map(m => m.total), 1);

    return (
      <div className="flex h-full flex-col bg-zinc-50 dark:bg-zinc-950 pb-20">
        <div className="sticky top-0 z-10 border-b border-zinc-200 bg-white/80 px-4 py-4 backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-900/80">
          <div className="flex items-center justify-between mb-4">
            <button onClick={() => setActiveWallet(null)} className="flex items-center justify-center rounded-full p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
              <ArrowLeft size={20} weight="bold" />
            </button>
            <h1 className="text-lg font-bold text-zinc-900 dark:text-white truncate px-2">{activeWallet.name}</h1>
            <div className="w-9" />
          </div>

          <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 p-3 flex gap-3">
            <Info size={20} className="text-blue-500 shrink-0 mt-0.5" weight="fill" />
            <p className="text-[11px] leading-relaxed text-blue-700 dark:text-blue-400">
              Shared Wallets require internet. Transactions logged here do <span className="font-bold">not</span> affect your personal Health Score or offline Budget analytics.
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-8">
          
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                <Users size={16} /> Members ({members.length})
              </h3>
              <button onClick={copyInviteCode} className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Copy size={14} /> Code: {activeWallet.invite_code}
              </button>
            </div>
            
            <div className="space-y-4">
              {spendByMember.map((m) => (
                <div key={m.id} className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      {m.user_id === currentUser.id ? "You" : `User ${m.user_id.substring(0,4)}`}
                      {m.user_id === activeWallet.owner_id && " 👑"}
                    </span>
                    <span className="font-bold text-zinc-900 dark:text-white">₹{m.total.toFixed(0)}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(m.total / maxSpend) * 100}%` }}
                      className={`h-full rounded-full ${m.user_id === currentUser.id ? "bg-emerald-500" : "bg-blue-500"}`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white pl-1">Shared Expenses</h3>
            
            {transactions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 py-10 text-center dark:border-zinc-800">
                <p className="text-sm text-zinc-500">No expenses logged yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {transactions.map(tx => (
                  <div key={tx.id} className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 flex justify-between items-center">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-900 dark:text-white">{tx.category}</span>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                          {tx.user_id === currentUser.id ? "You" : tx.user_id.substring(0,4)}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-500 mt-1">
                        {format(new Date(tx.timestamp), "MMM d, h:mm a")} {tx.notes && `• ${tx.notes}`}
                      </div>
                    </div>
                    <div className="font-bold text-red-500">
                      ₹{tx.amount.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="fixed bottom-24 right-4 z-40">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowAddExpense(true)}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/25"
          >
            <Plus size={24} weight="bold" />
          </motion.button>
        </div>

        <AnimatePresence>
          {showAddExpense && (
            <motion.div
              initial={{ opacity: 0, y: "100%" }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: "100%" }}
              className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-zinc-950"
            >
              <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
                <button onClick={() => setShowAddExpense(false)} className="rounded-full bg-zinc-100 p-2 text-zinc-500 dark:bg-zinc-900">
                  <ArrowLeft size={20} weight="bold" />
                </button>
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Add Shared Expense</h2>
                <div className="w-10" />
              </div>
              <form onSubmit={handleAddExpense} className="p-4 space-y-6">
                <div className="flex flex-col items-center py-6">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-medium text-zinc-500 dark:text-zinc-400">INR</span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-[180px] bg-transparent text-center text-5xl font-bold text-zinc-900 outline-none dark:text-white"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="pl-1 text-xs font-medium uppercase tracking-wider text-zinc-500">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full appearance-none rounded-xl border border-zinc-200 bg-white px-4 py-3 text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  >
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="pl-1 text-xs font-medium uppercase tracking-wider text-zinc-500">Notes (Optional)</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="What was this for?"
                    className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                </div>
                
                <button
                  type="submit"
                  disabled={isSubmitting || !amount}
                  className="w-full rounded-xl bg-emerald-500 py-4 font-semibold text-white mt-4 flex items-center justify-center"
                >
                  {isSubmitting ? <CircleNotch className="h-5 w-5 animate-spin" /> : "Save Shared Expense"}
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // --- LIST VIEW ---
  return (
    <div className="flex h-full flex-col px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white flex items-center gap-2">
            Shared Wallets
            <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-500">Online</span>
          </h1>
          <p className="mt-1 text-sm text-zinc-500">Log expenses with friends in real-time</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-8">
        <button
          onClick={() => setShowCreate(true)}
          className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 transition-colors hover:bg-emerald-500/10"
        >
          <Plus size={24} className="text-emerald-500" />
          <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">Create Wallet</span>
        </button>
        <button
          onClick={() => setShowJoin(true)}
          className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white p-4 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
        >
          <UserPlus size={24} className="text-zinc-600 dark:text-zinc-400" />
          <span className="text-sm font-semibold text-zinc-900 dark:text-white">Join Wallet</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pb-20 space-y-3">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-white pl-1 mb-2">Your Wallets</h3>
        
        {isFetchingWallets ? (
          <div className="flex py-10 justify-center"><CircleNotch className="h-6 w-6 animate-spin text-zinc-400" /></div>
        ) : wallets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 py-10 text-center dark:border-zinc-800">
            <p className="text-sm text-zinc-500">No shared wallets yet</p>
          </div>
        ) : (
          wallets.map(wallet => (
            <button
              key={wallet.id}
              onClick={() => setActiveWallet(wallet)}
              className="flex w-full items-center justify-between rounded-2xl border border-zinc-200 bg-white p-4 text-left transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
            >
              <div>
                <h4 className="font-semibold text-zinc-900 dark:text-white">{wallet.name}</h4>
                <p className="text-xs text-zinc-500 mt-1">
                  {wallet.owner_id === currentUser.id ? "👑 You're the owner" : "Member"}
                </p>
              </div>
              <div className="text-xs font-semibold text-zinc-400 px-3 py-1 bg-zinc-100 rounded-lg dark:bg-zinc-800">
                View
              </div>
            </button>
          ))
        )}
      </div>

      {/* CREATE WALLET MODAL */}
      <AnimatePresence>
        {showCreate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-white p-6 shadow-2xl dark:bg-zinc-900">
              <h3 className="mb-2 text-lg font-bold text-zinc-900 dark:text-white">Create Shared Wallet</h3>
              <p className="mb-6 text-sm text-zinc-500">Give your wallet a name to generate an invite code for your friends.</p>
              
              <form onSubmit={handleCreateWallet}>
                <input
                  type="text"
                  value={newWalletName}
                  onChange={(e) => setNewWalletName(e.target.value)}
                  placeholder="e.g., Goa Trip"
                  className="mb-6 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
                  required
                />
                <div className="flex gap-3">
                  <button type="button" onClick={() => setShowCreate(false)} className="flex-1 rounded-xl bg-zinc-100 py-3 text-sm font-medium text-zinc-900 dark:bg-zinc-800 dark:text-white">
                    Cancel
                  </button>
                  <button type="submit" disabled={isSubmitting || !newWalletName} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-medium text-white disabled:opacity-50">
                    {isSubmitting ? <CircleNotch className="h-4 w-4 animate-spin" /> : "Create"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* JOIN WALLET MODAL */}
      <AnimatePresence>
        {showJoin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-white p-6 shadow-2xl dark:bg-zinc-900">
              <h3 className="mb-2 text-lg font-bold text-zinc-900 dark:text-white">Join Shared Wallet</h3>
              <p className="mb-6 text-sm text-zinc-500">Enter the 6-character invite code shared by the wallet owner.</p>
              
              <form onSubmit={handleJoinWallet}>
                <input
                  type="text"
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g., AB12CD"
                  maxLength={6}
                  className="mb-6 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-center tracking-[0.5em] font-mono font-bold text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white uppercase"
                  required
                />
                <div className="flex gap-3">
                  <button type="button" onClick={() => setShowJoin(false)} className="flex-1 rounded-xl bg-zinc-100 py-3 text-sm font-medium text-zinc-900 dark:bg-zinc-800 dark:text-white">
                    Cancel
                  </button>
                  <button type="submit" disabled={isSubmitting || inviteCodeInput.length < 6} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-medium text-white disabled:opacity-50">
                    {isSubmitting ? <CircleNotch className="h-4 w-4 animate-spin" /> : "Join Wallet"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
