import { motion } from "framer-motion";
import { X } from "@phosphor-icons/react";
import { TIP_CATEGORY_STYLES, TIP_ICON_MAP, type Tip } from "../../services/tipsService";

interface TipCardProps {
  tip: Tip;
  onDismiss?: (id: string) => void;
}

export function TipCard({ tip, onDismiss }: TipCardProps) {
  const styles = TIP_CATEGORY_STYLES[tip.category];
  const Icon = TIP_ICON_MAP[tip.icon as keyof typeof TIP_ICON_MAP] ?? TIP_ICON_MAP.TrendUp;

  return (
    <motion.div
      drag="x"
      dragConstraints={{ left: -24, right: 24 }}
      whileTap={{ scale: 0.98 }}
      className={`relative min-w-[260px] rounded-2xl border border-zinc-200 bg-white p-4 pl-5 dark:border-zinc-800 dark:bg-zinc-900 ${styles.border} border-l-4`}
    >
      <div className="flex items-start gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${styles.iconBg}`}>
          <Icon size={18} weight="duotone" className={styles.iconText} />
        </div>
        <div className="min-w-0 flex-1 pr-5">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
            {tip.category}
          </p>
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">{tip.message}</p>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={() => onDismiss(tip.id)}
            className="absolute right-3 top-3 text-zinc-400 transition-colors hover:text-zinc-700 dark:hover:text-zinc-200"
            aria-label="Dismiss tip"
          >
            <X size={14} weight="bold" />
          </button>
        )}
      </div>
    </motion.div>
  );
}
