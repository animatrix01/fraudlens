"use client";

import { useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import jsQR from "jsqr";
import { Card } from "@/components/ui/card";
import { RiskBadge, RiskMeter } from "@/components/primitives";
import { analyzeInput, type AnalyzeResponse } from "@/app/analyze/actions";
import { scanImage, scanAudio } from "@/app/scan/actions";
import type { ImageScanResult, AudioScanResult } from "@/lib/gemini";
import { cn, riskBand, riskLabel, type RiskBand } from "@/lib/utils";
import {
  QrCode,
  ImageIcon,
  AudioLines,
  FileText,
  Quote,
  Lightbulb,
  ScanFace,
  Sparkles,
  UploadCloud,
  Loader2,
} from "lucide-react";

/* ------------------------------------------------------------ helpers */

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve((fr.result as string).split(",")[1] ?? "");
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
}

async function decodeQr(blob: Blob): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(data.data, data.width, data.height)?.data ?? null;
  } catch {
    return null;
  }
}

type QrInfo = { payload: string; band: RiskBand; label: string } | null;
type ScanResult =
  | { kind: "image"; image: ImageScanResult; qr: QrInfo }
  | { kind: "audio"; audio: AudioScanResult };

/* ------------------------------------------------------------ dropzone */

const TYPES = [
  { icon: QrCode, label: "UPI QR" },
  { icon: ImageIcon, label: "Screenshot" },
  { icon: AudioLines, label: "Recording" },
];

