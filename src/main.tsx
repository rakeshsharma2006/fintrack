import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { ToastProvider } from "./components/ui/ToastProvider.tsx";

// Enable Tailwind dark mode (class-based)
document.documentElement.classList.add("dark");

createRoot(document.getElementById("root")!).render(
  <ToastProvider>
    <App />
  </ToastProvider>,
);
