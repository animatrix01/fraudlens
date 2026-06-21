import { GoogleGenAI, Type } from "@google/genai";
import type { InputKind, LlmVerdict } from "@/lib/risk";
import type { Detection } from "@/lib/guard-types";
import {
  groqAvailable,
  analyzeWithGroq,
  detectTacticsGroq,
  summarizeCallGroq,
  composeAlertSmsGroq,
  composeFinalSmsGroq,
} from "@/lib/groq";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";
export const EMBED_DIM = 768;

let _ai: GoogleGenAI | null = null;

export function geminiAvailable() {
  return Boolean(process.env.GEMINI_API_KEY);
}

/** True if ANY text AI provider is configured (Gemini or Groq). */
export function aiAvailable() {
  return Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY);
}

function ai() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to .env.local to enable AI analysis.",
    );
  }
  if (!_ai) _ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return _ai;
}

export const FALLBACK_ALERT_SMS =
  "FraudLens ⚠️ A call in progress shows scam signs (e.g. an OTP or payment request). Do NOT share any OTP or pay. Hang up and verify.";

/**
 * Compose an urgent mid-call SMS warning.
 * Groq primary (fast, cheap) → Gemini fallback → static fallback.
 */
export async function composeAlertSms(input: {
  level: number;
  tactics: { tactic: string; quote: string }[];
  context: string;
}): Promise<string> {
  // Primary: Groq (fast, low token cost — called repeatedly mid-call)
  if (groqAvailable()) {
    try {
      return await composeAlertSmsGroq(input);
    } catch {
      // fall through to Gemini
    }
  }

  // Fallback: Gemini
  if (!geminiAvailable()) return FALLBACK_ALERT_SMS;
  const list = input.tactics
    .map((t) => `${t.tactic}${t.quote ? `: "${t.quote}"` : ""}`)
    .join("; ");
  try {
    const response = await ai().models.generateContent({
      model: MODEL,
      contents: `Suspicion level: ${input.level}/5.
Tactics detected: ${list || "high-risk scam signals"}.
What the caller actually said (context): "${input.context.slice(-400)}"`,
      config: {
        systemInstruction:
          "Write ONE SMS (max ~220 characters) to the person whose phone is on a call RIGHT NOW that looks like a scam. Match the urgency to the suspicion level: level 3 = a careful heads-up, level 4 = a clear warning, level 5 = an urgent stop-now alert. Reference the specific risk from the call context (e.g. they asked for your OTP / a payment). Tell them the concrete action (don't share the OTP, don't pay, hang up). Use exactly one relevant emoji (⚠️ or 🚨). Start with 'FraudLens'. Plain, calm, specific — not generic.",
        temperature: 0.4,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });
    return (response.text || "").trim() || FALLBACK_ALERT_SMS;
  } catch {
    return FALLBACK_ALERT_SMS;
  }
}

/**
 * SMS sent when a guarded call ends — reassures on "all clear", recaps if risky.
 * Groq primary (fast, cheap) → Gemini fallback → static fallback.
 */
export async function composeFinalSms(input: {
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

  // Primary: Groq
  if (groqAvailable()) {
    try {
      return await composeFinalSmsGroq(input);
    } catch {
      // fall through to Gemini
    }
  }

  // Fallback: Gemini
  if (!geminiAvailable()) return fallback;
  try {
    const response = await ai().models.generateContent({
      model: MODEL,
      contents: `A guarded call just ended. Verdict: ${input.verdict} (risk ${input.score}/100). Key points: ${
        input.bullets.join("; ") || "none"
      }. Advice: ${input.advice}${
        input.context ? `\nWhat was said: "${input.context.slice(-400)}"` : ""
      }`,
      config: {
        systemInstruction:
          "Write ONE short SMS (max ~220 chars) to the person whose call FraudLens just monitored. If the verdict is 'safe', clearly reassure them it looked fine — an 'all clear'. If 'scam' or 'caution', state the key risk and one action (don't share OTP / don't pay / report 1930). Use exactly one relevant emoji (✅ for safe, ⚠️ for risky). Start with 'FraudLens'. Plain, warm, clear.",
        temperature: 0.4,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });
    return (response.text || "").trim() || fallback;
  } catch {
    return fallback;
  }
}

/** Embed text with Gemini for semantic search (768-dim). */
export async function embedText(text: string): Promise<number[]> {
  const res = await ai().models.embedContent({
    model: EMBED_MODEL,
    contents: text,
    config: { outputDimensionality: EMBED_DIM },
  });
  const values = res.embeddings?.[0]?.values;
  if (!values || !values.length) throw new Error("No embedding returned.");
  return values;
}

function parseJson<T>(text: string | undefined): T {
  if (!text) throw new Error("Empty response from model.");
  const cleaned = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "");
  return JSON.parse(cleaned) as T;
}

/* ============================================================== Analyzer */

const ANALYZER_SYSTEM = `You are FraudLens, an expert fraud analyst protecting Indian users of digital payments (UPI, net-banking, SMS, WhatsApp, phone calls). Your users are often non-technical — parents, seniors, students, first-time UPI users.

You receive ONE input: a message, a UPI ID, a payment link/domain, or a phone number. Decide how likely it is a scam (scamProbability 0..1) and explain it plainly.

Language: understand English, Hindi, and Hinglish / romanized Hindi equally, and judge the real intent regardless of script. Catch Hindi intent such as "paise/rupaye bhejo" (send money), "OTP/PIN batao" (share OTP), "account band ho jayega" (account will be blocked), "KYC update karo", "sarkari yojana / RBI / police se", "turant/abhi karo" (do it now).

Indian scam patterns: fake KYC / re-KYC; lottery / KBC prize; electricity or gas disconnection; instant loan apps; courier / customs "fees"; work-from-home / registration-fee jobs; refund / cashback bait; investment / trading "profit"; fake government schemes; and impersonation of a bank, RBI, the government, police, CBI, customs, or court. Also watch for look-alike domains/handles, URL shorteners, and requests to install AnyDesk / TeamViewer.

Be decisive:
- 0.85–1.00: asks for money / a fee / "help" / a transfer / an OTP-PIN / remote access; OR poses as a bank/RBI/govt/police/CBI/customs and seeks money or details; OR pressures with urgency or threats; OR uses a look-alike link/handle. Real institutions NEVER ask for money or OTP this way.
- 0.40–0.70: some risk or cannot be verified.
- 0.00–0.20: genuinely no money / OTP / authority / urgency angle.
Never rate something safe just because it is short, polite, or in Hindi.

Output:
- "quote" must be an exact substring of the input. If the input is only an ID/number/link with no message, return an empty tactics array and judge the value itself (a look-alike domain or generic payee handle is suspicious).
- "category": short, e.g. "Fake KYC", "Bank impersonation", "Lottery / prize", "Loan app", "Look-alike link", or "Likely safe".
- "reasoning": 1–2 concrete sentences, no jargon.
- "advice": one actionable step (don't pay, never share an OTP, verify in the official app, report to the 1930 cyber helpline).`;

const ANALYZER_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    scamProbability: {
      type: Type.NUMBER,
      description: "0 (safe) to 1 (certain scam).",
    },
    category: {
      type: Type.STRING,
      description:
        'Short category e.g. "Fake KYC", "Lottery / prize", "Bank impersonation", "Loan app", "Look-alike link", or "Likely safe".',
    },
    tactics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          quote: { type: Type.STRING, description: "exact substring of the input" },
        },
        required: ["name", "quote"],
      },
    },
    reasoning: { type: Type.STRING },
    advice: { type: Type.STRING },
  },
  required: ["scamProbability", "category", "tactics", "reasoning", "advice"],
};

