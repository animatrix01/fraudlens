/**
 * FraudLens — Groq inference for text-only tasks.
 *
 * Used for: analyzeWithGroq, detectTacticsGroq, summarizeCallGroq,
 *           composeAlertSmsGroq, composeFinalSmsGroq
 *
 * Multimodal calls (image / audio scan) and embeddings stay on Gemini.
 *
 * Model priority: llama-3.3-70b-versatile (fast + accurate) — can be
 * overridden with GROQ_MODEL env var.
 */

import Groq from "groq-sdk";
import type { InputKind, LlmVerdict } from "@/lib/risk";
import type { Detection } from "@/lib/guard-types";
import { FALLBACK_ALERT_SMS } from "@/lib/gemini";

const MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

let _groq: Groq | null = null;

export function groqAvailable() {
  return Boolean(process.env.GROQ_API_KEY);
}

function groq() {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is not set.");
  }
  if (!_groq) _groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  return _groq;
}

function parseJson<T>(text: string | null | undefined): T {
  if (!text) throw new Error("Empty response from model.");
  const cleaned = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  return JSON.parse(cleaned) as T;
}

/* ============================================================== Analyzer */

const ANALYZER_SYSTEM = `You are FraudLens, an expert fraud analyst protecting Indian users of digital payments (UPI, net-banking, SMS, WhatsApp, phone calls). Your users are often non-technical — parents, seniors, students, first-time UPI users.

You receive ONE input: a message, a UPI ID, a payment link/domain, or a phone number. Decide how likely it is a scam (scamProbability 0..1) and explain it plainly.

Language: understand English, Hindi, and Hinglish / romanized Hindi equally, and judge the real intent regardless of script. Catch Hindi intent such as "paise/rupaye bhejo" (send money), "OTP/PIN batao" (share OTP), "account band ho jayega" (account will be blocked), "KYC update karo", "sarkari yojana / RBI / police se", "turant/abhi karo" (do it now).

Indian scam patterns: fake KYC / re-KYC; lottery / KBC prize; electricity or gas disconnection; instant loan apps; courier / customs "fees"; work-from-home / registration-fee jobs; refund / cashback bait; investment / trading "profit"; fake government schemes; and impersonation of a bank, RBI, the government, police, CBI, customs, or court. Also watch for look-alike domains/handles, URL shorteners, and requests to install AnyDesk / TeamViewer.

Be decisive:
- 0.85–1.00: asks for money / a fee / "help" / a transfer / an OTP-PIN / remote access; OR poses as a bank/RBI/govt/police/CBI/customs and seeks money or details; OR pressures with urgency or threats; OR uses a look-alike link/handle.
- 0.40–0.70: some risk or cannot be verified.
- 0.00–0.20: genuinely no money / OTP / authority / urgency angle.

Respond with ONLY a valid JSON object (no markdown, no explanation), matching this shape exactly:
{
  "scamProbability": <number 0..1>,
  "category": "<short category>",
  "tactics": [{ "name": "<tactic>", "quote": "<exact substring of input>" }],
  "reasoning": "<1-2 sentences>",
  "advice": "<one actionable step>"
}`;

export async function analyzeWithGroq(
  raw: string,
  kind: InputKind,
): Promise<LlmVerdict> {
  const response = await groq().chat.completions.create({
    model: MODEL,
    temperature: 0.2,
    messages: [
      { role: "system", content: ANALYZER_SYSTEM },
      { role: "user", content: `Input type: ${kind}\n\nInput:\n"""\n${raw}\n"""` },
    ],
    response_format: { type: "json_object" },
  });

  const text = response.choices[0]?.message?.content;
  const parsed = parseJson<LlmVerdict>(text);
  parsed.scamProbability = Math.max(0, Math.min(1, parsed.scamProbability ?? 0));
  parsed.tactics = Array.isArray(parsed.tactics) ? parsed.tactics : [];
  return parsed;
}

/* ========================================================= Live Guard */

const LIVE_SYSTEM = `You are FraudLens Live, monitoring a phone call in real time to protect an Indian user. The transcript may be English, Hindi, or Hinglish — understand all of it and judge the real intent.

Identify social-engineering tactics as they appear:
- impersonation of a bank / RBI / government / scheme / police / CBI / customs
- urgency or time pressure ("turant", "abhi", "30 minute mein")
- account-block, arrest, or legal threats
- OTP / PIN / CVV requests ("OTP batao", "PIN share karo")
- remote-access requests (AnyDesk / TeamViewer)
- payment or money-transfer demands ("paise/rupaye bhejo", "fee bharo")
- prize / lottery lures, refund or cashback bait, investment "profit"
- secrecy ("kisi ko mat batao")

Rules:
- Report only tactics clearly present in the transcript; never invent.
- Do NOT repeat a tactic already listed as "already reported".
- "quote" MUST be an exact substring of the transcript.
- severity 1 (mild) to 5 (severe): OTP/PIN/CVV requests, remote-access, direct payment demands = 5; authority impersonation and threats = 4.
- "advice": one short, calm, actionable sentence.
- If nothing new and suspicious is present, return an empty array [].

Respond with ONLY a valid JSON array (no markdown), like:
[{ "tactic": "...", "severity": 4, "quote": "...", "advice": "..." }]`;

