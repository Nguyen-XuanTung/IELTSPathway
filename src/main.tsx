import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/source-sans-3/wght.css";
import "@fontsource-variable/literata/wght.css";
import "@fontsource/alegreya-sans/latin-800.css";
import "@fontsource/alegreya-sans/vietnamese-800.css";
import "./styles/app.css";
import { App } from "./App";
import { applyAppearance } from "./lib/prefs";
import { initStore } from "./lib/store";

void initStore().then(() => {
  applyAppearance();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyAppearance);
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  addEventListener("load", () => void navigator.serviceWorker.register("/sw.js").catch(() => undefined));
}
