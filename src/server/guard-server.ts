/**
 * FraudLens realtime guard server.
 *
 * One WebSocket server, two audio sources feeding the same pipeline:
 *   /listen  — the browser (raw PCM16 from mic / tab capture)
 *   /twilio  — Twilio Media Streams (base64 mu-law from a real phone call)
 *
 * Pipeline:  audio -> Deepgram (STT) -> keyword rules + Gemini -> events
 * Events stream back to the browser as JSON (see lib/guard-types).
 *
 * Run with:  bun run guard-server   (needs DEEPGRAM_API_KEY; GEMINI_API_KEY optional)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { createServer } from "http";
import { WebSocketServer, type WebSocket, type RawData } from "ws";
import { DeepgramClient } from "@deepgram/sdk";
import {
  detectKeywords,
  riskFromDetections,
  detectionKey,
} from "../lib/detector";
import {
  detectTacticsLLM,
  summarizeCall,
  composeAlertSms,
  composeFinalSms,
  geminiAvailable,
  FALLBACK_ALERT_SMS,
} from "../lib/gemini";
import { saveGuardSession } from "../lib/guard-store";
import { sendSms, smsConfigured } from "../lib/notify";
import type {
  GuardEvent,
  GuardClientMessage,
  Detection,
} from "../lib/guard-types";

// Hosts like Render/Fly inject PORT; fall back to GUARD_WS_PORT locally.
const PORT = Number(process.env.PORT || process.env.GUARD_WS_PORT || 3030);
const DG_KEY = process.env.DEEPGRAM_API_KEY;
// nova-3 + "multi" understands English, Hindi, and Hinglish code-switching.
const DG_MODEL = process.env.DEEPGRAM_MODEL || "nova-3";
const DG_LANG = process.env.DEEPGRAM_LANGUAGE || "multi";

function handleConnection(ws: WebSocket, mode: "browser" | "twilio") {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let dg: any = null;
  let dgReady = false;
  const pending: (ArrayBufferView | ArrayBuffer)[] = [];
  let transcript = "";
  const detections: Detection[] = [];
  const seen = new Set<string>();
  let llmTimer: ReturnType<typeof setTimeout> | null = null;
  let finished = false;
  let fromNumber: string | null = null;
  let callSid: string | null = null;
  let notifyTo: string | null = null;
  let alertCount = 0;
  const MAX_ALERTS = 5;

  const send = (ev: GuardEvent) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(ev));
  };

  const pushAudio = (chunk: ArrayBufferView | ArrayBuffer) => {
    if (dg && dgReady) dg.sendMedia(chunk);
    else if (pending.length < 200) pending.push(chunk); // small buffer until STT opens
  };

  // Real-time SMS: one text per NEW severe red flag (deduped, capped), to the
  // user's own phone — so alerts arrive during the call as things happen.
  const sendAlert = (severe: Detection[], level: number) => {
    if (!notifyTo || !smsConfigured() || alertCount >= MAX_ALERTS) return;
    alertCount++;
    const to = notifyTo;
    const ctx = transcript;
    const tactics = severe.map((d) => ({ tactic: d.tactic, quote: d.quote }));
    void (async () => {
      let body = FALLBACK_ALERT_SMS;
      if (geminiAvailable()) {
        try {
          body = await composeAlertSms({ level, tactics, context: ctx });
        } catch {
          /* use fallback */
        }
      }
      const ok = await sendSms(to, body);
      if (ok) send({ type: "alert", message: `SMS sent to ${to}` });
    })();
  };

  const addDetections = (list: Detection[]) => {
    const newly: Detection[] = [];
    for (const d of list) {
      const key = detectionKey(d);
      if (seen.has(key)) continue;
      seen.add(key);
      detections.push(d);
      newly.push(d);
      send({ type: "detection", detection: d });
    }
    if (newly.length) {
      const { score, band, level } = riskFromDetections(detections);
      send({ type: "risk", score, band, level });
      const severe = newly.filter((d) => d.severity >= 4);
      if (severe.length) sendAlert(severe, level);
    }
  };

  const scheduleLLM = () => {
    if (!geminiAvailable()) return;
    if (llmTimer) clearTimeout(llmTimer);
    llmTimer = setTimeout(async () => {
      try {
        addDetections(await detectTacticsLLM(transcript, [...seen]));
      } catch {
        // transient model error — keyword layer still covers us
      }
    }, 2500);
  };

  const startDeepgram = async (encoding: string, sampleRate: number) => {
    if (!DG_KEY) {
      send({ type: "error", message: "DEEPGRAM_API_KEY is not set on the guard server." });
      return;
    }
    const client = new DeepgramClient({ apiKey: DG_KEY });
    dg = await client.listen.v1.connect({
      model: DG_MODEL,
      language: DG_LANG,
      encoding,
      sample_rate: sampleRate,
      smart_format: "true",
      interim_results: "true",
      Authorization: `Token ${DG_KEY}`,
    });

    dg.on("open", () => {
      dgReady = true;
      send({ type: "ready" });
      for (const chunk of pending) dg.sendMedia(chunk);
      pending.length = 0;
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dg.on("message", (data: any) => {
      if (data?.type !== "Results") return;
      const text: string = data.channel?.alternatives?.[0]?.transcript ?? "";
      if (!text) return;
      const isFinal = Boolean(data.is_final || data.speech_final);
      send({ type: "caption", text, final: isFinal });
      if (isFinal) {
        transcript += (transcript ? " " : "") + text;
        addDetections(detectKeywords(text));
        scheduleLLM();
      }
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dg.on("error", (err: any) =>
      send({ type: "error", message: String(err?.message ?? err) }),
    );

    // Deepgram defaults binaryType to "blob"; Bun's ws only allows
    // arraybuffer/nodebuffer. Set it before the socket opens.
    try {
      dg.socket.binaryType = "arraybuffer";
    } catch {
      /* ignore */
    }
    dg.connect();
    try {
      await dg.waitForOpen();
    } catch {
      send({ type: "error", message: "Could not open the Deepgram connection." });
    }
  };

  const finish = async () => {
    if (finished) return;
    finished = true;
    if (llmTimer) clearTimeout(llmTimer);
    try {
      dg?.close();
    } catch {
      /* ignore */
    }
    if (!transcript.trim()) return;

    let summary: {
      verdict: "safe" | "caution" | "scam";
      score: number;
      bullets: string[];
      advice: string;
    } | null = null;

    if (geminiAvailable()) {
      try {
        summary = await summarizeCall(transcript);
      } catch {
        /* fall through to deterministic summary */
      }
    }
    if (!summary) {
      const { score, band } = riskFromDetections(detections);
      summary = {
        verdict: band === "danger" ? "scam" : band === "caution" ? "caution" : "safe",
        score,
        bullets: detections.slice(0, 4).map((d) => `${d.tactic}: “${d.quote}”`),
        advice:
          detections[0]?.advice ?? "No major red flags detected, but stay cautious.",
      };
    }

    send({ type: "summary", ...summary });
    await saveGuardSession({
      source: mode,
      fromNumber,
      callSid,
      transcript,
      verdict: summary.verdict,
      score: summary.score,
      bullets: summary.bullets,
      advice: summary.advice,
      detections,
    });

    // Closing SMS: an "all clear" if safe, or a recap if it was risky.
    if (notifyTo && smsConfigured()) {
      const to = notifyTo;
      const s = summary;
      const ctx = transcript;
      void (async () => {
        const ok = await sendSms(to, await composeFinalSms({ ...s, context: ctx }));
        if (ok) send({ type: "alert", message: `Summary SMS sent to ${to}` });
      })();
    }
  };

  ws.on("message", (raw: RawData, isBinary: boolean) => {
    if (mode === "browser") {
      if (isBinary) {
        pushAudio(raw as Buffer);
        return;
      }
      try {
        const msg = JSON.parse(raw.toString()) as GuardClientMessage;
        if (msg.type === "start") {
          fromNumber = msg.from ?? null;
          notifyTo = msg.notify?.trim() || process.env.GUARDIAN_PHONE || null;
          void startDeepgram("linear16", msg.sampleRate || 16000);
        } else if (msg.type === "stop") void finish();
      } catch {
        /* ignore malformed control frame */
      }
      return;
    }

    // Twilio Media Streams: JSON text frames
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const msg = JSON.parse(raw.toString()) as any;
      if (msg.event === "start") {
        callSid = msg.start?.callSid ?? null;
        fromNumber = msg.start?.customParameters?.from ?? null;
        notifyTo = process.env.GUARDIAN_PHONE || null;
        void startDeepgram("mulaw", 8000);
      } else if (msg.event === "media")
        pushAudio(Buffer.from(msg.media.payload, "base64"));
      else if (msg.event === "stop") void finish();
    } catch {
      /* ignore */
    }
  });

  ws.on("close", () => {
    if (llmTimer) clearTimeout(llmTimer);
    try {
      dg?.close();
    } catch {
      /* ignore */
    }
  });
}

// Plain HTTP for health checks (Render/Fly ping the port); WS upgrades on top.
const httpServer = createServer((req, res) => {
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("FraudLens guard server: ok");
});

const wss = new WebSocketServer({ server: httpServer });

wss.on("connection", (ws, req) => {
  const path = (req.url || "").split("?")[0];
  handleConnection(ws, path.includes("twilio") ? "twilio" : "browser");
});

httpServer.listen(PORT, () => {
  console.log(
    `[guard-server] listening on :${PORT}  (/listen browser · /twilio media streams)\n` +
      `  Deepgram: ${DG_KEY ? "configured" : "MISSING"} · ` +
      `Gemini: ${geminiAvailable() ? "configured" : "missing (keyword rules only)"}`,
  );
});
