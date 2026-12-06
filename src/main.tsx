import { createRoot } from "react-dom/client";
import { ThemeProvider } from "next-themes";
import { App } from "./App";
import { SessionProvider } from "./session/Session";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./index.css";

if (new URLSearchParams(window.location.search).get("fast") === "1") {
  try {
    sessionStorage.setItem("techcopilot.fast", "1");
  } catch {
    // Private mode can block session storage. The query string still speeds the demo.
  }
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing root");

createRoot(root).render(
  <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="techcopilot.theme">
    <SessionProvider>
      <App />
    </SessionProvider>
  </ThemeProvider>,
);
