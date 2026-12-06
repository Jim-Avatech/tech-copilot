import { useState } from "react";
import type { UiSpec } from "../logic/genui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function GenView({ spec, onEvent }: { spec: UiSpec; onEvent: (message: string) => void }) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [values, setValues] = useState<Record<string, string>>({});

  if (spec.type === "choices") {
    return (
      <Card className="gap-3 p-4" data-testid={`gen-${spec.id}`}>
        <p className="text-sm font-medium">{spec.prompt}</p>
        <div className="flex flex-col gap-2">
          {spec.options.map((option) => (
            <Button key={option.id} type="button" variant="outline" className="h-auto min-h-11 justify-start whitespace-normal px-3 py-2 text-left" data-testid={`choice-${option.id}`} onClick={() => onEvent(option.id)}>
              {option.label}
            </Button>
          ))}
        </div>
      </Card>
    );
  }
  if (spec.type === "checklist") {
    return (
      <Card className="gap-2 p-4" data-testid={`gen-${spec.id}`}>
        <p className="font-medium">{spec.title}</p>
        <ul className="space-y-1">
          {spec.items.map((item) => (
            <li key={item.id}>
              <button type="button" className="flex min-h-11 w-full items-center gap-3 text-left text-sm" aria-pressed={Boolean(checked[item.id])} onClick={() => { const next = !checked[item.id]; setChecked((prev) => ({ ...prev, [item.id]: next })); onEvent(`${next ? "Checked" : "Unchecked"}: ${item.label}`); }}>
                <span className={`grid size-5 shrink-0 place-items-center rounded-[4px] border-2 ${checked[item.id] ? "border-primary bg-primary text-primary-foreground" : "border-foreground/70 bg-background text-foreground"}`}>{checked[item.id] ? "✓" : ""}</span>
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </Card>
    );
  }
  if (spec.type === "form") {
    return (
      <Card className="gap-3 p-4" data-testid={`gen-${spec.id}`}>
        <p className="font-medium">{spec.title}</p>
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); const text = spec.fields.map((field) => `${field.label} ${values[field.id] ?? ""}`.trim()).join(". "); onEvent(text); }}>
          {spec.fields.map((field) => (
            <label key={field.id} className="block space-y-1 text-sm">
              {field.label}
              <Input className="h-11" value={values[field.id] ?? ""} onChange={(event) => setValues((prev) => ({ ...prev, [field.id]: event.target.value }))} />
            </label>
          ))}
          <Button type="submit" className="h-11">Save readings</Button>
        </form>
      </Card>
    );
  }
  if (spec.type === "readings") {
    return (
      <Card className="gap-2 p-4" data-testid={`gen-${spec.id}`}>
        <p className="font-medium">{spec.title}</p>
        <dl className="divide-y">
          {spec.rows.map((row) => (
            <div key={row.label} className="flex justify-between gap-3 py-2 text-sm">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="font-medium">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    );
  }
  if (spec.type === "record") {
    return (
      <Card className="gap-2 p-4" data-testid={spec.id.startsWith("rec-") ? "record-card" : `gen-${spec.id}`}>
        <p className="font-medium">{spec.title}</p>
        <dl className="space-y-2">
          {spec.lines.map((line) => (
            <div key={line.label}>
              <dt className="text-xs text-muted-foreground">{line.label}</dt>
              <dd className="text-sm">{line.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    );
  }
  if (spec.type === "confirm") {
    return (
      <Card className="flex-row items-center gap-3 p-4" data-testid={`gen-${spec.id}`}>
        <p className="min-w-0 flex-1 text-sm">{spec.prompt}</p>
        <Button type="button" className="h-11 shrink-0" data-testid={`confirm-${spec.id}`} onClick={() => onEvent(spec.id)}>Yes</Button>
      </Card>
    );
  }
  return (
    <Card className="gap-2 p-4" data-testid={`gen-${spec.id}`}>
      <p className="font-medium">{spec.title}</p>
      <p className="text-sm whitespace-pre-wrap">{spec.body}</p>
    </Card>
  );
}
