import { useEffect, useRef, useState, type ReactNode } from "react";
import { Activity, Calendar, Menu, Moon, Search, Sun, Users } from "lucide-react";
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
import { AgentScreen } from "./ui/AgentScreen";
import { Button } from "@/components/ui/button";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useTheme } from "next-themes";
import { Toaster } from "@/components/ui/sonner";

type Route =
  | { name: "agent" }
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
  if (!head || head === "agent") return { name: "agent" };
  if (head === "today") return { name: "today" };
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
  const [menu, setMenu] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const { theme, setTheme } = useTheme();
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const check = () => {
      const covered = window.innerHeight - viewport.height - viewport.offsetTop;
      setKeyboard(covered > 140);
    };
    check();
    viewport.addEventListener("resize", check);
    viewport.addEventListener("scroll", check);
    return () => {
      viewport.removeEventListener("resize", check);
      viewport.removeEventListener("scroll", check);
    };
  }, []);
  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [route]);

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
    setTheme(document.documentElement.classList.contains("dark") ? "light" : "dark");
  };

  let body: ReactNode = <AgentScreen />;
  if (route.name === "today") body = <TodayScreen />;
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
      body = <ChatScreen job={job} contextLabel={account?.name ?? (job.problem || "This job")} contextHref={account ? `#/account/${account.id}` : undefined} />;
    }
  }

  const nav = [
    { href: "#/", label: "Copilot", icon: Calendar, current: route.name === "agent" },
    { href: "#/today", label: "Today", icon: Calendar, current: route.name === "today" },
    { href: "#/customers", label: "Customers", icon: Users, current: route.name === "customers" || route.name === "account" },
    { href: "#/schedule", label: "Schedule", icon: Calendar, current: route.name === "schedule" },
    { href: "#/activity", label: "Activity", icon: Activity, current: route.name === "activity" },
    { href: "#/settings", label: "Settings", icon: Activity, current: route.name === "settings" },
  ];
  const openRecord = (hash: string) => {
    window.location.hash = hash;
    setPalette(false);
  };

  return (
    <TooltipProvider>
      <div className="mx-auto flex h-dvh max-h-dvh min-h-0 w-full max-w-6xl flex-1 overflow-hidden bg-background text-foreground lg:max-w-none">
        <aside data-testid="sidebar" className="hidden w-60 shrink-0 flex-col border-r bg-sidebar p-4 lg:flex">
          <p className="px-2 text-sm font-semibold tracking-tight">Tech Copilot</p>
          <p className="px-2 pb-4 text-xs text-muted-foreground">Field book</p>
          <nav className="flex flex-col gap-1">
            {nav.map((item) => (
              <a key={item.href} href={item.href} className={`flex min-h-11 items-center rounded-lg px-3 text-sm ${item.current ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "text-muted-foreground"}`}>
                {item.label}
              </a>
            ))}
          </nav>
        </aside>
        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col pt-[var(--safe-top)]">
          <div className={`flex items-center gap-2 border-b px-3 py-2 lg:px-6 ${keyboard ? "hidden" : ""}`}>
            <Button type="button" variant="outline" size="icon" className="size-11 lg:hidden" data-testid="menu" aria-label="Menu" onClick={() => setMenu(true)}>
              <Menu />
            </Button>
            <Button type="button" variant="outline" className="h-11 min-w-0 flex-1 justify-start px-3 font-normal text-muted-foreground" onClick={() => setPalette(true)} aria-label="Search">
              <Search className="size-4" /> Search
            </Button>
            <Button type="button" variant="outline" size="icon" className="size-11" data-testid="theme-toggle" onClick={cycleTheme} aria-label="Toggle theme">
              {theme === "dark" ? <Moon /> : <Sun />}
            </Button>
          </div>
          <div ref={scroller} className={`min-h-0 flex-1 ${route.name === "agent" || route.name === "job" || route.name === "ask-account" ? "flex h-full flex-col overflow-hidden" : "overflow-y-auto px-4 py-4"}`}>
            {ready || route.name === "settings" ? body : <p className="text-sm text-muted-foreground">Opening the book…</p>}
          </div>
        </div>
      </div>
      {menu ? <Sheet open onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72" data-testid="browse-menu">
          <SheetHeader>
            <SheetTitle>Browse</SheetTitle>
          </SheetHeader>
          <nav className="flex flex-col gap-1 px-4">
            {nav.map((item) => (
              <a key={item.href} href={item.href} className="flex min-h-11 items-center rounded-lg px-3 text-sm" onClick={() => setMenu(false)}>
                {item.label}
              </a>
            ))}
          </nav>
        </SheetContent>
      </Sheet> : null}
      <CommandDialog open={palette} onOpenChange={setPalette}>
        <CommandInput placeholder="Search customers, jobs, addresses" />
        <CommandList>
          <CommandEmpty>No matches.</CommandEmpty>
          <CommandGroup heading="Customers">
            {db.accounts.map((account) => (
              <CommandItem key={account.id} value={`${account.name} customer`} onSelect={() => openRecord(`#/account/${account.id}`)}>
                {account.name}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Jobs">
            {db.jobs.map((job) => (
              <CommandItem key={job.id} value={`${job.problem} ${db.accounts.find((account) => account.id === job.accountId)?.name ?? ""} job`} onSelect={() => openRecord(job.status === "in_progress" ? `#/job/${job.id}` : `#/work/${job.id}`)}>
                {job.problem || "Job"}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
      <Toaster />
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
