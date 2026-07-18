import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle, WarningCircle, XCircle } from "@phosphor-icons/react";

type ToastVariant = "success" | "error" | "warning";

interface ToastItem {
  id: string;
  title: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (title: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_STYLES: Record<ToastVariant, { border: string; icon: React.ElementType; iconColor: string }> = {
  success: { border: "border-emerald-500", icon: CheckCircle, iconColor: "text-emerald-400" },
  error: { border: "border-red-500", icon: XCircle, iconColor: "text-red-400" },
  warning: { border: "border-amber-500", icon: WarningCircle, iconColor: "text-amber-400" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback(
    (title: string, variant: ToastVariant = "success") => {
      const id = crypto.randomUUID();
      setToasts((current) => [...current, { id, title, variant }]);
      window.setTimeout(() => dismiss(id), 3000);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex justify-center px-4">
        <div className="flex w-full max-w-sm flex-col gap-3">
          <AnimatePresence initial={false}>
            {toasts.map((item) => {
              const config = TOAST_STYLES[item.variant];
              const Icon = config.icon;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  onClick={() => dismiss(item.id)}
                  initial={{ opacity: 0, y: 16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className={`pointer-events-auto flex items-center gap-3 rounded-2xl border-l-4 border border-zinc-800 bg-zinc-900/95 px-4 py-3 text-left shadow-2xl backdrop-blur ${config.border}`}
                >
                  <Icon size={20} weight="fill" className={config.iconColor} />
                  <span className="text-sm font-medium text-zinc-100">{item.title}</span>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
}
