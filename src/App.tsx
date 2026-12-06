import { useEffect, useState } from "react";
import { useSession } from "./session/Session";
import { HistoryScreen } from "./ui/HistoryScreen";
import { HomeScreen } from "./ui/HomeScreen";
import { JobScreen } from "./ui/JobScreen";
import { SettingsScreen } from "./ui/SettingsScreen";
import { SummaryScreen } from "./ui/SummaryScreen";

type Route =
  | { name: "home" }
  | { name: "settings" }
  | { name: "history" }
  | { name: "job"; id: string }
  | { name: "summary"; id: string };

function parseHash(hash: string): Route {
  const path = (hash.replace(/^#/, "") || "/").split("?")[0] ?? "/";
  const parts = path.split("/").filter(Boolean);
  const [head, id] = parts;
  if (head === "job" && id) return { name: "job", id: decodeURIComponent(id) };
  if (head === "summary" && id) return { name: "summary", id: decodeURIComponent(id) };
  if (head === "history") return { name: "history" };
  if (head === "settings") return { name: "settings" };
  return { name: "home" };
}

function Missing({ label }: { label: string }) {
  return (
    <section className="screen">
      <header className="topbar">
        <a className="text-link" href="#/">
          Home
        </a>
      </header>
      <div className="stack">
        <h1>{label}</h1>
        <p className="help">Jobs stay in this browser until you export them.</p>
      </div>
    </section>
  );
}

function Shell() {
  const { jobs } = useSession();
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (route.name === "settings") return <SettingsScreen />;
  if (route.name === "history") return <HistoryScreen />;
  if (route.name === "job" || route.name === "summary") {
    const job = jobs.find((item) => item.id === route.id);
    if (!job) return <Missing label="That job isn't on this phone" />;
    if (route.name === "summary" || job.status === "completed") return <SummaryScreen job={job} />;
    return <JobScreen job={job} />;
  }
  return <HomeScreen />;
}

export function App() {
  return (
    <div className="app">
      <div className="safety-stripe" />
      <Shell />
    </div>
  );
}
