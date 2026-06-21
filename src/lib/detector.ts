import type { Detection } from "./guard-types";
import { riskBand, type RiskBand } from "./utils";

/**
 * Fast, deterministic keyword rules. These fire instantly (<1ms) as the
 * transcript streams in — the language model adds nuance on top, debounced.
 */
type Rule = {
  re: RegExp;
  tactic: string;
  severity: number;
  advice: string;
};

const RULES: Rule[] = [
  {
    re: /\b(otp|one[\s-]?time[\s-]?password|verification code)\b/i,
    tactic: "OTP request",
    severity: 5,
    advice: "Never share an OTP. No bank or company ever asks for it.",
  },
  {
    re: /\b(pin|cvv|card number|expiry)\b/i,
    tactic: "Card / PIN request",
    severity: 5,
    advice: "Do not share PIN, CVV or card details on a call.",
  },
  {
    re: /\b(anydesk|teamviewer|quick ?support|screen[\s-]?shar|remote access|install (the )?app)\b/i,
    tactic: "Remote access request",
    severity: 5,
    advice: "Do not install any app or share your screen. Hang up.",
  },
  {
    re: /\b(kyc|re[\s-]?kyc|update your (details|account|kyc))\b/i,
    tactic: "Fake KYC",
    severity: 3,
    advice: "Banks do KYC in branch or the official app, never over a call.",
  },
  {
    re: /\b(block(ed|ing)?|suspend(ed)?|deactivat|freeze|expire[ds]?)\b/i,
    tactic: "Account-block threat",
    severity: 4,
    advice: "A threat to block your account is a pressure tactic. Stay calm.",
  },
  {
    re: /\b(urgent(ly)?|immediately|right now|within \d+\s*(min|hour|hr)|turant|jaldi|abhi)\b/i,
    tactic: "Urgency pressure",
    severity: 3,
    advice: "Scammers create urgency so you don't think. Take your time.",
  },
  {
    re: /\b(lottery|prize|lucky draw|you (have )?won|jeet|inaam|reward)\b/i,
    tactic: "Prize lure",
    severity: 4,
    advice: "You cannot win a lottery you never entered. It's a scam.",
  },
  {
    re: /\b(penalty|fine|legal action|arrest|police|cbi|court|customs|parcel held)\b/i,
    tactic: "Threat / intimidation",
    severity: 4,
    advice: "Real agencies don't demand payment over a phone call.",
  },
  {
    re: /\b(refund|cashback|over[\s-]?charged|extra (amount|money))\b/i,
    tactic: "Refund bait",
    severity: 3,
    advice: "A 'refund' that needs you to pay or share details is fake.",
  },
  {
    re: /\b(pay|transfer|send|deposit|processing fee|registration fee)\b.*\b(now|immediately|fee|charge)\b/i,
    tactic: "Payment demand",
    severity: 4,
    advice: "Do not pay. Verify independently before sending any money.",
  },
];

export function detectKeywords(text: string): Detection[] {
  const found: Detection[] = [];
  for (const rule of RULES) {
    const m = text.match(rule.re);
    if (m) {
      found.push({
        tactic: rule.tactic,
        severity: rule.severity,
        quote: m[0],
        advice: rule.advice,
        source: "rule",
      });
    }
  }
  return found;
}

/** Overall suspicion on a 1–5 scale (1 = looks fine, 5 = critical). */
export function suspicionLevel(score: number): number {
  if (score >= 80) return 5;
  if (score >= 60) return 4;
  if (score >= 40) return 3;
  if (score >= 20) return 2;
  return 1;
}

export const SUSPICION_LABEL: Record<number, string> = {
  1: "Looks fine",
  2: "Low",
  3: "Suspicious",
  4: "High risk",
  5: "Critical",
};

/** Running risk score (0..100) + 1–5 level from the distinct tactics seen so far. */
export function riskFromDetections(detections: Detection[]): {
  score: number;
  band: RiskBand;
  level: number;
} {
  const byTactic = new Map<string, Detection>();
  for (const d of detections) {
    const prev = byTactic.get(d.tactic);
    if (!prev || d.severity > prev.severity) byTactic.set(d.tactic, d);
  }
  let score = 0;
  for (const d of byTactic.values()) score += d.severity * 11;
  score = Math.min(100, score);
  return { score, band: riskBand(score), level: suspicionLevel(score) };
}

export function detectionKey(d: Detection): string {
  return d.tactic.toLowerCase();
}
