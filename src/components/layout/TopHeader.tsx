import { Eye, EyeSlash, Faders } from "@phosphor-icons/react";
import { motion } from "framer-motion";
import { usePrivacyStore } from "../../store/privacyStore";
import { useAppStore } from "../../store/appStore";
import { AppIcon } from "../ui/AppIcon";
import { MotionSwitch } from "../ui/MotionSwitch";

export function TopHeader() {
  const { isPrivacyMode, togglePrivacyMode } = usePrivacyStore();
  const { setActiveTab, activeTab } = useAppStore();

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200/80 bg-zinc-50/90 px-4 py-3 backdrop-blur-md dark:border-zinc-800/60 dark:bg-zinc-950/90">
      {/* Logo + Name */}
      <div className="flex items-center gap-2.5">
        <AppIcon className="h-8 w-8" />
        <span className="text-base font-bold tracking-tight text-zinc-900 dark:text-white">
          Fin<span className="text-emerald-400">Track</span>
        </span>
      </div>

      {/* Right buttons */}
      <div className="flex items-center gap-2">
        {/* Privacy Mode toggle */}
        <div className="flex items-center gap-2 rounded-xl bg-zinc-100/90 px-2 py-1 dark:bg-zinc-900/80">
          <motion.div
            key={isPrivacyMode ? "private" : "public"}
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.18 }}
          >
            {isPrivacyMode ? (
              <EyeSlash size={15} weight="bold" className="text-zinc-600 dark:text-zinc-300" />
            ) : (
              <Eye size={15} weight="bold" className="text-zinc-500 dark:text-zinc-500" />
            )}
          </motion.div>
          <MotionSwitch
            checked={isPrivacyMode}
            onCheckedChange={() => {
              void togglePrivacyMode();
            }}
            ariaLabel={isPrivacyMode ? "Disable privacy mode" : "Enable privacy mode"}
          />
        </div>

        {/* Settings gear */}
        <motion.button
          id="nav-settings-header"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setActiveTab("settings")}
          aria-label="Settings"
          className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors duration-150 ${
            activeTab === "settings"
              ? "bg-emerald-500/20 border border-emerald-500/30"
              : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
          }`}
        >
          <Faders
            size={16}
            weight="bold"
            className={activeTab === "settings" ? "text-emerald-400" : "text-zinc-500 dark:text-zinc-400"}
          />
        </motion.button>
      </div>
    </header>
  );
}
