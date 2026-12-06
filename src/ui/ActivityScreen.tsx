import { useMemo, useState } from "react";
import { eventsFor } from "../crm/events";
import type { ActorType, DomainEvent } from "../crm/events";
import { eventTypeLabel } from "../crm/labels";
import { useSession } from "../session/Session";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}

function Avatar({ name, type }: { name: string; type: ActorType }) {
  return (
    <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${type === "agent" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
      {initials(name)}
    </span>
  );
}

export function ActivityList({ events, testId }: { events: DomainEvent[]; testId: string }) {
  const [actor, setActor] = useState<"all" | ActorType>("all");
  const [open, setOpen] = useState<string | null>(null);
  const visible = useMemo(() => events.filter((event) => event.type !== "account.created"), [events]);
  const types = useMemo(() => ["all", ...new Set(visible.map((event) => event.type))], [visible]);
  const [kind, setKind] = useState("all");
  const shown = visible.filter((event) => (actor === "all" || event.actorType === actor) && (kind === "all" || event.type === kind));

  return (
    <div data-testid={testId} className="space-y-3">
      <div className="grid grid-cols-4 gap-2">
        {(["all", "user", "agent", "system"] as const).map((item) => (
          <Button key={item} type="button" className="h-11 px-2" variant={actor === item ? "default" : "outline"} onClick={() => setActor(item)}>
            {item === "all" ? "All" : item === "user" ? "People" : item === "agent" ? "Agent" : "System"}
          </Button>
        ))}
      </div>
      <select className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground" value={kind} aria-label="Event type" onChange={(event) => setKind(event.target.value)}>
        {types.map((item) => (
            <option key={item} value={item}>{item === "all" ? "All types" : eventTypeLabel(item)}</option>
        ))}
      </select>
      {shown.length === 0 && <p className="text-sm text-muted-foreground">Nothing in this view yet.</p>}
      <ol className="space-y-2">
        {shown.map((event) => (
          <li key={event.id}>
            <Card className="p-3">
              <button type="button" className="flex min-h-11 w-full items-start gap-3 text-left" onClick={() => setOpen(open === event.id ? null : event.id)}>
                <Avatar name={event.actorName} type={event.actorType} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-snug">{event.summary}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {new Date(event.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true })}
                  </span>
                </span>
              </button>
              {open === event.id && (
                <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-3 text-[11px] leading-relaxed">{JSON.stringify({ type: event.type, source: event.source, correlationId: event.correlationId, before: event.before, after: event.after, undoes: event.undoes }, null, 2)}</pre>
              )}
            </Card>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ActivityScreen() {
  const { db } = useSession();
  const events = [...(db.events ?? [])].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <section className="mx-auto w-full max-w-2xl space-y-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
      </header>
      <ActivityList events={events} testId="activity-feed" />
    </section>
  );
}

export function RecordActivity({ entityType, entityId }: { entityType: string; entityId: string }) {
  const { db } = useSession();
  const events = eventsFor(db, entityType, entityId);
  return (
    <section className="space-y-2" data-testid="record-activity">
      <h2 className="text-sm font-medium">Activity</h2>
      <ActivityList events={events} testId="account-activity" />
    </section>
  );
}
