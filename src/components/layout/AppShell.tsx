import { type ReactNode } from "react";
import { TopHeader } from "./TopHeader";
import { BottomNav } from "./BottomNav";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-white">
      <TopHeader />

      {/* Main scrollable content area — padded for bottom nav */}
      <main
        id="main-content"
        className="flex-1 overflow-y-auto pb-24 pt-2"
        style={{ scrollbarWidth: "none" }}
      >
        {children}
      </main>

      <BottomNav />
    </div>
  );
}
