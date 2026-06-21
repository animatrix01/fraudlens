"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RiskMeter } from "@/components/primitives";
import { VoiceOrb } from "@/components/voice-orb";
import { suspicionLevel, SUSPICION_LABEL } from "@/lib/detector";
import { cn, riskBand, type RiskBand } from "@/lib/utils";
import type { Detection, GuardEvent } from "@/lib/guard-types";
import { toast } from "sonner";
import {
  Mic,
  MonitorSpeaker,
  Square,
  ShieldAlert,
  ShieldX,
  ShieldCheck,
  Radio,
  PhoneCall,
  RotateCcw,
  Info,
  MessageSquare,
} from "lucide-react";

const WS_URL =
  process.env.NEXT_PUBLIC_GUARD_WS_URL || "ws://localhost:3030/listen";
const TARGET_RATE = 16000;

type Status = "idle" | "connecting" | "listening" | "ended" | "error";
type Summary = Extract<GuardEvent, { type: "summary" }>;

function floatToPcm16(input: Float32Array, inRate: number): ArrayBuffer {
  const ratio = inRate / TARGET_RATE;
  const length = Math.round(input.length / ratio);
  const out = new Int16Array(length);
  for (let i = 0; i < length; i++) {
    const s = Math.max(-1, Math.min(1, input[Math.round(i * ratio)] || 0));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out.buffer;
}

export function Guard() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [detections, setDetections] = useState<Detection[]>([]);
  const [risk, setRisk] = useState<{
    score: number;
    band: RiskBand;
    level: number;
  }>({
    score: 0,
    band: "safe",
    level: 1,
  });
  const [summary, setSummary] = useState<Summary | null>(null);
  const [notify, setNotify] = useState("");
  const notifyRef = useRef("");
  useEffect(() => {
    notifyRef.current = notify;
  }, [notify]);

  const wsRef = useRef<WebSocket | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const procRef = useRef<ScriptProcessorNode | null>(null);

  const teardownAudio = useCallback(() => {
    procRef.current?.disconnect();
    procRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(
    async (kind: "mic" | "tab") => {
      setError("");
      setSummary(null);
      setDetections([]);
      setTranscript("");
    setInterim("");
      setRisk({ score: 0, band: "safe", level: 1 });
      setStatus("connecting");

      let stream: MediaStream;
      try {
        stream =
          kind === "mic"
            ? await navigator.mediaDevices.getUserMedia({
                audio: { channelCount: 1, echoCancellation: true },
              })
            : await navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: true,
              });
      } catch {
        setStatus("error");
        setError("Permission denied or no audio source selected.");
        return;
      }

      if (stream.getAudioTracks().length === 0) {
        stream.getTracks().forEach((t) => t.stop());
        setStatus("error");
        setError(
          "No audio was shared. When sharing a tab, tick “Share tab audio”.",
        );
        return;
      }
      streamRef.current = stream;

      const ws = new WebSocket(WS_URL);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "start",
            sampleRate: TARGET_RATE,
            notify: notifyRef.current.trim() || undefined,
          }),
        );
        const ctx = new AudioContext();
        ctxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const proc = ctx.createScriptProcessor(4096, 1, 1);
        procRef.current = proc;
        proc.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const pcm = floatToPcm16(e.inputBuffer.getChannelData(0), ctx.sampleRate);
          ws.send(pcm);
        };
        const sink = ctx.createGain();
        sink.gain.value = 0; // avoid feedback; ScriptProcessor needs a destination
        source.connect(proc);
        proc.connect(sink);
        sink.connect(ctx.destination);
        setStatus("listening");
      };

      ws.onmessage = (evt) => {
        const data = JSON.parse(evt.data as string) as GuardEvent;
        switch (data.type) {
          case "caption":
            if (data.final) {
              setTranscript((p) => (p ? p + " " : "") + data.text);
              setInterim("");
            } else {
              setInterim(data.text);
            }
            break;
          case "detection":
            setDetections((prev) => [...prev, data.detection]);
            break;
          case "risk":
            setRisk({ score: data.score, band: data.band, level: data.level });
            break;
          case "summary":
            setSummary(data);
            setStatus("ended");
            teardownAudio();
            break;
          case "alert":
            toast.success("SMS alert sent", { description: data.message });
            break;
          case "error":
            setError(data.message);
            break;
        }
      };

      ws.onerror = () => {
        setStatus("error");
        setError(
          "Could not reach the guard server. Run it with: npm run guard-server",
        );
        teardownAudio();
      };
    },
    [teardownAudio],
  );

  const stop = useCallback(() => {
    procRef.current?.disconnect();
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "stop" }));
    }
    // keep the socket open briefly to receive the summary
    setStatus("ended");
    streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  const reset = useCallback(() => {
    wsRef.current?.close();
    teardownAudio();
    setStatus("idle");
    setError("");
    setDetections([]);
    setTranscript("");
    setInterim("");
    setSummary(null);
    setRisk({ score: 0, band: "safe", level: 1 });
  }, [teardownAudio]);

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      {/* Control + live status */}
      <div className="lg:col-span-2 space-y-4">
        <Card className="p-5">
          <StatusRow status={status} />

          {status === "idle" || status === "error" ? (
            <div className="mt-5 space-y-3">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MessageSquare className="size-3.5" strokeWidth={1.75} />
                  Get live SMS alerts on your phone{" "}
                  <span className="text-faint">(optional)</span>
                </label>
                <Input
                  value={notify}
                  onChange={(e) => setNotify(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="h-9"
                />
              </div>
              <Button className="w-full px-4" onClick={() => start("tab")}>
                <MonitorSpeaker className="size-4" strokeWidth={1.75} />
                Guard a call tab
              </Button>
              <Button
                variant="secondary"
                className="w-full px-4"
                onClick={() => start("mic")}
              >
                <Mic className="size-4" strokeWidth={1.75} />
                Use microphone
              </Button>
              {error ? (
                <p className="text-sm text-danger">{error}</p>
              ) : (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Share a browser tab with a live call (WhatsApp / Meet), or use
                  your mic with the phone on speaker. Audio is transcribed live.
                </p>
              )}
            </div>
          ) : null}

          {status === "connecting" ? (
            <p className="mt-5 text-sm text-muted-foreground">Connecting to guard…</p>
          ) : null}

          {status === "listening" ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-lg bg-surface-muted p-3">
                <p className="text-xs font-medium uppercase tracking-wider text-faint">
                  Live transcript
                </p>
                <div className="mt-1.5 max-h-44 overflow-y-auto text-sm leading-relaxed text-ink-soft">
                  {transcript || interim ? (
                    <p className="whitespace-pre-wrap">
                      {transcript}{" "}
                      <span className="text-muted-foreground">{interim}</span>
                    </p>
                  ) : (
                    <span className="text-muted-foreground">Listening…</span>
                  )}
                </div>
              </div>
              <Button
                variant="secondary"
                className="w-full px-4"
                onClick={stop}
              >
                <Square className="size-3.5" strokeWidth={2} />
                End & summarise
              </Button>
            </div>
          ) : null}

          {status === "ended" ? (
            <div className="mt-5">
              <Button variant="secondary" className="w-full px-4" onClick={reset}>
                <RotateCcw className="size-4" strokeWidth={1.75} />
                Start again
              </Button>
            </div>
          ) : null}
        </Card>

        {(status === "listening" || status === "ended") &&
          (() => {
            const score = summary ? summary.score : risk.score;
            const band = summary ? riskBand(score) : risk.band;
            const level = summary ? suspicionLevel(score) : risk.level;
            const dot =
              band === "danger"
                ? "bg-danger"
                : band === "caution"
                  ? "bg-caution"
                  : "bg-safe";
            return (
              <Card className="p-5">
                <div className="mb-5 flex justify-center">
                  <VoiceOrb state={band} size="sm" />
                </div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-faint">
                    Suspicion
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <span
                          key={i}
                          className={cn(
                            "size-2 rounded-full",
                            i <= level ? dot : "bg-surface-muted",
                          )}
                        />
                      ))}
                    </span>
                    <span className="text-sm font-medium text-ink">
                      {level}/5 · {SUSPICION_LABEL[level]}
                    </span>
                  </span>
                </div>
                <RiskMeter score={score} band={band} />
              </Card>
            );
          })()}

        <TwilioNote />
      </div>

      {/* Detections / summary */}
      <div className="lg:col-span-3">
        {summary ? (
          <SummaryCard summary={summary} detections={detections} />
        ) : (
          <DetectionsPanel status={status} detections={detections} />
        )}
      </div>
    </div>
  );
}

