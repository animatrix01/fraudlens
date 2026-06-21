/**
 * Public fraud-check API.
 *
 *   GET /api/check?upi=sbi-kyc@oksbi          (or ?phone=, ?url=, ?q=)
 *   Header:  x-api-key: <key>                 (or ?key=<key>)
 *   Add &ai=1 to also run the Gemini analysis.
 *
 * Returns community reputation + (optional) AI verdict, with rate-limit headers.
 */
import { NextResponse, type NextRequest } from "next/server";
import { validateApiKey, recordApiUse } from "@/lib/api-keys";
import { rateLimit } from "@/lib/rate-limit";
import { getReputation } from "@/lib/queries";
import { classifyInput, normalizePhone, type InputKind } from "@/lib/risk";
import { analyzeWithGemini, geminiAvailable } from "@/lib/gemini";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const key = req.headers.get("x-api-key") || searchParams.get("key") || "";

  let keyRow;
  try {
    keyRow = await validateApiKey(key);
  } catch {
    return NextResponse.json(
      { error: "Server database not configured." },
      { status: 500 },
    );
  }
  if (!keyRow) {
    return NextResponse.json(
      { error: "Invalid or missing API key. Pass an 'x-api-key' header or '?key='." },
      { status: 401 },
    );
  }

  const rl = rateLimit(keyRow.id, keyRow.rateLimit);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.reset) } },
    );
  }

  const upi = searchParams.get("upi");
  const phone = searchParams.get("phone");
  const url = searchParams.get("url");
  const q = searchParams.get("q");
  const raw = upi || phone || url || q;
  if (!raw) {
    return NextResponse.json(
      { error: "Provide one of: upi, phone, url, q." },
      { status: 400 },
    );
  }

  const kind: InputKind = upi
    ? "upi"
    : phone
      ? "phone"
      : url
        ? "url"
        : classifyInput(raw).kind;
  const value = phone ? normalizePhone(raw) : raw.trim();

  await recordApiUse(keyRow.id);

  const rep = await getReputation(value).catch(() => null);

  let analysis: {
    scamProbability: number;
    category: string;
    reasoning: string;
    advice: string;
  } | null = null;
  const wantAi = searchParams.get("ai") === "1" || searchParams.get("ai") === "true";
  if (wantAi && geminiAvailable()) {
    try {
      const llm = await analyzeWithGemini(raw, kind);
      analysis = {
        scamProbability: llm.scamProbability,
        category: llm.category,
        reasoning: llm.reasoning,
        advice: llm.advice,
      };
    } catch {
      /* analysis is optional */
    }
  }

  return NextResponse.json(
    {
      query: { kind, value },
      reputation: rep
        ? {
            known: true,
            riskScore: rep.entity.riskScore,
            reportCount: rep.reportCount,
            recentCount: rep.recentCount,
            isFlagged: rep.isFlagged,
          }
        : { known: false, riskScore: 0, reportCount: 0, recentCount: 0, isFlagged: false },
      analysis,
      rateLimit: { remaining: rl.remaining, limit: keyRow.rateLimit },
    },
    {
      headers: {
        "X-RateLimit-Limit": String(keyRow.rateLimit),
        "X-RateLimit-Remaining": String(rl.remaining),
      },
    },
  );
}
