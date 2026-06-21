"use server";

import { createApiKey } from "@/lib/api-keys";
import { revalidatePath } from "next/cache";

export async function createKeyAction(
  name: string,
): Promise<{ ok: boolean; key?: string; error?: string }> {
  try {
    const { key } = await createApiKey(name.trim() || "Untitled key");
    revalidatePath("/developers");
    return { ok: true, key };
  } catch (e) {
    return {
      ok: false,
      error:
        e instanceof Error
          ? e.message
          : "Could not create key. Is the database configured?",
    };
  }
}
