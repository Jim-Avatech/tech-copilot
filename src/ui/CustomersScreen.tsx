import { useSession } from "../session/Session";
import { AddressText } from "./address";
import { Button } from "@/components/ui/button";

export function CustomersScreen() {
  const { db } = useSession();
  const accounts = [...db.accounts].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
        <Button className="h-11" asChild>
          <a href="#/account-new">New</a>
        </Button>
      </header>
      <ul className="space-y-2" data-testid="customer-list">
        {accounts.map((account) => {
          const property = db.properties.find((item) => item.accountId === account.id);
          return (
            <li key={account.id}>
              <a href={`#/account/${account.id}`} data-testid={`account-link-${account.id}`} className="block min-h-11 rounded-xl border bg-card p-4 text-card-foreground">
                <span className="block font-medium">{account.name}</span>
                <span className="block text-sm text-muted-foreground">
                  {account.type === "commercial" ? "Business" : "Household"}
                  {property ? (
                    <>
                      {" · "}
                      <AddressText address={property.address} />
                    </>
                  ) : null}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      {accounts.length === 0 && <p className="text-sm text-muted-foreground">No customers yet.</p>}
    </div>
  );
}
