import Link from "next/link";
import { RiskBadge, Stat, ConfigNeeded } from "@/components/primitives";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { TrendChart } from "@/components/radar-charts";
import { ScamMap } from "@/components/scam-map";
import {
  getStats,
  getCategoryBreakdown,
  getDailySeries,
  getTopCities,
  getTopEntities,
  getSessionStats,
} from "@/lib/queries";
import { riskBand } from "@/lib/utils";
import { MapPin, ArrowRight } from "lucide-react";

const CATEGORY_LABELS: Record<string, string> = {
  fake_kyc: "Fake KYC",
  lottery: "Lottery / prize",
  impersonation: "Bank impersonation",
  loan_app: "Loan app",
  electricity_bill: "Electricity bill",
  job_scam: "Job scam",
  courier_scam: "Courier / customs",
  refund_scam: "Refund scam",
  qr_debit: "QR / collect debit",
  other: "Other",
};

function label(slug: string) {
  return (
    CATEGORY_LABELS[slug] ??
    slug.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())
  );
}

function fillDays(rows: { day: string; n: number }[], days = 14) {
  const map = new Map(rows.map((r) => [r.day, r.n]));
  const out: { day: string; n: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    out.push({ day: d, n: map.get(d) ?? 0 });
  }
  return out;
}

export async function RadarView() {
  let data;
  try {
    const [stats, categories, series, cities, top, sessions] = await Promise.all([
      getStats(),
      getCategoryBreakdown(),
      getDailySeries(14),
      getTopCities(12),
      getTopEntities(6),
      getSessionStats(),
    ]);
    data = { stats, categories, series: fillDays(series), cities, top, sessions };
  } catch {
    return <ConfigNeeded />;
  }

  const { stats, categories, series, cities, top, sessions } = data;
  const maxCat = Math.max(1, ...categories.map((c) => c.count));
  const maxCity = Math.max(1, ...cities.map((c) => c.count));

  return (
    <div>
      <Card className="mb-6 grid grid-cols-2 p-5 sm:grid-cols-4">
        <Stat label="Total reports" value={String(stats.reports)} />
        <Stat label="Last 7 days" value={String(stats.recentReports)} />
        <Stat label="Fraud accounts" value={String(stats.entities)} />
        <Stat label="Confirmed fraud" value={String(stats.flagged)} />
      </Card>

      <Card className="mb-6 flex items-center justify-between p-5">
        <div className="grid flex-1 grid-cols-3">
          <Stat label="Calls guarded" value={String(sessions.total)} />
          <Stat label="Flagged as scam" value={String(sessions.scam)} />
          <Stat label="Avg call risk" value={`${sessions.avgScore}/100`} />
        </div>
        <Link
          href="/sessions"
          className="flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-ink"
        >
          View sessions
          <ArrowRight className="size-3.5" />
        </Link>
      </Card>

      <Card className="mb-6 overflow-hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <MapPin className="size-4 text-muted-foreground" strokeWidth={1.75} />
            Where it&apos;s happening — Madhya Pradesh
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScamMap data={cities} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Reports — last 14 days
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TrendChart data={series} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Scam categories</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {categories.length === 0 ? (
              <p className="text-sm text-muted-foreground">No reports yet.</p>
            ) : (
              categories.map((c) => (
                <BarRow
                  key={c.category}
                  label={label(c.category)}
                  count={c.count}
                  pct={(c.count / maxCat) * 100}
                />
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <MapPin className="size-4 text-muted-foreground" strokeWidth={1.75} />
              Hotspots
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {cities.length === 0 ? (
              <p className="text-sm text-muted-foreground">No location data yet.</p>
            ) : (
              cities.slice(0, 6).map((c) => (
                <BarRow
                  key={c.city}
                  label={c.city}
                  count={c.count}
                  pct={(c.count / maxCity) * 100}
                />
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-sm font-semibold">
              Highest-risk accounts
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-line p-0">
            {top.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between gap-4 px-6 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-sm text-ink">{e.value}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {e.reportCount} report{e.reportCount === 1 ? "" : "s"}
                  </p>
                </div>
                <RiskBadge band={riskBand(e.riskScore)}>{e.riskScore}</RiskBadge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function BarRow({
  label,
  count,
  pct,
}: {
  label: string;
  count: number;
  pct: number;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="text-ink-soft">{label}</span>
        <span className="tabular-nums text-muted-foreground">{count}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
        <div
          className="h-full rounded-full bg-brand"
          style={{ width: `${Math.max(4, pct)}%` }}
        />
      </div>
    </div>
  );
}
