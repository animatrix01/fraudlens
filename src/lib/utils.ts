import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Map a 0–100 risk score to a semantic band. */
export type RiskBand = "safe" | "caution" | "danger";

export function riskBand(score: number): RiskBand {
  if (score >= 70) return "danger";
  if (score >= 35) return "caution";
  return "safe";
}

export function riskLabel(band: RiskBand): string {
  return band === "danger"
    ? "High risk"
    : band === "caution"
      ? "Caution"
      : "Looks safe";
}

export function timeAgo(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  const units: [number, string][] = [
    [31536000, "y"],
    [2592000, "mo"],
    [604800, "w"],
    [86400, "d"],
    [3600, "h"],
    [60, "m"],
  ];
  for (const [secs, label] of units) {
    const value = Math.floor(seconds / secs);
    if (value >= 1) return `${value}${label} ago`;
  }
  return "just now";
}
