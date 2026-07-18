import { type ReactNode } from "react";
import { TopHeader } from "./TopHeader";
import { BottomNav } from "./BottomNav";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex flex-col min-h-screen bg-zinc-950 text-white">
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
