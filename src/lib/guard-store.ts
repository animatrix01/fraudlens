import { db } from "../db";
import { guardSession, detection } from "../db/schema";
import type { Detection } from "./guard-types";

/**
 * Persists a finished guard session + its detections. Used by the standalone
 * guard server. Returns the session id, or null if the DB isn't configured
 * (Live Guard still works in real time without persistence).
 */
export async function saveGuardSession(input: {
  source: "browser" | "twilio";
  fromNumber?: string | null;
  callSid?: string | null;
  transcript: string;
  verdict: "safe" | "caution" | "scam";
  score: number;
  bullets: string[];
  advice: string;
  detections: Detection[];
}): Promise<string | null> {
  try {
    const [session] = await db
      .insert(guardSession)
      .values({
        source: input.source,
        fromNumber: input.fromNumber ?? null,
        callSid: input.callSid ?? null,
        transcript: input.transcript,
        verdict: input.verdict,
        score: input.score,
        bullets: JSON.stringify(input.bullets),
        advice: input.advice,
      })
      .returning();

    if (input.detections.length) {
      await db.insert(detection).values(
        input.detections.map((d) => ({
          sessionId: session.id,
          tactic: d.tactic,
          severity: d.severity,
          quote: d.quote,
        })),
      );
    }
    return session.id;
  } catch {
    return null;
  }
}
