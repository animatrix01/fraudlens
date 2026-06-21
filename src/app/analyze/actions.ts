"use server";

import { analyzeWithGemini, aiAvailable } from "@/lib/gemini";
import {
  blendAnalysis,
  classifyInput,
  extractEntity,
  type AnalysisResult,
  type InputKind,
} from "@/lib/risk";
import { addReport, getReputation } from "@/lib/queries";
import { revalidatePath } from "next/cache";

export type AnalyzeResponse =
  | {
      ok: true;
      result: AnalysisResult;
      input: { kind: InputKind; value: string };
      /** The concrete account/number/link to report, if one was identified. */
      target: { kind: InputKind; value: string } | null;
      reputation: {
        reportCount: number;
        recentCount: number;
        isFlagged: boolean;
      } | null;
    }
  | { ok: false; error: string };

export async function analyzeInput(raw: string): Promise<AnalyzeResponse> {
  const text = (raw ?? "").trim();
  if (!text) return { ok: false, error: "Enter a message, link, UPI ID, or number." };
  if (text.length > 4000) return { ok: false, error: "Input is too long." };

  if (!aiAvailable()) {
    return {
      ok: false,
      error:
        "No AI provider configured. Add GEMINI_API_KEY or GROQ_API_KEY to .env.local to enable analysis.",
    };
  }

  const input = classifyInput(text);

  // Look up reputation for the value itself, or any entity embedded in a message.
  type Rep = { reportCount: number; recentCount: number; isFlagged: boolean } | null;
  let reputation: Rep = null;
  const lookupTarget = input.kind === "text" ? extractEntity(text) : input;
  if (lookupTarget) {
    try {
      const rep = await getReputation(lookupTarget.value);
      if (rep) {
        reputation = {
          reportCount: rep.reportCount,
          recentCount: rep.recentCount,
          isFlagged: rep.isFlagged,
        };
      }
    } catch {
      // DB not configured yet — analysis still works on the language signal alone.
      reputation = null;
    }
  }

  let result: AnalysisResult;
  try {
    const llm = await analyzeWithGemini(text, input.kind);
    result = blendAnalysis(llm, reputation);
  } catch (e) {
    return {
      ok: false,
      error:
        e instanceof Error
          ? `Analysis failed: ${e.message}`
          : "Analysis failed.",
    };
  }

  return { ok: true, result, input, target: lookupTarget, reputation };
}

export async function reportFromAnalyzer(input: {
  kind: InputKind;
  value: string;
  category: string;
  evidence?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    await addReport(input);
    revalidatePath("/community");
    revalidatePath("/radar");
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error:
        e instanceof Error
          ? e.message
          : "Could not save the report. Is the database configured?",
    };
  }
}