function StatusRow({ status }: { status: Status }) {
  const live = status === "listening";
  return (
    <div className="flex items-center gap-2">
      <span
        className={cn(
          "flex size-2 rounded-full",
          live ? "animate-pulse bg-danger" : status === "ended" ? "bg-safe" : "bg-faint",
        )}
      />
      <span className="text-sm font-medium text-ink">
        {status === "listening"
          ? "Guarding — live"
          : status === "ended"
            ? "Call ended"
            : status === "connecting"
              ? "Connecting"
              : status === "error"
                ? "Not connected"
                : "Ready to guard"}
      </span>
      {live ? (
        <Radio className="ml-auto size-4 text-danger" strokeWidth={1.75} />
      ) : null}
    </div>
  );
}

function DetectionsPanel({
  status,
  detections,
}: {
  status: Status;
  detections: Detection[];
}) {
  if (detections.length === 0) {
    return (
      <Card className="flex h-full min-h-72 flex-col items-center justify-center p-10 text-center">
        <span className="flex size-11 items-center justify-center rounded-xl bg-surface-muted text-faint">
          <ShieldCheck className="size-5" strokeWidth={1.6} />
        </span>
        <p className="mt-4 text-sm font-medium text-ink">
          {status === "listening" ? "No red flags yet" : "No warnings"}
        </p>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">
          {status === "listening"
            ? "Warnings will appear here the moment a scam tactic is detected."
            : "Start guarding a call to see live warnings."}
        </p>
      </Card>
    );
  }
  return (
    <Card className="divide-y divide-line overflow-hidden">
      {detections.map((d, i) => (
        <DetectionRow key={i} detection={d} />
      ))}
    </Card>
  );
}

