import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useLiveQuery } from "dexie-react-hooks";
import { LightbulbFilament, Minus, TrendDown, TrendUp } from "@phosphor-icons/react";
import { db } from "../../lib/db";
import { calculateHealthScore, type HealthScoreFactors } from "../../services/healthScore";

function getScoreColor(score: number) {
  if (score >= 71) return { stroke: "#34d399", text: "text-emerald-400", label: "Excellent", icon: TrendUp };
  if (score >= 41) return { stroke: "#fbbf24", text: "text-amber-400", label: "Fair", icon: Minus };
  return { stroke: "#f87171", text: "text-red-400", label: "Needs Work", icon: TrendDown };
}

function useCountUp(target: number, duration = 1.2) {
  const [value, setValue] = useState(0);
  const frame = useRef<number | null>(null);
  const startTime = useRef<number | null>(null);
  const startValue = useRef(0);

  useEffect(() => {
    if (frame.current) cancelAnimationFrame(frame.current);
    startTime.current = null;
    startValue.current = value;

    const animate = (now: number) => {
      if (startTime.current === null) startTime.current = now;
      const elapsed = (now - startTime.current) / 1000;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(startValue.current + (target - startValue.current) * eased));
      if (progress < 1) frame.current = requestAnimationFrame(animate);
    };

    frame.current = requestAnimationFrame(animate);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, [target, duration, value]);

  return value;
}

function SemiGauge({ score }: { score: number }) {
  const radius = 80;
  const circumference = Math.PI * radius;
  const boundedScore = Math.max(0, Math.min(score, 100));
  const offset = circumference - (boundedScore / 100) * circumference;
  const { stroke } = getScoreColor(score);
  const arcPath = "M 20 100 A 80 80 0 0 1 180 100";

  return (
    <svg width="200" height="120" viewBox="0 0 200 120" className="overflow-visible">
      <path
        d={arcPath}
        fill="none"
        className="stroke-zinc-200 dark:stroke-zinc-800"
        strokeWidth={14}
        strokeLinecap="round"
      />
      <motion.path
        d={arcPath}
        fill="none"
        stroke={stroke}
        strokeWidth={14}
        strokeLinecap="round"
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 1.2, ease: "easeOut" }}
      />
    </svg>
  );
}

const FACTOR_LABELS: Record<string, string> = {
  budgetAdherence: "Budget",
  savingsGoalProgress: "Goals",
  spendingConsistency: "Consistency",
  spendingToIncomeRatio: "Income Ratio",
};

function FactorBar({ label, score }: { label: string; score: number }) {
  const { stroke } = getScoreColor(score);
  return (
    <div className="flex items-center gap-3">
      <span className="w-24 shrink-0 text-xs text-zinc-500 dark:text-zinc-400">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: stroke }}
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        />
      </div>
      <span className="w-8 text-right text-xs font-semibold text-zinc-700 dark:text-zinc-300">{Math.round(score)}</span>
    </div>
  );
}

export function HealthScoreGauge({ compact = false }: { compact?: boolean }) {
  const [data, setData] = useState<HealthScoreFactors | null>(null);

  useLiveQuery(async () => {
    const result = await calculateHealthScore();
    setData(result);
  }, [db.transactions, db.budgets, db.wishlist]);

  const displayScore = useCountUp(data?.totalScore ?? 0);
  const { text: scoreTextColor, label: scoreLabel, icon: ScoreIcon } = getScoreColor(displayScore);

  if (!data) {
    return (
      <div className="flex h-24 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-emerald-400 dark:border-zinc-700" />
      </div>
    );
  }

  if (compact) {
    return (
      <div className="mb-6 rounded-2xl border border-zinc-200/80 bg-white/90 p-4 shadow-sm dark:border-zinc-800/50 dark:bg-zinc-900/60">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Financial Health</p>
        <div className="flex flex-col items-center">
          <SemiGauge score={data.totalScore} />
          <div className="-mt-3 flex flex-col items-center">
            <div className="flex items-baseline gap-1">
              <span className={`text-3xl font-bold ${scoreTextColor}`}>{displayScore}</span>
              <span className="text-sm text-zinc-500 dark:text-zinc-400">/100</span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <ScoreIcon size={16} weight="bold" className={scoreTextColor} />
              <span className={`text-xs font-semibold ${scoreTextColor}`}>{scoreLabel}</span>
            </div>
          </div>
        </div>
        <div className="mt-4 flex gap-2 rounded-xl bg-zinc-100 px-3 py-2 dark:bg-zinc-800/50">
          <LightbulbFilament size={16} weight="duotone" className="mt-0.5 shrink-0 text-amber-400" />
          <p className="text-xs text-zinc-600 dark:text-zinc-400">{data.suggestion}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-6 rounded-2xl border border-zinc-200/80 bg-white/90 p-5 shadow-sm dark:border-zinc-800/50 dark:bg-zinc-900/50">
      <p className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">Financial Health Score</p>

      <div className="flex flex-col items-center -mb-2">
        <SemiGauge score={data.totalScore} />
        <div className="-mt-4 flex flex-col items-center">
          <div className="flex items-baseline gap-1">
            <span className={`text-5xl font-bold ${scoreTextColor}`}>{displayScore}</span>
            <span className="text-base text-zinc-500 dark:text-zinc-400">/100</span>
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <ScoreIcon size={16} weight="bold" className={scoreTextColor} />
            <span className={`text-sm font-semibold ${scoreTextColor}`}>{scoreLabel}</span>
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-2.5">
        {Object.entries({
          budgetAdherence: data.budgetAdherence,
          savingsGoalProgress: data.savingsGoalProgress,
          spendingConsistency: data.spendingConsistency,
          spendingToIncomeRatio: data.spendingToIncomeRatio,
        }).map(([key, val]) => (
          <FactorBar key={key} label={FACTOR_LABELS[key] ?? key} score={val} />
        ))}
      </div>

      <div className="mt-4 flex gap-2 rounded-xl bg-zinc-100 px-3 py-2.5 dark:bg-zinc-800/50">
        <LightbulbFilament size={16} weight="duotone" className="mt-0.5 shrink-0 text-amber-400" />
        <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{data.suggestion}</p>
      </div>
    </div>
  );
}
