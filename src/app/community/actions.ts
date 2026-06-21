"use server";

import { addReport } from "@/lib/queries";
import type { InputKind } from "@/lib/risk";
import { revalidatePath } from "next/cache";

export async function submitReport(input: {
  kind: InputKind;
  value: string;
  category: string;
  city?: string;
  evidence?: string;
}): Promise<{ ok: boolean; error?: string; value?: string }> {
  if (!input.value?.trim()) {
    return { ok: false, error: "Enter the UPI ID, phone number, or link." };
  }
  if (!input.category) {
    return { ok: false, error: "Pick a scam category." };
  }
  try {
    const entity = await addReport({
      kind: input.kind,
      value: input.value.trim(),
      category: input.category,
      city: input.city?.trim() || undefined,
      evidence: input.evidence?.trim() || undefined,
    });
    revalidatePath("/community");
    revalidatePath("/radar");
    return { ok: true, value: entity.value };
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
