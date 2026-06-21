import { riskBand, type RiskBand } from "@/lib/utils";

/** Reputation-derived risk for a community entity (used by seed + new reports). */
export function computeEntityRisk(
  reportCount: number,
  isFlagged: boolean,
  recentCount: number,
): number {
  if (isFlagged && reportCount > 0)
    return Math.min(99, 70 + reportCount * 3 + recentCount * 2);
  if (reportCount === 0) return 5;
  return Math.min(95, reportCount * 8 + recentCount * 4);
}

export type InputKind = "text" | "upi" | "phone" | "url";

export type Signal = {
  label: string;
  detail: string;
  /** signed contribution to the score, for explainability */
  impact: number;
};

export type Reputation = {
  reportCount: number;
  recentCount: number;
  isFlagged: boolean;
};

export type LlmVerdict = {
  scamProbability: number; // 0..1
  category: string;
  tactics: { name: string; quote: string }[];
  reasoning: string;
  advice: string;
};

export type AnalysisResult = {
  score: number;
  band: RiskBand;
  category: string;
  reasoning: string;
  advice: string;
  signals: Signal[];
  tactics: { name: string; quote: string }[];
};

/**
 * Blend the language model verdict with community reputation into one
 * explainable score. The LLM reads intent; reputation is the crowd signal;
 * a confirmed-flagged entity dominates. Every contribution is surfaced.
 */
export function blendAnalysis(
  llm: LlmVerdict,
  reputation: Reputation | null,
): AnalysisResult {
  const signals: Signal[] = [];
  let score = 0;

  // 1. Language model intent (caps at 60)
  const llmImpact = Math.round(llm.scamProbability * 60);
  if (llmImpact > 0) {
    signals.push({
      label: "Message intent",
      detail: llm.reasoning,
      impact: llmImpact,
    });
  }
  score += llmImpact;

  // 2. Community reputation
  if (reputation) {
    if (reputation.isFlagged) {
      const impact = 25;
      signals.push({
        label: "Confirmed fraud account",
        detail: "This account is on the verified community fraud list.",
        impact,
      });
      score += impact;
    }
    if (reputation.reportCount > 0) {
      const impact = Math.min(25, reputation.reportCount * 4);
      signals.push({
        label: "Community reports",
        detail: `Reported ${reputation.reportCount} time${reputation.reportCount > 1 ? "s" : ""}${
          reputation.recentCount > 0
            ? `, including ${reputation.recentCount} in the last 7 days`
            : ""
        }.`,
        impact,
      });
      score += impact;
    }
  }

  // 3. Tactic count nudges confidence
  if (llm.tactics.length >= 2) {
    const impact = Math.min(10, llm.tactics.length * 3);
    signals.push({
      label: "Multiple scam tactics",
      detail: `${llm.tactics.length} known manipulation patterns detected.`,
      impact,
    });
    score += impact;
  }

  score = Math.max(0, Math.min(100, score));
  signals.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

  return {
    score,
    band: riskBand(score),
    category: llm.category,
    reasoning: llm.reasoning,
    advice: llm.advice,
    signals,
    tactics: llm.tactics,
  };
}

/** Classify a raw input string into an entity kind + extract the key value. */
export function classifyInput(raw: string): { kind: InputKind; value: string } {
  const text = raw.trim();

  const upiMatch = text.match(/\b[\w.\-]{2,}@[a-zA-Z]{2,}\b/);
  const urlMatch = text.match(/\bhttps?:\/\/[^\s]+/i);
  const domainMatch = text.match(/\b[a-z0-9-]+\.[a-z]{2,}(?:\.[a-z]{2,})?\b/i);
  const phoneMatch = text.match(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/);

  const isWhole = (m: RegExpMatchArray | null) =>
    m && m[0].length >= text.length - 2;

  // A bare value (not a sentence) -> treat as that entity type.
  if (isWhole(upiMatch)) return { kind: "upi", value: upiMatch![0] };
  if (isWhole(urlMatch)) return { kind: "url", value: urlMatch![0] };
  if (phoneMatch && /^[+\d\s-]+$/.test(text))
    return { kind: "phone", value: normalizePhone(phoneMatch[0]) };
  if (isWhole(domainMatch) && !text.includes(" "))
    return { kind: "url", value: domainMatch![0] };

  return { kind: "text", value: text };
}

/** Pull any embedded entity out of a longer message for reputation lookup. */
export function extractEntity(
  text: string,
): { kind: InputKind; value: string } | null {
  const upi = text.match(/\b[\w.\-]{2,}@[a-zA-Z]{2,}\b/);
  if (upi) return { kind: "upi", value: upi[0] };
  const url = text.match(/\bhttps?:\/\/[^\s]+/i);
  if (url) return { kind: "url", value: url[0] };
  const phone = text.match(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/);
  if (phone) return { kind: "phone", value: normalizePhone(phone[0]) };
  return null;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const last10 = digits.slice(-10);
  return `+91${last10}`;
}
