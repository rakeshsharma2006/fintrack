import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { LightbulbFilament } from "@phosphor-icons/react";
import { buildFinancialSnapshot, getAllMatchingTips, getRelevantTips, type Tip } from "../../services/tipsService";
import { useTipsStore } from "../../store/tipsStore";
import { TipCard } from "./TipCard";
import { Skeleton } from "../ui/Skeleton";

interface TipsPanelProps {
  mode?: "carousel" | "full";
  count?: number;
}

function groupByCategory(tips: Tip[]) {
  return tips.reduce<Record<string, Tip[]>>((acc, tip) => {
    if (!acc[tip.category]) acc[tip.category] = [];
    acc[tip.category].push(tip);
    return acc;
  }, {});
}

export function TipsPanel({ mode = "carousel", count = 3 }: TipsPanelProps) {
  const snapshot = useLiveQuery(() => buildFinancialSnapshot(), []);
  const dismissedTipIds = useTipsStore((state) => state.dismissedTipIds);
  const dismissTip = useTipsStore((state) => state.dismissTip);

  const tips = useMemo(() => {
    if (!snapshot) return [];
    const selected = mode === "full" ? getAllMatchingTips(snapshot) : getRelevantTips(snapshot, count);
    return selected.filter((tip) => !dismissedTipIds.has(tip.id));
  }, [snapshot, mode, count, dismissedTipIds]);

  if (!snapshot) {
    return (
      <div className="space-y-3">
        {Array.from({ length: mode === "full" ? 4 : 3 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (tips.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 text-center dark:border-zinc-800 dark:bg-zinc-900">
        <LightbulbFilament size={28} weight="duotone" className="mx-auto mb-3 text-emerald-400" />
        <p className="text-sm font-medium text-zinc-900 dark:text-white">No active tips right now</p>
        <p className="mt-1 text-xs text-zinc-500">You’ve dismissed the current suggestions for this session.</p>
      </div>
    );
  }

  if (mode === "full") {
    const grouped = groupByCategory(tips);
    return (
      <div className="space-y-5">
        {Object.entries(grouped).map(([category, entries]) => (
          <section key={category}>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">{category}</h3>
            <div className="space-y-3">
              {entries.map((tip) => (
                <TipCard key={tip.id} tip={tip} onDismiss={dismissTip} />
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {tips.map((tip) => (
        <TipCard key={tip.id} tip={tip} onDismiss={dismissTip} />
      ))}
    </div>
  );
}
