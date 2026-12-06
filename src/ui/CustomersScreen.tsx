import { useState } from "react";
import { searchRecords } from "../crm/book";
import { formatAddress } from "../crm/labels";
import { useSession } from "../session/Session";
import { BottomNav } from "./nav";

export function CustomersScreen() {
  const { db } = useSession();
  const [query, setQuery] = useState("");
  const hits = query.trim() ? searchRecords(db, query).filter((hit) => hit.href.startsWith("#/account/")) : [];
  const accounts = query.trim()
    ? db.accounts.filter((account) => hits.some((hit) => hit.id === account.id))
    : [...db.accounts].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section className="screen job-screen">
      <header className="topbar">
        <div>
          <p className="eyebrow">Who pays</p>
          <h1>Customers</h1>
        </div>
        <a className="text-link" href="#/account-new">
          New
        </a>
      </header>
      <div className="log-scroll home-body">
        <input
          className="search"
          data-testid="customer-search"
          value={query}
          placeholder="Name, phone, or address"
          onChange={(event) => setQuery(event.target.value)}
        />
        <ul className="job-list" data-testid="customer-list">
          {accounts.map((account) => {
            const property = db.properties.find((item) => item.accountId === account.id);
            return (
              <li key={account.id}>
                <a href={`#/account/${account.id}`} data-testid={`account-link-${account.id}`}>
                  <span className="job-title">{account.name}</span>
                  <span className="job-meta">
                    {account.type === "commercial" ? "Business" : "Household"}
                    {property ? ` · ${formatAddress(property.address)}` : ""}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
        {accounts.length === 0 && <p className="empty-copy">No customers match.</p>}
      </div>
      <BottomNav current="customers" />
    </section>
  );
}
