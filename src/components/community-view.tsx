import { RiskBadge, ConfigNeeded } from "@/components/primitives";
import { Card } from "@/components/ui/card";
import { CommunitySearch } from "@/components/community-search";
import { CommunitySort } from "@/components/community-sort";
import { ReportForm } from "@/components/report-form";
import { searchEntities } from "@/lib/queries";
import { riskBand, timeAgo } from "@/lib/utils";
import type { ScamEntity } from "@/db/schema";
import { AtSign, Phone, Link2, Database } from "lucide-react";

const typeIcon = { upi: AtSign, phone: Phone, url: Link2, domain: Link2 } as const;

export async function CommunityView({ q = "", sort = "risk" }: { q?: string; sort?: "risk" | "newest" }) {
  let entities: ScamEntity[] | null = null;
  let dbError = false;
  try {
    entities = await searchEntities(q, 25, sort);
  } catch {
    dbError = true;
  }

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <CommunitySearch initial={q} />
        <div className="flex shrink-0 items-center gap-2">
          <CommunitySort current={sort} />
          <ReportForm />
        </div>
      </div>

      {dbError ? (
        <ConfigNeeded />
      ) : entities && entities.length > 0 ? (
        <Card className="divide-y divide-line overflow-hidden">
          {entities.map((e) => (
            <EntityRow key={e.id} entity={e} />
          ))}
        </Card>
      ) : (
        <EmptyResults query={q} />
      )}
    </div>
  );
}

function EntityRow({ entity }: { entity: ScamEntity }) {
  const Icon = typeIcon[entity.type];
  const band = riskBand(entity.riskScore);
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-muted/50">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-soft">
          <Icon className="size-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <p className="truncate font-mono text-sm text-ink">{entity.value}</p>
          <p className="truncate text-xs text-muted-foreground">
            {entity.displayName ? `${entity.displayName} · ` : ""}
            {entity.type.toUpperCase()}
            {entity.lastReported
              ? ` · last seen ${timeAgo(entity.lastReported)}`
              : ""}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-5">
        <div className="text-right">
          <p className="text-sm font-medium tabular-nums text-ink">
            {entity.reportCount}
          </p>
          <p className="text-xs text-faint">
            report{entity.reportCount === 1 ? "" : "s"}
          </p>
        </div>
        <RiskBadge band={band}>{entity.riskScore}</RiskBadge>
      </div>
    </div>
  );
}

function EmptyResults({ query }: { query: string }) {
  return (
    <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <span className="flex size-11 items-center justify-center rounded-xl bg-surface-muted text-faint">
        <Database className="size-5" strokeWidth={1.6} />
      </span>
      <p className="mt-4 text-sm font-medium text-ink">
        {query ? "No matches found" : "No reports yet"}
      </p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        {query
          ? `Nothing in the database matches “${query}”. If you were targeted, report it.`
          : "Be the first to report a fraud account and start the database."}
      </p>
    </Card>
  );
}
