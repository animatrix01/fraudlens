"use server";

import {
  analyzeImage,
  analyzeAudio,
  geminiAvailable,
  type ImageScanResult,
  type AudioScanResult,
} from "@/lib/gemini";

export type ImageScanResponse =
  | { ok: true; result: ImageScanResult }
  | { ok: false; error: string };

export type AudioScanResponse =
  | { ok: true; result: AudioScanResult }
  | { ok: false; error: string };

export async function scanImage(
  base64: string,
  mimeType: string,
): Promise<ImageScanResponse> {
  if (!geminiAvailable()) {
    return { ok: false, error: "Gemini is not configured. Add GEMINI_API_KEY to .env.local." };
  }
  try {
    return { ok: true, result: await analyzeImage(base64, mimeType) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Image scan failed." };
  }
}

export async function scanAudio(
  base64: string,
  mimeType: string,
): Promise<AudioScanResponse> {
  if (!geminiAvailable()) {
    return { ok: false, error: "Gemini is not configured. Add GEMINI_API_KEY to .env.local." };
  }
  try {
    return { ok: true, result: await analyzeAudio(base64, mimeType) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Audio scan failed." };
  }
}
