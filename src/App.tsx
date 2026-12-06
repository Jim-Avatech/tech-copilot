import { useEffect, useState } from "react";
import { useSession } from "./session/Session";
import { AccountScreen } from "./ui/AccountScreen";
import { CustomersScreen } from "./ui/CustomersScreen";
import { AppointmentForm, AccountForm, ContactForm, JobForm, PropertyForm } from "./ui/forms";
import { HistoryScreen } from "./ui/HistoryScreen";
import { JobDetailScreen } from "./ui/JobDetailScreen";
import { JobScreen } from "./ui/JobScreen";
import { PropertyScreen } from "./ui/PropertyScreen";
import { ScheduleScreen } from "./ui/ScheduleScreen";
import { SettingsScreen } from "./ui/SettingsScreen";
import { SummaryScreen } from "./ui/SummaryScreen";
import { TodayScreen } from "./ui/TodayScreen";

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
  | { name: "summary"; id: string };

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

  if (route.name === "schedule") return <ScheduleScreen />;
  if (route.name === "customers") return <CustomersScreen />;
  if (route.name === "settings") return <SettingsScreen />;
  if (route.name === "history") return <HistoryScreen />;
  if (route.name === "account") return <AccountScreen id={route.id} />;
  if (route.name === "account-new") return <AccountForm back="#/customers" />;
  if (route.name === "account-edit") {
    const account = db.accounts.find((item) => item.id === route.id);
    return account ? <AccountForm existing={account} back={`#/account/${account.id}`} /> : <Missing label="That customer isn't on this phone" />;
  }
  if (route.name === "contact-new") return <ContactForm accountId={route.accountId} />;
  if (route.name === "contact-edit") {
    const contact = db.contacts.find((item) => item.id === route.id);
    return contact ? <ContactForm accountId={contact.accountId} existing={contact} /> : <Missing label="That contact isn't on this phone" />;
  }
  if (route.name === "property") return <PropertyScreen id={route.id} />;
  if (route.name === "property-new") return <PropertyForm accountId={route.accountId} />;
  if (route.name === "property-edit") {
    const property = db.properties.find((item) => item.id === route.id);
    return property ? <PropertyForm accountId={property.accountId} existing={property} /> : <Missing label="That property isn't on this phone" />;
  }
  if (route.name === "job-new") return <JobForm accountId={route.accountId} />;
  if (route.name === "job-edit") {
    const job = jobs.find((item) => item.id === route.id);
    return job?.accountId ? <JobForm accountId={job.accountId} existing={job} /> : <Missing label="That job isn't on this phone" />;
  }
  if (route.name === "work") return <JobDetailScreen id={route.id} />;
  if (route.name === "appointment-new") return <AppointmentForm jobId={route.jobId} />;
  if (route.name === "job" || route.name === "summary") {
    const job = jobs.find((item) => item.id === route.id);
    if (!job) return <Missing label="That job isn't on this phone" />;
    if (route.name === "summary") return <SummaryScreen job={job} />;
    if (job.status !== "in_progress") return <JobDetailScreen id={job.id} />;
    return <JobScreen job={job} />;
  }
  return <TodayScreen />;
}

export function App() {
  return (
    <div className="app">
      <div className="safety-stripe" />
      <Shell />
    </div>
  );
}
