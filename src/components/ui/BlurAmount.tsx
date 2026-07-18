import { motion, AnimatePresence } from "framer-motion";
import { usePrivacyStore } from "../../store/privacyStore";

interface BlurAmountProps {
  value: number;
  currency?: string;
  className?: string;
}

export function BlurAmount({ value, currency = "₹", className = "" }: BlurAmountProps) {
  const isPrivacyMode = usePrivacyStore((state) => state.isPrivacyMode);

  // Format number
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency === "₹" ? "INR" : currency, // Simple mapping, refine if needed
    minimumFractionDigits: 2,
  }).format(value);

  // Re-map the currency symbol back if it's INR (Intl might output something else depending on locale)
  const displayValue = currency === "₹" ? formatted.replace("INR", "₹").replace("₹ ", "₹") : formatted;

  return (
    <span className={`relative inline-block ${className}`}>
      <AnimatePresence initial={false} mode="wait">
        {!isPrivacyMode ? (
          <motion.span
            key="visible"
            initial={{ opacity: 0, filter: "blur(8px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, filter: "blur(8px)" }}
            transition={{ duration: 0.2 }}
            className="inline-block"
          >
            {displayValue}
          </motion.span>
        ) : (
          <motion.span
            key="hidden"
            initial={{ opacity: 0, filter: "blur(8px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, filter: "blur(8px)" }}
            transition={{ duration: 0.2 }}
            className="inline-block"
          >
            ••••••
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