function DetectionRow({ detection: d }: { detection: Detection }) {
  const tone =
    d.severity >= 4 ? "danger" : d.severity === 3 ? "caution" : "neutral";
  const Icon = tone === "danger" ? ShieldX : ShieldAlert;
  return (
    <div className="flex items-start gap-3 p-4">
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
          tone === "danger"
            ? "bg-danger-bg text-danger"
            : tone === "caution"
              ? "bg-caution-bg text-caution"
              : "bg-surface-muted text-ink-soft",
        )}
      >
        <Icon className="size-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-ink">{d.tactic}</p>
          <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-faint">
            {d.source === "ai" ? "AI" : "rule"}
          </span>
        </div>
        {d.quote ? (
          <p className="mt-0.5 text-sm italic text-muted-foreground">“{d.quote}”</p>
        ) : null}
        <p className="mt-1 text-sm text-ink-soft">{d.advice}</p>
      </div>
    </div>
  );
}

function SummaryCard({
  summary,
  detections,
}: {
  summary: Summary;
  detections: Detection[];
}) {
  const band = riskBand(summary.score);
  const Icon =
    band === "danger" ? ShieldX : band === "caution" ? ShieldAlert : ShieldCheck;
  const tone =
    band === "danger"
      ? "text-danger"
      : band === "caution"
        ? "text-caution"
        : "text-safe";
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line p-5">
        <div className="flex items-center gap-2">
          <Icon className={cn("size-5", tone)} strokeWidth={1.75} />
          <span className={cn("text-sm font-semibold uppercase tracking-wide", tone)}>
            {summary.verdict}
          </span>
          <span className="ml-auto font-mono text-sm tabular-nums text-muted-foreground">
            {summary.score}/100
          </span>
        </div>
        {summary.bullets.length > 0 && (
          <ul className="mt-4 space-y-2">
            {summary.bullets.map((b, i) => (
              <li key={i} className="flex gap-2 text-sm text-ink-soft">
                <span className="mt-2 size-1 shrink-0 rounded-full bg-faint" />
                {b}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex items-start gap-3 p-5">
        <Info className="mt-0.5 size-4 shrink-0 text-ink-soft" strokeWidth={1.75} />
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-faint">
            What to do
          </p>
          <p className="mt-1 text-sm text-ink-soft">{summary.advice}</p>
        </div>
      </div>
      {detections.length > 0 && (
        <div className="border-t border-line px-5 py-3 text-xs text-faint">
          {detections.length} tactic{detections.length === 1 ? "" : "s"} detected
          during the call
        </div>
      )}
    </Card>
  );
}

function TwilioNote() {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-line bg-surface-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
      <PhoneCall className="mt-0.5 size-3.5 shrink-0 text-faint" strokeWidth={1.75} />
      <span>
        Real phone calls connect via Twilio: point your number&apos;s webhook at{" "}
        <code className="font-mono text-ink-soft">/api/voice</code> and the call
        audio streams to the same engine.
      </span>
    </div>
  );
}