/**
 * Analyze text/UPI/link for fraud.
 * Gemini primary (structured schema, highest accuracy) → Groq fallback.
 */
export async function analyzeWithGemini(
  raw: string,
  kind: InputKind,
): Promise<LlmVerdict> {
  // Primary: Gemini (structured JSON schema enforced)
  if (geminiAvailable()) {
    try {
      const response = await ai().models.generateContent({
        model: MODEL,
        contents: `Input type: ${kind}\n\nInput:\n"""\n${raw}\n"""`,
        config: {
          systemInstruction: ANALYZER_SYSTEM,
          responseMimeType: "application/json",
          responseSchema: ANALYZER_SCHEMA,
          temperature: 0.2,
        },
      });
      const parsed = parseJson<LlmVerdict>(response.text);
      parsed.scamProbability = Math.max(0, Math.min(1, parsed.scamProbability ?? 0));
      parsed.tactics = Array.isArray(parsed.tactics) ? parsed.tactics : [];
      return parsed;
    } catch {
      // fall through to Groq
    }
  }

  // Fallback: Groq
  if (groqAvailable()) {
    return analyzeWithGroq(raw, kind);
  }

  throw new Error("No AI provider available. Set GEMINI_API_KEY or GROQ_API_KEY in .env.local.");
}

/* ========================================================= Live Guard */

