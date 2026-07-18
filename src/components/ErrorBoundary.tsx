import React, { type ReactNode } from "react";
import { WarningCircle } from "@phosphor-icons/react";
import { motion } from "framer-motion";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen flex-col items-center justify-center bg-zinc-950 p-6 text-center text-white">
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
            <WarningCircle size={48} weight="fill" className="mx-auto mb-4 text-red-500" />
            <h2 className="mb-2 text-lg font-semibold">Something went wrong</h2>
            <p className="mb-4 text-sm text-zinc-400">Don&apos;t worry, your data is safe locally.</p>
            <button
              onClick={() => window.location.reload()}
              className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-white"
            >
              Reload App
            </button>
          </motion.div>
        </div>
      );
    }

    return this.props.children;
  }
}
