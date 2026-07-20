import { useState } from "react";
import { useThemeStore } from "../../store/themeStore";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import {
  ArrowsClockwise,
  ChartBar,
  CalendarDots,
  ClockCounterClockwise,
  DotsThree,
  Gear,
  House,
  Scales,
  Star,
  UsersThree,
  Wallet,
} from "@phosphor-icons/react";
import { useAppStore, type AppTab } from "../../store/appStore";

interface NavItem {
  id: AppTab;
  label: string;
  Icon: React.ElementType;
}

const PRIMARY_NAV: NavItem[] = [
  { id: "dashboard", label: "Home", Icon: House },
  { id: "history", label: "History", Icon: ClockCounterClockwise },
  { id: "analytics", label: "Analytics", Icon: ChartBar },
  { id: "wishlist", label: "Wishlist", Icon: Star },
];

const MORE_NAV: NavItem[] = [
  { id: "split-bills", label: "Split Bills", Icon: UsersThree },
  { id: "shared-wallets", label: "Shared Wallets", Icon: Wallet },
  { id: "budget", label: "Budget", Icon: Scales },
  { id: "calendar", label: "Calendar", Icon: CalendarDots },
  { id: "recurring", label: "Recurring", Icon: ArrowsClockwise },
  { id: "settings", label: "Settings", Icon: Gear },
];

const MORE_TAB_IDS: AppTab[] = ["split-bills", "shared-wallets", "budget", "calendar", "recurring", "settings"];

export function BottomNav() {
  const { activeTab, setActiveTab } = useAppStore();
  const [moreOpen, setMoreOpen] = useState(false);
  const { theme } = useThemeStore();
  const inactiveColor = theme === "dark" ? "#a1a1aa" : "#52525b";
  const navSurfaceClass =
    theme === "light"
      ? "border-zinc-200/50 bg-white/80 backdrop-blur-lg"
      : "border-zinc-800/50 bg-zinc-950/80 backdrop-blur-lg";
  const moreMenuClass =
    theme === "light"
      ? "border-zinc-200 bg-white"
      : "border-zinc-800 bg-zinc-900/95";

  const isMoreActive = MORE_TAB_IDS.includes(activeTab);

  const handlePrimary = (id: AppTab) => {
    setMoreOpen(false);
    setActiveTab(id);
  };

  const handleMore = (id: AppTab) => {
    setMoreOpen(false);
    setActiveTab(id);
  };

  return (
    <>
      <AnimatePresence>
        {moreOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMoreOpen(false)}
            className="fixed inset-0 z-30"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {moreOpen && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className={`fixed bottom-[72px] right-3 z-40 min-w-[160px] overflow-hidden rounded-2xl border shadow-2xl ${moreMenuClass}`}
          >
            {MORE_NAV.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleMore(item.id)}
                  className={`flex w-full items-center gap-3 px-4 py-3.5 text-sm font-medium transition-colors ${
                    isActive ? "bg-emerald-500/10 text-emerald-400" : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  }`}
                >
                  <item.Icon
                    size={20}
                    weight={isActive ? "fill" : "regular"}
                    className={isActive ? "text-emerald-400" : "text-zinc-500"}
                  />
                  {item.label}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      <nav
        className={`fixed inset-x-0 bottom-0 z-30 border-t ${navSurfaceClass}`}
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        aria-label="Bottom navigation"
      >
        <LayoutGroup>
          <ul className="flex items-end justify-around px-1 py-2">
            {PRIMARY_NAV.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <li key={item.id} className="flex-1">
                  <motion.button
                    id={`nav-${item.id}`}
                    onClick={() => handlePrimary(item.id)}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                    className="w-full flex flex-col items-center gap-1 pt-1 pb-2 focus:outline-none"
                    whileTap={{ scale: 0.88 }}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  >
                    <motion.div
                      animate={{ color: isActive ? "#34d399" : inactiveColor }}
                      transition={{ duration: 0.18 }}
                    >
                      <item.Icon size={22} weight={isActive ? "fill" : "regular"} />
                    </motion.div>
                    <motion.span
                      animate={{ color: isActive ? "#34d399" : inactiveColor }}
                      transition={{ duration: 0.18 }}
                      className="text-[9px] font-medium leading-none"
                    >
                      {item.label}
                    </motion.span>
                    <div className="mt-1 flex h-1 w-full justify-center">
                      {isActive && (
                        <motion.div
                          layoutId="nav-indicator"
                          className="h-0.5 w-6 rounded-full bg-emerald-500"
                          transition={{ type: "spring", stiffness: 350, damping: 30 }}
                        />
                      )}
                    </div>
                  </motion.button>
                </li>
              );
            })}

            <li className="flex-1">
              <motion.button
                id="nav-more"
                onClick={() => setMoreOpen((open) => !open)}
                aria-label="More"
                className="w-full flex flex-col items-center gap-1 pt-1 pb-2 focus:outline-none"
                whileTap={{ scale: 0.88 }}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              >
                <motion.div
                  animate={{ color: isMoreActive || moreOpen ? "#34d399" : inactiveColor }}
                  transition={{ duration: 0.18 }}
                >
                  <DotsThree size={22} weight={isMoreActive || moreOpen ? "fill" : "regular"} />
                </motion.div>
                <motion.span
                  animate={{ color: isMoreActive || moreOpen ? "#34d399" : inactiveColor }}
                  transition={{ duration: 0.18 }}
                  className="text-[9px] font-medium leading-none"
                >
                  More
                </motion.span>
                <div className="mt-1 flex h-1 w-full justify-center">
                  {isMoreActive && (
                    <motion.div
                      layoutId="nav-indicator"
                      className="h-0.5 w-6 rounded-full bg-emerald-500"
                      transition={{ type: "spring", stiffness: 350, damping: 30 }}
                    />
                  )}
                </div>
              </motion.button>
            </li>
          </ul>
        </LayoutGroup>
      </nav>
    </>
  );
}
