import { useEffect, useState, type ReactNode } from "react";
import { Activity, Calendar, Moon, Search, Sun, Users } from "lucide-react";
import { useSession } from "./session/Session";
import { AccountScreen } from "./ui/AccountScreen";
import { ActivityScreen } from "./ui/ActivityScreen";
import { ChatScreen } from "./ui/ChatScreen";
import { CustomersScreen } from "./ui/CustomersScreen";
import { AppointmentForm, AccountForm, ContactForm, JobForm, PropertyForm } from "./ui/forms";
import { HistoryScreen } from "./ui/HistoryScreen";
import { JobDetailScreen } from "./ui/JobDetailScreen";
import { PropertyScreen } from "./ui/PropertyScreen";
import { ScheduleScreen } from "./ui/ScheduleScreen";
import { SettingsScreen } from "./ui/SettingsScreen";
import { SummaryScreen } from "./ui/SummaryScreen";
import { TodayScreen } from "./ui/TodayScreen";
import { Button } from "@/components/ui/button";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { TooltipProvider } from "@/components/ui/tooltip";
import { setTheme, themeMode, type ThemeMode } from "./theme";

type Route =
  | { name: "today" }
  | { name: "schedule" }
  | { name: "customers" }
  | { name: "settings" }
  | { name: "history" }
  | { name: "account"; id: string }
  | { name: "account-edit"; id: string }
  | { name: "account-new" }
  | { name: "contact-new"; accountId: string }
  | { name: "contact-edit"; id: string }
  | { name: "property"; id: string }
  | { name: "property-edit"; id: string }
  | { name: "property-new"; accountId: string }
  | { name: "work"; id: string }
  | { name: "job-edit"; id: string }
  | { name: "job-new"; accountId: string }
  | { name: "appointment-new"; jobId: string }
  | { name: "job"; id: string }
  | { name: "summary"; id: string }
  | { name: "activity" }
  | { name: "ask-account"; id: string };

