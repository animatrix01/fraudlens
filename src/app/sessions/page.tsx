import Link from "next/link";
import {
  Container,
  PageHeader,
  RiskBadge,
  Stat,
  ConfigNeeded,
} from "@/components/primitives";
import { Card } from "@/components/ui/card";
import { getSessions, getSessionStats } from "@/lib/queries";
import { timeAgo } from "@/lib/utils";
import type { GuardSession } from "@/db/schema";
import type { RiskBand } from "@/lib/utils";
import { PhoneCall, MonitorSpeaker, ChevronRight, Radio } from "lucide-react";

export const metadata = { title: "Sessions — FraudLens" };
export const dynamic = "force-dynamic";

const verdictBand: Record<string, RiskBand> = {
  scam: "danger",
  caution: "caution",
  safe: "safe",
};

export default async function SessionsPage() {
  let stats, sessions: GuardSession[];
  try {
    [stats, sessions] = await Promise.all([getSessionStats(), getSessions()]);
  } catch {
    return (
      <Container>
        <PageHeader eyebrow="Live Guard" title="Call sessions" />
        <ConfigNeeded />
      </Container>
    );
  }

  return (
    <Container>
      <PageHeader
        eyebrow="Live Guard"
        title="Call sessions"
        description="Every call analysed by Live Guard, with its verdict, detected tactics, and full transcript."
      />

      <Card className="mb-6 grid grid-cols-3 p-5">
        <Stat label="Calls guarded" value={String(stats.total)} />
        <Stat label="Flagged as scam" value={String(stats.scam)} />
        <Stat label="Average risk" value={`${stats.avgScore}/100`} />
      </Card>

      {sessions.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <span className="flex size-11 items-center justify-center rounded-xl bg-surface-muted text-faint">
            <Radio className="size-5" strokeWidth={1.6} />
          </span>
          <p className="mt-4 text-sm font-medium text-ink">No sessions yet</p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            Run a call through{" "}
            <Link href="/guard" className="text-ink underline underline-offset-2">
              Live Guard
            </Link>{" "}
            and it will appear here.
          </p>
        </Card>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {sessions.map((s) => (
            <Link
              key={s.id}
              href={`/sessions/${s.id}`}
              className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-muted/50"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-soft">
                {s.source === "twilio" ? (
                  <PhoneCall className="size-4" strokeWidth={1.75} />
                ) : (
                  <MonitorSpeaker className="size-4" strokeWidth={1.75} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink">
                  {s.fromNumber || (s.source === "twilio" ? "Phone call" : "Browser session")}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {s.transcript?.slice(0, 80) || "No transcript"}
                </p>
              </div>
              <span className="hidden shrink-0 text-xs text-faint sm:block">
                {timeAgo(s.createdAt)}
              </span>
              <RiskBadge band={verdictBand[s.verdict ?? "caution"]}>
                {s.score ?? 0}
              </RiskBadge>
              <ChevronRight className="size-4 shrink-0 text-faint" />
            </Link>
          ))}
        </Card>
      )}
    </Container>
  );
}
