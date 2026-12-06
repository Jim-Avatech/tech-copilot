import { useState } from "react";
import { formatAddress } from "../crm/labels";
import { searchRecords } from "../crm/book";
import { useSession } from "../session/Session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CustomersScreen() {
  const { db } = useSession();
  const [query, setQuery] = useState("");
  const hits = query.trim() ? searchRecords(db, query).filter((hit) => hit.href.startsWith("#/account/")) : [];
  const accounts = query.trim()
    ? db.accounts.filter((account) => hits.some((hit) => hit.id === account.id))
    : [...db.accounts].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Who pays</p>
          <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
        </div>
        <Button className="h-11" asChild>
          <a href="#/account-new">New</a>
        </Button>
      </header>
      <Input className="h-11" data-testid="customer-search" value={query} placeholder="Name, phone, or address" onChange={(event) => setQuery(event.target.value)} />
      <ul className="space-y-2" data-testid="customer-list">
        {accounts.map((account) => {
          const property = db.properties.find((item) => item.accountId === account.id);
          return (
            <li key={account.id}>
              <a href={`#/account/${account.id}`} data-testid={`account-link-${account.id}`} className="block min-h-11 rounded-xl border bg-card p-4 text-card-foreground">
                <span className="block font-medium">{account.name}</span>
                <span className="text-sm text-muted-foreground">
                  {account.type === "commercial" ? "Business" : "Household"}
                  {property ? ` · ${formatAddress(property.address)}` : ""}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      {accounts.length === 0 && <p className="text-sm text-muted-foreground">No customers match.</p>}
    </div>
  );
}
