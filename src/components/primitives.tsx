import { cn } from "@/lib/utils";
import type { RiskBand } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ShieldCheck, ShieldAlert, ShieldX, ServerCrash } from "lucide-react";
import type { ReactNode } from "react";

/** Page width + horizontal padding, shared across all app routes. */
export function Container({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("mx-auto max-w-6xl px-4 py-10 sm:px-6", className)}>
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-8 animate-in fade-in slide-in-from-bottom-1 duration-500">
      {eyebrow ? (
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-faint">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      {description ? (
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
          {description}
        </p>
      ) : null}
    </div>
  );
}

const bandConfig: Record<
  RiskBand,
  { className: string; icon: typeof ShieldCheck }
> = {
  safe: { className: "bg-safe-bg text-safe border-transparent", icon: ShieldCheck },
  caution: {
    className: "bg-caution-bg text-caution border-transparent",
    icon: ShieldAlert,
  },
  danger: {
    className: "bg-danger-bg text-danger border-transparent",
    icon: ShieldX,
  },
};

export function RiskBadge({
  band,
  children,
}: {
  band: RiskBand;
  children: ReactNode;
}) {
  const { className, icon: Icon } = bandConfig[band];
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", className)}>
      <Icon className="size-3.5" strokeWidth={2} />
      {children}
    </Badge>
  );
}

export function RiskMeter({
  score,
  band,
}: {
  score: number;
  band: RiskBand;
}) {
  const fill =
    band === "danger"
      ? "bg-danger"
      : band === "caution"
        ? "bg-caution"
        : "bg-safe";
  return (
    <div>
      <div className="flex items-baseline gap-1">
        <span className="text-5xl font-semibold tabular-nums text-ink">
          {score}
        </span>
        <span className="text-base text-faint">/ 100 risk</span>
      </div>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
        <div
          className={cn("h-full rounded-full transition-all duration-500", fill)}
          style={{ width: `${Math.max(2, score)}%` }}
        />
      </div>
    </div>
  );
}

export function ConfigNeeded() {
  return (
    <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <span className="flex size-11 items-center justify-center rounded-xl bg-caution-bg text-caution">
        <ServerCrash className="size-5" strokeWidth={1.6} />
      </span>
      <p className="mt-4 text-sm font-medium text-ink">Database not connected</p>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Add <code className="font-mono text-ink-soft">DATABASE_URL</code> to{" "}
        <code className="font-mono text-ink-soft">.env.local</code>, then run{" "}
        <code className="font-mono text-ink-soft">bun run db:push</code> and{" "}
        <code className="font-mono text-ink-soft">bun run db:seed</code>.
      </p>
    </Card>
  );
}

export function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-faint">
        {label}
      </p>
      <p className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
        {value}
      </p>
      {sub ? <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}
