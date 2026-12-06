import { createRoot } from "react-dom/client";
import { App } from "./App";
import { SessionProvider } from "./session/Session";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./app.css";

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
  <SessionProvider>
    <App />
  </SessionProvider>,
);