function Dropzone({
  onFile,
  pending,
}: {
  onFile: (file: File) => void;
  pending: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => !pending && inputRef.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !pending)
          inputRef.current?.click();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
      className={cn(
        "flex min-h-72 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 bg-surface p-8 text-center shadow-pop transition-all",
        drag
          ? "-translate-x-0.5 -translate-y-0.5 border-brand bg-brand-bg shadow-pop-lg"
          : "border-line hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-pop-lg",
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*,audio/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
      <span className="flex size-16 items-center justify-center rounded-2xl bg-brand text-white shadow-pop-sm">
        {pending ? (
          <Loader2 className="size-7 animate-spin" />
        ) : (
          <UploadCloud className="size-7" strokeWidth={2} />
        )}
      </span>
      <p className="mt-5 text-base font-bold text-ink">
        {pending ? "Reading…" : "Drop a QR, screenshot, or recording"}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        or click to browse · image or audio · up to 12 MB
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {TYPES.map((t) => (
          <span
            key={t.label}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1 text-xs font-medium text-ink-soft"
          >
            <t.icon className="size-3.5 text-brand" strokeWidth={2} />
            {t.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- main */

export function Scan() {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setPending(true);
    setResult(null);
    setError(null);
    try {
      const mime = file.type;
      const base64 = await blobToBase64(file);

      if (mime.startsWith("image/")) {
        let qr: QrInfo = null;
        const payload = await decodeQr(file);
        if (payload) {
          const a: AnalyzeResponse = await analyzeInput(payload);
          qr = a.ok
            ? { payload, band: a.result.band, label: riskLabel(a.result.band) }
            : { payload, band: "caution", label: "Unchecked" };
        }
        const res = await scanImage(base64, mime);
        if (!res.ok) setError(res.error);
        else setResult({ kind: "image", image: res.result, qr });
      } else if (mime.startsWith("audio/")) {
        const res = await scanAudio(base64, mime);
        if (!res.ok) setError(res.error);
        else setResult({ kind: "audio", audio: res.result });
      } else {
        setError("Unsupported file. Upload an image or an audio clip.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scan failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <Dropzone onFile={handleFile} pending={pending} />

      <AnimatePresence mode="wait">
        {pending ? (
          <Reveal key="loading">
            <Card className="flex items-center gap-3 p-5 text-sm text-muted-foreground">
              <Sparkles className="size-4 animate-pulse text-ink-soft" />
              Reading the upload with Gemini…
            </Card>
          </Reveal>
        ) : error ? (
          <Reveal key="error">
            <Card className="p-5 text-sm text-danger">{error}</Card>
          </Reveal>
        ) : result?.kind === "image" ? (
          <Reveal key="image">
            <ImageResult result={result.image} qr={result.qr} />
          </Reveal>
        ) : result?.kind === "audio" ? (
          <Reveal key="audio">
            <AudioResult result={result.audio} />
          </Reveal>
        ) : (
          <Reveal key="empty">
            <EmptyState />
          </Reveal>
        )}
      </AnimatePresence>
    </div>
  );
}

function Reveal({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

function EmptyState() {
  return (
    <Card className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="flex size-11 items-center justify-center rounded-xl bg-surface-muted text-faint">
        <ScanFace className="size-5" strokeWidth={1.6} />
      </span>
      <p className="mt-4 text-sm font-medium text-ink">Nothing scanned yet</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        A QR code is decoded and checked against the database; screenshots are
        read with OCR; audio is transcribed and assessed for scam tactics and
        synthetic voice.
      </p>
    </Card>
  );
}

/* ----------------------------------------------------------- results */

function VerdictHeader({
  score,
  category,
}: {
  score: number;
  category: string;
}) {
  const band = riskBand(score);
  return (
    <div className="border-b border-line p-5">
      <div className="flex items-center justify-between">
        <RiskBadge band={band}>{riskLabel(band)}</RiskBadge>
        <span className="text-sm text-muted-foreground">{category}</span>
      </div>
      <div className="mt-4">
        <RiskMeter score={score} band={band} />
      </div>
    </div>
  );
}

function AdviceBlock({ advice }: { advice: string }) {
  return (
    <div className="p-5">
      <div className="flex items-start gap-3 rounded-lg bg-surface-muted p-4">
        <Lightbulb className="mt-0.5 size-4 shrink-0 text-ink-soft" strokeWidth={1.75} />
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-faint">
            What to do
          </p>
          <p className="mt-1 text-sm text-ink-soft">{advice}</p>
        </div>
      </div>
    </div>
  );
}

function AuthenticityRow({
  flagged,
  confidence,
  note,
  label,
}: {
  flagged: boolean;
  confidence: number;
  note: string;
  label: string;
}) {
  const pct = Math.round(confidence * 100);
  return (
    <div className="flex items-start gap-3 border-b border-line p-5">
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
          flagged ? "bg-danger-bg text-danger" : "bg-safe-bg text-safe",
        )}
      >
        <ScanFace className="size-4" strokeWidth={1.75} />
      </span>
      <div>
        <p className="text-sm font-medium text-ink">
          {flagged ? `${label} — likely AI-generated` : `${label} — looks authentic`}
          <span className="ml-2 font-mono text-xs text-faint">{pct}% conf.</span>
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>
      </div>
    </div>
  );
}

function ImageResult({ result, qr }: { result: ImageScanResult; qr: QrInfo }) {
  const score = Math.round(result.scamProbability * 100);
  return (
    <Card className="overflow-hidden">
      <VerdictHeader score={score} category={result.category} />

      {qr && (
        <div className="flex items-center gap-3 border-b border-line p-5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-soft">
            <QrCode className="size-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-faint">
              QR decodes to
            </p>
            <p className="truncate font-mono text-sm text-ink">{qr.payload}</p>
          </div>
          <RiskBadge band={qr.band}>{qr.label}</RiskBadge>
        </div>
      )}

      <AuthenticityRow
        flagged={result.authenticity.likelyAiGenerated}
        confidence={result.authenticity.confidence}
        note={result.authenticity.note}
        label="Image"
      />

      <div className="border-b border-line p-5">
        <p className="text-[15px] leading-relaxed text-ink-soft">{result.reasoning}</p>
      </div>

      {result.extractedText?.trim() && (
        <div className="border-b border-line p-5">
          <h3 className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-faint">
            <FileText className="size-3.5" strokeWidth={1.75} />
            Text found in image
          </h3>
          <p className="whitespace-pre-wrap rounded-lg bg-surface-muted p-3 text-sm text-ink-soft">
            {result.extractedText}
          </p>
        </div>
      )}

      <AdviceBlock advice={result.advice} />
    </Card>
  );
}

function AudioResult({ result }: { result: AudioScanResult }) {
  const score = Math.round(result.scamProbability * 100);
  return (
    <Card className="overflow-hidden">
      <VerdictHeader score={score} category={result.category} />

      <AuthenticityRow
        flagged={result.voice.likelySynthetic}
        confidence={result.voice.confidence}
        note={result.voice.note}
        label="Voice"
      />

      <div className="border-b border-line p-5">
        <p className="text-[15px] leading-relaxed text-ink-soft">{result.reasoning}</p>
      </div>

      {result.transcript?.trim() && (
        <div className="border-b border-line p-5">
          <h3 className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-faint">
            <Quote className="size-3.5" strokeWidth={1.75} />
            Transcript
          </h3>
          <p className="whitespace-pre-wrap rounded-lg bg-surface-muted p-3 text-sm italic text-ink-soft">
            {result.transcript}
          </p>
        </div>
      )}

      <AdviceBlock advice={result.advice} />
    </Card>
  );
}