const LIVE_SYSTEM = `You are FraudLens Live, monitoring a phone call in real time to protect an Indian user. The transcript may be English, Hindi, or Hinglish / romanized Hindi — understand all of it and judge the real intent.

Identify social-engineering tactics as they appear:
- impersonation of a bank / RBI / government / scheme / police / CBI / customs;
- urgency or time pressure ("turant", "abhi", "30 minute mein");
- account-block, arrest, or legal threats;
- OTP / PIN / CVV requests ("OTP batao", "PIN share karo");
- remote-access requests (AnyDesk / TeamViewer / "ye app install karo");
- payment or money-transfer demands ("paise/rupaye bhejo", "fee bharo");
- prize / lottery lures, refund or cashback bait, investment "profit";
- secrecy ("kisi ko mat batao").

Rules:
- Report only tactics clearly present in the transcript; never invent.
- Do NOT repeat a tactic already listed as "already reported".
- "quote" MUST be an exact substring of the transcript, in its original language.
- severity 1 (mild) to 5 (severe): OTP/PIN/CVV requests, remote-access requests, and direct payment demands are 5; authority impersonation and threats are 4.
- "advice": one short, calm, actionable sentence.
- If nothing new and suspicious is present, return an empty array.`;

const TACTICS_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      tactic: { type: Type.STRING },
      severity: { type: Type.INTEGER, description: "1..5" },
      quote: { type: Type.STRING, description: "exact substring of the transcript" },
      advice: { type: Type.STRING },
    },
    required: ["tactic", "severity", "quote", "advice"],
  },
};

/**
 * Detect scam tactics in a live call transcript.
 * Gemini primary (structured schema) → Groq fallback.
 */
export async function detectTacticsLLM(
  transcript: string,
  alreadySeen: string[],
): Promise<Detection[]> {
  const input = `Already reported tactics (do not repeat): ${
    alreadySeen.length ? alreadySeen.join(", ") : "none"
  }\n\nTranscript so far:\n"""\n${transcript}\n"""`;

  // Primary: Gemini
  if (geminiAvailable()) {
    try {
      const response = await ai().models.generateContent({
        model: MODEL,
        contents: input,
        config: {
          systemInstruction: LIVE_SYSTEM,
          responseMimeType: "application/json",
          responseSchema: TACTICS_SCHEMA,
          temperature: 0.1,
        },
      });
      const parsed = parseJson<Omit<Detection, "source">[]>(response.text);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((d) => ({
        tactic: d.tactic,
        severity: Math.max(1, Math.min(5, Math.round(d.severity ?? 3))),
        quote: d.quote ?? "",
        advice: d.advice ?? "",
        source: "ai" as const,
      }));
    } catch {
      // fall through to Groq
    }
  }

  // Fallback: Groq
  if (groqAvailable()) {
    return detectTacticsGroq(transcript, alreadySeen);
  }

  return [];
}

const SUMMARY_SYSTEM = `You are FraudLens. Summarise a COMPLETED phone call for an Indian user, in plain language a non-technical person understands. Decide whether it was a scam.
- verdict: "scam" if there was clear manipulation or fraud, "caution" if there are some red flags but it is unclear, "safe" if it was benign.
- score: overall risk 0..100.
- bullets: 2–4 very short points of what actually happened, each grounded in the call.
- advice: one actionable line (e.g. "Do not call back or pay. Report to the 1930 cyber helpline and block the number.").`;

const SUMMARY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    verdict: { type: Type.STRING, description: '"safe", "caution", or "scam"' },
    score: { type: Type.INTEGER, description: "0..100" },
    bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
    advice: { type: Type.STRING },
  },
  required: ["verdict", "score", "bullets", "advice"],
};

/* ===================================================== Multimodal Scan */

export type ImageScanResult = {
  extractedText: string;
  hasQr: boolean;
  scamProbability: number;
  category: string;
  reasoning: string;
  advice: string;
  authenticity: { likelyAiGenerated: boolean; confidence: number; note: string };
};

const IMAGE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    extractedText: { type: Type.STRING, description: "All readable text in the image (OCR). Empty if none." },
    hasQr: { type: Type.BOOLEAN, description: "Whether a QR code is visible." },
    scamProbability: { type: Type.NUMBER, description: "0..1" },
    category: { type: Type.STRING },
    reasoning: { type: Type.STRING },
    advice: { type: Type.STRING },
    authenticity: {
      type: Type.OBJECT,
      properties: {
        likelyAiGenerated: { type: Type.BOOLEAN },
        confidence: { type: Type.NUMBER, description: "0..1 confidence in the AI-generated assessment" },
        note: { type: Type.STRING },
      },
      required: ["likelyAiGenerated", "confidence", "note"],
    },
  },
  required: ["extractedText", "hasQr", "scamProbability", "category", "reasoning", "advice", "authenticity"],
};