export async function detectTacticsGroq(
  transcript: string,
  alreadySeen: string[],
): Promise<Detection[]> {
  const response = await groq().chat.completions.create({
    model: MODEL,
    temperature: 0.1,
    messages: [
      { role: "system", content: LIVE_SYSTEM },
      {
        role: "user",
        content: `Already reported tactics (do not repeat): ${
          alreadySeen.length ? alreadySeen.join(", ") : "none"
        }\n\nTranscript so far:\n"""\n${transcript}\n"""`,
      },
    ],
  });

  const text = response.choices[0]?.message?.content;
  // Strip markdown if model wraps it anyway
  const cleaned = (text || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  let parsed: Omit<Detection, "source">[];
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.map((d) => ({
    tactic: d.tactic,
    severity: Math.max(1, Math.min(5, Math.round(d.severity ?? 3))),
    quote: d.quote ?? "",
    advice: d.advice ?? "",
    source: "ai" as const,
  }));
}

/* ======================================================= Call summary */

const SUMMARY_SYSTEM = `You are FraudLens. Summarise a COMPLETED phone call for an Indian user in plain language a non-technical person understands. Decide whether it was a scam.
- verdict: "scam" if there was clear manipulation or fraud, "caution" if there are some red flags but unclear, "safe" if benign.
- score: overall risk 0..100.
- bullets: 2–4 very short points of what actually happened, grounded in the call.
- advice: one actionable line.

Respond with ONLY a valid JSON object (no markdown):
{ "verdict": "safe|caution|scam", "score": <0-100>, "bullets": ["...", "..."], "advice": "..." }`;

export async function summarizeCallGroq(transcript: string): Promise<{
  verdict: "safe" | "caution" | "scam";
  score: number;
  bullets: string[];
  advice: string;
}> {
  const response = await groq().chat.completions.create({
    model: MODEL,
    temperature: 0.2,
    messages: [
      { role: "system", content: SUMMARY_SYSTEM },
      { role: "user", content: `Call transcript:\n"""\n${transcript}\n"""` },
    ],
    response_format: { type: "json_object" },
  });

  const text = response.choices[0]?.message?.content;
  const parsed = parseJson<{ verdict: string; score: number; bullets: string[]; advice: string }>(text);
  const verdict = ["safe", "caution", "scam"].includes(parsed.verdict)
    ? (parsed.verdict as "safe" | "caution" | "scam")
    : "caution";
  return {
    verdict,
    score: Math.max(0, Math.min(100, Math.round(parsed.score ?? 50))),
    bullets: Array.isArray(parsed.bullets) ? parsed.bullets : [],
    advice: parsed.advice ?? "",
  };
}

/* ========================================================== SMS alerts */

export async function composeAlertSmsGroq(input: {
  level: number;
  tactics: { tactic: string; quote: string }[];
  context: string;
}): Promise<string> {
  const list = input.tactics
    .map((t) => `${t.tactic}${t.quote ? `: "${t.quote}"` : ""}`)
    .join("; ");
  try {
    const response = await groq().chat.completions.create({
      model: MODEL,
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content:
            "Write ONE SMS (max ~220 characters) to the person whose phone is on a call RIGHT NOW that looks like a scam. Match urgency to suspicion level: level 3 = careful heads-up, level 4 = clear warning, level 5 = urgent stop-now alert. Reference the specific risk from the call context. Tell them the concrete action (don't share the OTP, don't pay, hang up). Use exactly one relevant emoji (⚠️ or 🚨). Start with 'FraudLens'. Plain, calm, specific — not generic. Reply with ONLY the SMS text, nothing else.",
        },
        {
          role: "user",
          content: `Suspicion level: ${input.level}/5.\nTactics detected: ${list || "high-risk scam signals"}.\nWhat the caller actually said: "${input.context.slice(-400)}"`,
        },
      ],
    });
    return (response.choices[0]?.message?.content || "").trim() || FALLBACK_ALERT_SMS;
  } catch {
    return FALLBACK_ALERT_SMS;
  }
}

export async function composeFinalSmsGroq(input: {
  verdict: "safe" | "caution" | "scam";
  score: number;
  bullets: string[];
  advice: string;
  context?: string;
}): Promise<string> {
  const fallback =
    input.verdict === "safe"
      ? "FraudLens ✅ The call you guarded looks safe — no scam signs detected."
      : "FraudLens ⚠️ That call showed scam signs. Don't share any OTP or pay, and report to 1930 if needed.";
  try {
    const response = await groq().chat.completions.create({
      model: MODEL,
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content:
            "Write ONE short SMS (max ~220 chars) to the person whose call FraudLens just monitored. If verdict is 'safe', clearly reassure them — an 'all clear'. If 'scam' or 'caution', state the key risk and one action (don't share OTP / don't pay / report 1930). Use exactly one relevant emoji (✅ for safe, ⚠️ for risky). Start with 'FraudLens'. Plain, warm, clear. Reply with ONLY the SMS text.",
        },
        {
          role: "user",
          content: `A guarded call just ended. Verdict: ${input.verdict} (risk ${input.score}/100). Key points: ${
            input.bullets.join("; ") || "none"
          }. Advice: ${input.advice}${
            input.context ? `\nWhat was said: "${input.context.slice(-400)}"` : ""
          }`,
        },
      ],
    });
    return (response.choices[0]?.message?.content || "").trim() || fallback;
  } catch {
    return fallback;
  }
}
