import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Screen({
  title,
  eyebrow,
  back,
  actions,
  children,
  testId,
}: {
  title: string;
  eyebrow?: string;
  back?: string;
  actions?: ReactNode;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <section data-testid={testId} className="mx-auto w-full max-w-2xl space-y-4">
      <header className="space-y-3">
        {back || actions ? (
          <div className="flex items-center justify-between gap-2">
            {back ? (
              <Button variant="ghost" size="icon" className="size-11 shrink-0" asChild>
                <a href={back} aria-label="Back">
                  <ChevronLeft />
                </a>
              </Button>
            ) : (
              <span />
            )}
            {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
          </div>
        ) : null}
        <div className="min-w-0">
          {eyebrow ? <p className="text-xs font-medium text-muted-foreground">{eyebrow}</p> : null}
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        </div>
      </header>
      {children}
    </section>
  );
}
