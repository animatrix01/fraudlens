import Link from "next/link";
import { notFound } from "next/navigation";
import { Container, RiskBadge, RiskMeter } from "@/components/primitives";
import { Card } from "@/components/ui/card";
import { getSession } from "@/lib/queries";
import { timeAgo, type RiskBand } from "@/lib/utils";
import {
  ArrowLeft,
  PhoneCall,
  MonitorSpeaker,
  ShieldAlert,
  ShieldX,
  Quote,
  Lightbulb,
  FileText,
} from "lucide-react";

export const dynamic = "force-dynamic";

const verdictBand: Record<string, RiskBand> = {
  scam: "danger",
  caution: "caution",
  safe: "safe",
};

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let data;
  try {
    data = await getSession(id);
  } catch {
    notFound();
  }
  if (!data) notFound();

  const { session, detections } = data;
  const band = verdictBand[session.verdict ?? "caution"];
  let bullets: string[] = [];
  try {
    bullets = session.bullets ? JSON.parse(session.bullets) : [];
  } catch {
    bullets = [];
  }

  return (
    <Container className="max-w-3xl">
      <Link
        href="/sessions"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" strokeWidth={1.75} />
        All sessions
      </Link>

      <Card className="overflow-hidden">
        {/* Header */}
        <div className="border-b border-line p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {session.source === "twilio" ? (
                <PhoneCall className="size-4" strokeWidth={1.75} />
              ) : (
                <MonitorSpeaker className="size-4" strokeWidth={1.75} />
              )}
              {session.fromNumber ||
                (session.source === "twilio" ? "Phone call" : "Browser session")}
              <span className="text-faint">· {timeAgo(session.createdAt)}</span>
            </div>
            <RiskBadge band={band}>
              {(session.verdict ?? "caution").toUpperCase()}
            </RiskBadge>
          </div>
          <div className="mt-4">
            <RiskMeter score={session.score ?? 0} band={band} />
          </div>
        </div>

        {/* Summary */}
        {bullets.length > 0 && (
          <div className="border-b border-line p-5">
            <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-faint">
              Summary
            </h2>
            <ul className="space-y-2">
              {bullets.map((b, i) => (
                <li key={i} className="flex gap-2 text-sm text-ink-soft">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-faint" />
                  {b}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Advice */}
        {session.advice && (
          <div className="flex items-start gap-3 border-b border-line p-5">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-ink-soft" strokeWidth={1.75} />
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-faint">
                What to do
              </p>
              <p className="mt-1 text-sm text-ink-soft">{session.advice}</p>
            </div>
          </div>
        )}

        {/* Detections */}
        {detections.length > 0 && (
          <div className="border-b border-line p-5">
            <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-faint">
              Tactics detected
            </h2>
            <ul className="space-y-3">
              {detections.map((d) => {
                const Icon = d.severity >= 4 ? ShieldX : ShieldAlert;
                const tone =
                  d.severity >= 4
                    ? "bg-danger-bg text-danger"
                    : d.severity === 3
                      ? "bg-caution-bg text-caution"
                      : "bg-surface-muted text-ink-soft";
                return (
                  <li key={d.id} className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${tone}`}
                    >
                      <Icon className="size-4" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">{d.tactic}</p>
                      {d.quote ? (
                        <p className="mt-0.5 flex items-start gap-1.5 text-sm italic text-muted-foreground">
                          <Quote className="mt-0.5 size-3.5 shrink-0 text-faint" />
                          {d.quote}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Raw transcript */}
        <div className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-faint">
            <FileText className="size-3.5" strokeWidth={1.75} />
            Raw transcript
          </h2>
          <p className="whitespace-pre-wrap rounded-lg bg-surface-muted p-4 text-sm leading-relaxed text-ink-soft">
            {session.transcript || "No transcript was captured."}
          </p>
        </div>
      </Card>
    </Container>
  );
}