function parseHash(hash: string): Route {
  const path = (hash.replace(/^#/, "") || "/").split("?")[0] ?? "/";
  const parts = path.split("/").filter(Boolean);
  const [head, id, extra] = parts;
  if (!head) return { name: "today" };
  if (head === "schedule") return { name: "schedule" };
  if (head === "customers") return { name: "customers" };
  if (head === "settings") return { name: "settings" };
  if (head === "history") return { name: "history" };
  if (head === "account-new") return { name: "account-new" };
  if (head === "account" && id && extra === "edit") return { name: "account-edit", id: decodeURIComponent(id) };
  if (head === "account" && id) return { name: "account", id: decodeURIComponent(id) };
  if (head === "contact" && id === "new" && extra) return { name: "contact-new", accountId: decodeURIComponent(extra) };
  if (head === "contact" && id && extra === "edit") return { name: "contact-edit", id: decodeURIComponent(id) };
  if (head === "property" && id === "new" && extra) return { name: "property-new", accountId: decodeURIComponent(extra) };
  if (head === "property" && id && extra === "edit") return { name: "property-edit", id: decodeURIComponent(id) };
  if (head === "property" && id) return { name: "property", id: decodeURIComponent(id) };
  if (head === "work" && id === "new" && extra) return { name: "job-new", accountId: decodeURIComponent(extra) };
  if (head === "work" && id && extra === "edit") return { name: "job-edit", id: decodeURIComponent(id) };
  if (head === "work" && id) return { name: "work", id: decodeURIComponent(id) };
  if (head === "appointment" && id === "new" && extra) return { name: "appointment-new", jobId: decodeURIComponent(extra) };
  if (head === "activity") return { name: "activity" };
  if (head === "ask" && id === "account" && extra) return { name: "ask-account", id: decodeURIComponent(extra) };
  if (head === "job" && id) return { name: "job", id: decodeURIComponent(id) };
  if (head === "summary" && id) return { name: "summary", id: decodeURIComponent(id) };
  return { name: "today" };
}

function Missing({ label }: { label: string }) {
  return (
    <section className="screen">
      <header className="topbar">
        <a className="text-link" href="#/">
          Today
        </a>
      </header>
      <div className="stack">
        <h1>{label}</h1>
      </div>
    </section>
  );
}

function Shell() {
  const { jobs, db, ready } = useSession();
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  const [palette, setPalette] = useState(false);
  const [theme, setThemeState] = useState<ThemeMode>(() => themeMode());
  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (!ready && route.name !== "settings") {
    return (
      <section className="screen">
        <header className="topbar">
          <div>
            <h1>Today</h1>
          </div>
        </header>
        <p className="empty-copy padded">Opening the book…</p>
      </section>
    );
  }

  const cycleTheme = () => {
    const order: ThemeMode[] = ["system", "light", "dark"];
    const next = order[(order.indexOf(theme) + 1) % order.length] ?? "system";
    setTheme(next);
    setThemeState(next);
  };

  let body: ReactNode = <TodayScreen />;
  if (route.name === "schedule") body = <ScheduleScreen />;
  else if (route.name === "customers") body = <CustomersScreen />;
  else if (route.name === "settings") body = <SettingsScreen />;
  else if (route.name === "history") body = <HistoryScreen />;
  else if (route.name === "activity") body = <ActivityScreen />;
  else if (route.name === "account") body = <AccountScreen id={route.id} />;
  else if (route.name === "account-new") body = <AccountForm back="#/customers" />;
  else if (route.name === "account-edit") {
    const account = db.accounts.find((item) => item.id === route.id);
    body = account ? <AccountForm existing={account} back={`#/account/${account.id}`} /> : <Missing label="That customer isn't on this phone" />;
  } else if (route.name === "contact-new") body = <ContactForm accountId={route.accountId} />;
  else if (route.name === "contact-edit") {
    const contact = db.contacts.find((item) => item.id === route.id);
    body = contact ? <ContactForm accountId={contact.accountId} existing={contact} /> : <Missing label="That contact isn't on this phone" />;
  } else if (route.name === "property") body = <PropertyScreen id={route.id} />;
  else if (route.name === "property-new") body = <PropertyForm accountId={route.accountId} />;
  else if (route.name === "property-edit") {
    const property = db.properties.find((item) => item.id === route.id);
    body = property ? <PropertyForm accountId={property.accountId} existing={property} /> : <Missing label="That property isn't on this phone" />;
  } else if (route.name === "job-new") body = <JobForm accountId={route.accountId} />;
  else if (route.name === "job-edit") {
    const job = jobs.find((item) => item.id === route.id);
    body = job?.accountId ? <JobForm accountId={job.accountId} existing={job} /> : <Missing label="That job isn't on this phone" />;
  } else if (route.name === "work") body = <JobDetailScreen id={route.id} />;
  else if (route.name === "appointment-new") body = <AppointmentForm jobId={route.jobId} />;
  else if (route.name === "ask-account") {
    const account = db.accounts.find((item) => item.id === route.id);
    body = <ChatScreen job={null} contextLabel={account?.name ?? "Customer"} contextHref={`#/account/${route.id}`} />;
  } else if (route.name === "job" || route.name === "summary") {
    const job = jobs.find((item) => item.id === route.id);
    if (!job) body = <Missing label="That job isn't on this phone" />;
    else if (route.name === "summary") body = <SummaryScreen job={job} />;
    else if (job.status !== "in_progress") body = <JobDetailScreen id={job.id} />;
    else {
      const account = db.accounts.find((item) => item.id === job.accountId);
      body = <ChatScreen job={job} contextLabel={account ? `${account.name} · ${job.problem}` : job.problem || "This job"} contextHref={account ? `#/account/${account.id}` : undefined} />;
    }
  }

  const nav = [
    { href: "#/", label: "Today", icon: Calendar, current: route.name === "today" },
    { href: "#/customers", label: "Customers", icon: Users, current: route.name === "customers" || route.name === "account" },
    { href: "#/schedule", label: "Schedule", icon: Calendar, current: route.name === "schedule" },
    { href: "#/activity", label: "Activity", icon: Activity, current: route.name === "activity" },
  ];

  return (
    <TooltipProvider>
      <div className="mx-auto flex min-h-dvh max-w-6xl bg-background text-foreground lg:max-w-none">
        <aside data-testid="sidebar" className="hidden w-60 shrink-0 flex-col border-r bg-sidebar p-4 lg:flex">
          <p className="px-2 text-sm font-semibold tracking-tight">Tech Copilot</p>
          <p className="px-2 pb-4 text-xs text-muted-foreground">Field book</p>
          <nav className="flex flex-col gap-1">
            {nav.map((item) => (
              <a key={item.href} href={item.href} className={`rounded-lg px-3 py-2 text-sm ${item.current ? "bg-sidebar-accent font-medium" : "text-muted-foreground"}`}>
                {item.label}
              </a>
            ))}
            <a href="#/ask/account/seed-acct-vasquez" className="rounded-lg px-3 py-2 text-sm text-muted-foreground">Ask</a>
          </nav>
        </aside>
        <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-end gap-2 border-b px-3 py-2 lg:px-6">
            <Button type="button" variant="outline" size="sm" onClick={() => setPalette(true)} aria-label="Search">
              <Search className="size-4" /> Search
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={cycleTheme} aria-label="Toggle theme">
              {theme === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
            </Button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col pb-16 lg:pb-0">{ready || route.name === "settings" ? body : <p className="p-6 text-sm text-muted-foreground">Opening the book…</p>}</div>
          <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Primary">
            {nav.map((item) => (
              <a key={item.href} href={item.href} className={`flex min-h-14 flex-col items-center justify-center text-[11px] ${item.current ? "text-primary" : "text-muted-foreground"}`}>
                <item.icon className="mb-0.5 size-4" />
                {item.label}
              </a>
            ))}
            <a href="#/ask/account/seed-acct-vasquez" className="flex min-h-14 flex-col items-center justify-center text-[11px] text-muted-foreground">
              Ask
            </a>
          </nav>
        </div>
      </div>
      <CommandDialog open={palette} onOpenChange={setPalette}>
        <CommandInput placeholder="Search customers, jobs, addresses" />
        <CommandList>
          <CommandEmpty>No matches.</CommandEmpty>
          <CommandGroup heading="Customers">
            {db.accounts.slice(0, 8).map((account) => (
              <CommandItem key={account.id} onSelect={() => { window.location.hash = `#/account/${account.id}`; setPalette(false); }}>
                {account.name}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </TooltipProvider>
  );
}

export function App() {
  return (
    <div className="app">
      <div className="safety-stripe" />
      <Shell />
    </div>
  );
}
