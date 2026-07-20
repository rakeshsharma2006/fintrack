import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import "./index.css";
import App from "./App.tsx";
import { ToastProvider } from "./components/ui/ToastProvider.tsx";
import { useThemeStore } from "./store/themeStore.ts";

document.documentElement.classList.add("dark");
document.documentElement.style.colorScheme = "dark";

function ThemeBootstrap() {
  const initializeTheme = useThemeStore((state) => state.initializeTheme);

  useEffect(() => {
    void initializeTheme();
  }, [initializeTheme]);

  return null;
}

createRoot(document.getElementById("root")!).render(
  <ToastProvider>
    <ThemeBootstrap />
    <App />
  </ToastProvider>,
);