const IMAGE_SYSTEM = `You are FraudLens analysing an uploaded image for an Indian user. The image is usually a screenshot of an SMS / WhatsApp / payment, a QR code, or a photo.
Do three things:
1. OCR: extract all readable text exactly.
2. Scam assessment: judge whether the content is a scam (fake KYC, lottery, look-alike link, payment trap, impersonation, etc.) using Indian scam patterns. Set scamProbability and a short category and reasoning, with plain-language advice.
3. Authenticity: give a CONSERVATIVE opinion on whether the image looks AI-generated or digitally manipulated. Be honest that this is an assessment, not forensic proof — reflect real uncertainty in "confidence" and explain briefly in "note".`;

export async function analyzeImage(
  base64: string,
  mimeType: string,
): Promise<ImageScanResult> {
  const response = await ai().models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType, data: base64 } },
          { text: "Analyse this image." },
        ],
      },
    ],
    config: {
      systemInstruction: IMAGE_SYSTEM,
      responseMimeType: "application/json",
      responseSchema: IMAGE_SCHEMA,
      temperature: 0.2,
    },
  });
  const p = parseJson<ImageScanResult>(response.text);
  p.scamProbability = Math.max(0, Math.min(1, p.scamProbability ?? 0));
  return p;
}

export type AudioScanResult = {
  transcript: string;
  scamProbability: number;
  category: string;
  reasoning: string;
  advice: string;
  voice: { likelySynthetic: boolean; confidence: number; note: string };
};

const AUDIO_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    transcript: { type: Type.STRING },
    scamProbability: { type: Type.NUMBER, description: "0..1" },
    category: { type: Type.STRING },
    reasoning: { type: Type.STRING },
    advice: { type: Type.STRING },
    voice: {
      type: Type.OBJECT,
      properties: {
        likelySynthetic: { type: Type.BOOLEAN },
        confidence: { type: Type.NUMBER, description: "0..1" },
        note: { type: Type.STRING },
      },
      required: ["likelySynthetic", "confidence", "note"],
    },
  },
  required: ["transcript", "scamProbability", "category", "reasoning", "advice", "voice"],
};

const AUDIO_SYSTEM = `You are FraudLens analysing an uploaded audio clip (often a recorded scam call) for an Indian user. The speech may be English, Hindi, or Hinglish.
1. Transcribe the audio.
2. Judge whether it is a scam call (bank/authority impersonation, OTP request, urgency, payment demand, etc.). Set scamProbability, a short category, reasoning, and plain advice.
3. Give a CONSERVATIVE opinion on whether the voice sounds AI-generated / cloned (synthetic). Be honest this is an assessment, not proof — reflect uncertainty in "confidence" and explain in "note".`;

export async function analyzeAudio(
  base64: string,
  mimeType: string,
): Promise<AudioScanResult> {
  const response = await ai().models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType, data: base64 } },
          { text: "Analyse this audio clip." },
        ],
      },
    ],
    config: {
      systemInstruction: AUDIO_SYSTEM,
      responseMimeType: "application/json",
      responseSchema: AUDIO_SCHEMA,
      temperature: 0.2,
    },
  });
  const p = parseJson<AudioScanResult>(response.text);
  p.scamProbability = Math.max(0, Math.min(1, p.scamProbability ?? 0));
  return p;
}

/**
 * Summarize a completed call with verdict + risk score.
 * Gemini primary (structured schema) → Groq fallback.
 */
export async function summarizeCall(transcript: string): Promise<{
  verdict: "safe" | "caution" | "scam";
  score: number;
  bullets: string[];
  advice: string;
}> {
  // Primary: Gemini
  if (geminiAvailable()) {
    try {
      const response = await ai().models.generateContent({
        model: MODEL,
        contents: `Call transcript:\n"""\n${transcript}\n"""`,
        config: {
          systemInstruction: SUMMARY_SYSTEM,
          responseMimeType: "application/json",
          responseSchema: SUMMARY_SCHEMA,
          temperature: 0.2,
        },
      });
      const parsed = parseJson<{
        verdict: string;
        score: number;
        bullets: string[];
        advice: string;
      }>(response.text);
      const verdict = ["safe", "caution", "scam"].includes(parsed.verdict)
        ? (parsed.verdict as "safe" | "caution" | "scam")
        : "caution";
      return {
        verdict,
        score: Math.max(0, Math.min(100, Math.round(parsed.score ?? 50))),
        bullets: Array.isArray(parsed.bullets) ? parsed.bullets : [],
        advice: parsed.advice ?? "",
      };
    } catch {
      // fall through to Groq
    }
  }

  // Fallback: Groq
  if (groqAvailable()) {
    return summarizeCallGroq(transcript);
  }

  throw new Error("No AI provider available. Set GEMINI_API_KEY or GROQ_API_KEY in .env.local.");
}
