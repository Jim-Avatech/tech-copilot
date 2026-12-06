export function BottomNav({ current }: { current: "today" | "schedule" | "customers" }) {
  const item = (id: typeof current, href: string, label: string) => (
    <a href={href} aria-current={current === id ? "page" : undefined}>
      {label}
    </a>
  );
  return (
    <nav className="tabbar" aria-label="Primary">
      {item("today", "#/", "Today")}
      {item("schedule", "#/schedule", "Schedule")}
      {item("customers", "#/customers", "Customers")}
    </nav>
  );
}
