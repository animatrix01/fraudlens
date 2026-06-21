"use client";

import { useState, useTransition } from "react";
import {
  analyzeInput,
  reportFromAnalyzer,
  type AnalyzeResponse,
} from "@/app/analyze/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { RiskBadge, RiskMeter } from "@/components/primitives";
import { riskLabel } from "@/lib/utils";
import { toast } from "sonner";
import {
  ScanSearch,
  TriangleAlert,
  Quote,
  Lightbulb,
  Flag,
  Plus,
  Database,
  Loader2,
} from "lucide-react";

const EXAMPLES = [
  {
    label: "Fake KYC SMS",
    text: "Dear Customer, Your SBI KYC has expired. Account will be blocked in 24 hours. Click http://sbi-kyc-update.in/verify to update immediately. -SBI Team",
  },
  { label: "A UPI ID", text: "sbi-kyc@oksbi" },
  {
    label: "Lottery message",
    text: "Congratulations! You have WON Rs 25,00,000 in KBC lucky draw. To claim your prize pay a small processing fee to kbc-lottery@ybl now.",
  },
];

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

export function Analyzer() {
  const [input, setInput] = useState("");
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [pending, startTransition] = useTransition();
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);

  function run(text: string) {
    if (!text.trim()) return;
    setResponse(null);
    setReported(false);
    startTransition(async () => {
      const res = await analyzeInput(text);
      setResponse(res);
    });
  }

  function report() {
    if (!response?.ok || !response.target) return;
    setReporting(true);
    const { target, result } = response;
    startTransition(async () => {
      const res = await reportFromAnalyzer({
        kind: target.kind,
        value: target.value,
        category: slug(result.category),
        evidence: input.slice(0, 500),
      });
      setReporting(false);
      if (res.ok) {
        setReported(true);
        toast.success("Reported to the community", {
          description: "This will help protect the next person.",
        });
      } else {
        toast.error("Could not save report", { description: res.error });
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      {/* Input */}
      <div className="lg:col-span-2">
        <Card className="p-4">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste a message, link, UPI ID, or phone number..."
            className="min-h-44 resize-none border-0 bg-transparent p-1 text-[15px] shadow-none focus-visible:ring-0"
          />
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
            <span className="text-xs text-faint">{input.length}/4000</span>
            <Button
              size="lg"
              className="px-4"
              disabled={pending || !input.trim()}
              onClick={() => run(input)}
            >
              {pending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ScanSearch className="size-4" strokeWidth={1.75} />
              )}
              Analyze
            </Button>
          </div>
        </Card>

        <div className="mt-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-faint">
            Try an example
          </p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                onClick={() => {
                  setInput(ex.text);
                  run(ex.text);
                }}
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink-soft transition-colors hover:bg-surface-muted"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Result */}
      <div className="lg:col-span-3">
        {!response && !pending ? (
          <EmptyState />
        ) : pending ? (
          <LoadingState />
        ) : response && !response.ok ? (
          <ErrorState message={response.error} />
        ) : response && response.ok ? (
          <Result
            response={response}
            onReport={report}
            reporting={reporting}
            reported={reported}
          />
        ) : null}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <Card className="flex h-full min-h-72 flex-col items-center justify-center p-10 text-center">
      <span className="flex size-11 items-center justify-center rounded-xl bg-surface-muted text-faint">
        <ScanSearch className="size-5" strokeWidth={1.6} />
      </span>
      <p className="mt-4 text-sm font-medium text-ink">No analysis yet</p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        Paste anything suspicious and we&apos;ll read it like a fraud analyst —
        with the exact reasons.
      </p>
    </Card>
  );
}

function LoadingState() {
  return (
    <Card className="flex h-full min-h-72 flex-col items-center justify-center gap-3 p-10 text-center">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Reading the signals...</p>
    </Card>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <Card className="flex h-full min-h-72 flex-col items-center justify-center p-10 text-center">
      <span className="flex size-11 items-center justify-center rounded-xl bg-caution-bg text-caution">
        <TriangleAlert className="size-5" strokeWidth={1.75} />
      </span>
      <p className="mt-4 text-sm font-medium text-ink">Couldn&apos;t analyze</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>
    </Card>
  );
}

function Result({
  response,
  onReport,
  reporting,
  reported,
}: {
  response: Extract<AnalyzeResponse, { ok: true }>;
  onReport: () => void;
  reporting: boolean;
  reported: boolean;
}) {
  const { result, reputation, target } = response;

  return (
    <Card className="overflow-hidden">
      {/* Verdict header */}
      <div className="border-b border-line p-5">
        <div className="flex items-center justify-between">
          <RiskBadge band={result.band}>{riskLabel(result.band)}</RiskBadge>
          <span className="text-sm text-muted-foreground">{result.category}</span>
        </div>
        <div className="mt-4">
          <RiskMeter score={result.score} band={result.band} />
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
          {result.reasoning}
        </p>
      </div>

      {/* Signals */}
      {result.signals.length > 0 && (
        <div className="border-b border-line p-5">
          <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-faint">
            Why
          </h3>
          <ul className="space-y-3">
            {result.signals.map((s, i) => (
              <li key={i} className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-ink">{s.label}</p>
                  <p className="text-sm text-muted-foreground">{s.detail}</p>
                </div>
                <span className="mt-0.5 shrink-0 rounded-md bg-surface-muted px-1.5 py-0.5 font-mono text-xs tabular-nums text-ink-soft">
                  +{s.impact}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Tactics with quotes */}
      {result.tactics.length > 0 && (
        <div className="border-b border-line p-5">
          <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-faint">
            Tactics found
          </h3>
          <ul className="space-y-3">
            {result.tactics.map((t, i) => (
              <li key={i}>
                <p className="text-sm font-medium text-ink">
                  {t.name.replace(/_/g, " ")}
                </p>
                <p className="mt-1 flex items-start gap-1.5 text-sm italic text-muted-foreground">
                  <Quote className="mt-0.5 size-3.5 shrink-0 text-faint" />
                  {t.quote}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Reputation */}
      {reputation && (
        <div className="flex items-center gap-2 border-b border-line bg-surface-muted/50 px-5 py-3 text-sm text-ink-soft">
          <Database className="size-4 text-muted-foreground" strokeWidth={1.75} />
          Found in the community database — reported {reputation.reportCount}{" "}
          time{reputation.reportCount === 1 ? "" : "s"}
          {reputation.recentCount > 0
            ? `, ${reputation.recentCount} in the last week`
            : ""}
          {reputation.isFlagged ? " · confirmed fraud" : ""}.
        </div>
      )}

      {/* Advice + action */}
      <div className="p-5">
        <div className="flex items-start gap-3 rounded-lg bg-surface-muted p-4">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-ink-soft" strokeWidth={1.75} />
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-faint">
              What to do
            </p>
            <p className="mt-1 text-sm text-ink-soft">{result.advice}</p>
          </div>
        </div>

        {target && result.band !== "safe" && (
          <div className="mt-4">
            {reported ? (
              <Button variant="secondary" size="lg" className="px-4" disabled>
                <Flag className="size-4" strokeWidth={1.75} />
                Reported — thank you
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="lg"
                className="px-4"
                onClick={onReport}
                disabled={reporting}
              >
                {reporting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" strokeWidth={1.75} />
                )}
                Report {target.value} to community
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
