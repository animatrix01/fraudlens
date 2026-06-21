import type { RiskBand } from "@/lib/utils";

export type Detection = {
  tactic: string;
  severity: number; // 1..5
  quote: string;
  advice: string;
  source: "rule" | "ai";
};

/** Events streamed from the guard server to the browser over WebSocket. */
export type GuardEvent =
  | { type: "ready" }
  | { type: "caption"; text: string; final: boolean }
  | { type: "detection"; detection: Detection }
  | { type: "risk"; score: number; band: RiskBand; level: number }
  | {
      type: "summary";
      verdict: "safe" | "caution" | "scam";
      score: number;
      bullets: string[];
      advice: string;
    }
  | { type: "alert"; message: string }
  | { type: "error"; message: string };

/** Control messages the browser sends to the guard server. */
export type GuardClientMessage =
  | { type: "start"; sampleRate: number; from?: string; notify?: string }
  | { type: "stop" };
