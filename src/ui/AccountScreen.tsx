import { contactsForAccount, jobsForAccount, propertiesForAccount } from "../crm/book";
import { contactRoleLabel, jobStatusLabel, smsHref, tagLabel, telHref } from "../crm/labels";
import { AddressText } from "./address";
import { jobTypeLabel } from "../logic/format";
import { useSession } from "../session/Session";
import { RecordActivity } from "./ActivityScreen";
import { Screen } from "./page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function AccountScreen({ id }: { id: string }) {
  const { db } = useSession();
  const account = db.accounts.find((item) => item.id === id);
  if (!account) {
    return (
      <Screen title="Missing customer" back="#/customers">
        <p className="text-sm text-muted-foreground">That customer isn't on this phone.</p>
      </Screen>
    );
  }
  const contacts = contactsForAccount(db, id);
  const properties = propertiesForAccount(db, id);
  const jobs = jobsForAccount(db, id);

  return (
    <Screen
      testId="account-detail"
      title={account.name}
      eyebrow={account.type === "commercial" ? "Business" : "Household"}
      back="#/customers"
      actions={
        <>
          <Button className="h-11" asChild>
            <a href={`#/ask/account/${id}`} data-testid="ask-account">Ask</a>
          </Button>
          <Button variant="outline" className="h-11" asChild>
            <a href={`#/account/${id}/edit`}>Edit</a>
          </Button>
        </>
      }
    >
      {account.tags.length > 0 && <p className="text-sm text-muted-foreground">{account.tags.map(tagLabel).join(" · ")}</p>}
      <p className="text-sm"><AddressText address={account.billingAddress} /></p>
      {account.notes ? <p className="text-sm text-muted-foreground">{account.notes}</p> : null}

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">Contacts</h2>
        <Button variant="ghost" className="h-11" asChild>
          <a href={`#/contact/new/${id}`}>Add</a>
        </Button>
      </div>
      <ul className="space-y-2">
        {contacts.map((contact) => {
          const phone = contact.phones[0]?.number;
          return (
            <li key={contact.id}>
              <Card className="gap-2 p-4">
                <p className="font-medium">
                  {contact.name}
                  {contact.primary ? " · Primary" : ""}
                </p>
                <p className="text-sm text-muted-foreground">{contactRoleLabel(contact.role)}</p>
                {phone ? <p className="text-sm">{phone}</p> : null}
                {contact.email ? <p className="text-sm text-muted-foreground">{contact.email}</p> : null}
                {contact.notes ? <p className="text-sm text-muted-foreground">{contact.notes}</p> : null}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {phone ? (
                    <Button variant="outline" className="h-11" asChild>
                      <a href={telHref(phone)}>Call</a>
                    </Button>
                  ) : null}
                  {phone ? (
                    <Button variant="outline" className="h-11" asChild>
                      <a href={smsHref(phone)}>Text</a>
                    </Button>
                  ) : null}
                  {contact.email ? (
                    <Button variant="outline" className="h-11" asChild>
                      <a href={`mailto:${contact.email}`}>Email</a>
                    </Button>
                  ) : null}
                  <Button variant="outline" className="h-11" asChild>
                    <a href={`#/contact/${contact.id}/edit`}>Edit</a>
                  </Button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">Properties</h2>
        <Button variant="ghost" className="h-11" asChild>
          <a href={`#/property/new/${id}`}>Add</a>
        </Button>
      </div>
      <ul className="space-y-2">
        {properties.map((property) => (
          <li key={property.id}>
            <a href={`#/property/${property.id}`} data-testid={`property-${property.id}`} className="block rounded-xl border bg-card p-4 text-card-foreground">
              <span className="block font-medium">{property.name}</span>
              <span className="block text-sm text-muted-foreground"><AddressText address={property.address} /></span>
            </a>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">Jobs</h2>
        <Button variant="ghost" className="h-11" asChild>
          <a href={`#/work/new/${id}`}>Add</a>
        </Button>
      </div>
      <ul className="space-y-2">
        {jobs.map((job) => (
          <li key={job.id}>
            <a href={`#/work/${job.id}`} data-testid={`work-${job.id}`} className="block rounded-xl border bg-card p-4 text-card-foreground">
              <span className="block font-medium">{job.problem || jobTypeLabel(job.type)}</span>
              <span className="text-sm text-muted-foreground">
                {jobTypeLabel(job.type)} · {jobStatusLabel(job.status)}
              </span>
            </a>
          </li>
        ))}
        {jobs.length === 0 && <li className="text-sm text-muted-foreground">No jobs yet.</li>}
      </ul>
      <RecordActivity entityType="account" entityId={id} />
    </Screen>
  );
}
