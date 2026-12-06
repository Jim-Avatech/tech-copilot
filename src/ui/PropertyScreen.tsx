import { equipmentForProperty, eventsForEquipment, jobsForProperty } from "../crm/book";
import { jobStatusLabel } from "../crm/labels";
import { AddressText } from "./address";
import { equipmentLabel, jobTypeLabel } from "../logic/format";
import { useSession } from "../session/Session";
import { RecordActivity } from "./ActivityScreen";
import { Screen } from "./page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function PropertyScreen({ id }: { id: string }) {
  const { db } = useSession();
  const property = db.properties.find((item) => item.id === id);
  if (!property) {
    return (
      <Screen title="Missing property" back="#/customers">
        <p className="text-sm text-muted-foreground">That property isn't on this phone.</p>
      </Screen>
    );
  }
  const account = db.accounts.find((item) => item.id === property.accountId);
  const units = equipmentForProperty(db, id);
  const jobs = jobsForProperty(db, id);

  return (
    <Screen
      testId="property-detail"
      title={property.name}
      eyebrow={account?.name ?? "Property"}
      back={`#/account/${property.accountId}`}
      actions={
        <Button variant="outline" className="h-11" asChild>
          <a href={`#/property/${id}/edit`}>Edit</a>
        </Button>
      }
    >
      <p className="text-sm"><AddressText address={property.address} /></p>
      <Card className="gap-2 p-4">
        <h2 className="text-sm font-medium">Access</h2>
        <p className="text-sm text-muted-foreground">{property.accessNotes || "No access notes yet."}</p>
      </Card>
      <h2 className="text-sm font-medium">Equipment</h2>
      <ul className="space-y-2" data-testid="property-equipment">
        {units.map((unit) => (
          <li key={unit.id}>
            <Card className="gap-1 p-4">
              <p className="font-medium">{[unit.brand, equipmentLabel(unit.equipmentType)].filter(Boolean).join(" ")}</p>
              {unit.model ? <p className="font-mono text-sm">{unit.model}</p> : null}
              {unit.serial ? <p className="text-sm text-muted-foreground">Serial {unit.serial}</p> : null}
              {unit.manufactureDate ? (
                <p className="text-sm text-muted-foreground">
                  Built {unit.manufactureDate}
                  {unit.guessedFields.includes("manufactureDate") ? " · Interpreted" : ""}
                </p>
              ) : null}
              <ul className="mt-2 list-disc pl-4 text-sm text-muted-foreground">
                {eventsForEquipment(db, unit.id).map((event) => (
                  <li key={event.id}>{event.summary}</li>
                ))}
              </ul>
            </Card>
          </li>
        ))}
        {units.length === 0 && <li className="text-sm text-muted-foreground">No equipment on file. A confirmed nameplate scan on a job here will add it.</li>}
      </ul>
      <h2 className="text-sm font-medium">Jobs</h2>
      <ul className="space-y-2">
        {jobs.map((job) => (
          <li key={job.id}>
            <a href={`#/work/${job.id}`} className="block rounded-xl border bg-card p-4 text-card-foreground">
              <span className="block font-medium">{job.problem || jobTypeLabel(job.type)}</span>
              <span className="text-sm text-muted-foreground">
                {jobTypeLabel(job.type)} · {jobStatusLabel(job.status)}
              </span>
            </a>
          </li>
        ))}
      </ul>
      <RecordActivity entityType="property" entityId={id} />
    </Screen>
  );
}
