import { createHash, randomBytes } from "crypto";
import { db } from "@/db";
import { apiKey } from "@/db/schema";
import { eq, sql, desc } from "drizzle-orm";

export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function generateKeyString(): string {
  return "flk_" + randomBytes(24).toString("base64url");
}

export async function createApiKey(name: string, rateLimit = 60) {
  const key = generateKeyString();
  const prefix = key.slice(0, 12);
  const [row] = await db
    .insert(apiKey)
    .values({ name: name || "Untitled key", prefix, keyHash: hashKey(key), rateLimit })
    .returning();
  // The plaintext key is returned ONLY here and never stored.
  return { key, row };
}

export async function validateApiKey(key: string) {
  if (!key) return null;
  const [row] = await db
    .select()
    .from(apiKey)
    .where(eq(apiKey.keyHash, hashKey(key)))
    .limit(1);
  return row ?? null;
}

export async function recordApiUse(id: string) {
  await db
    .update(apiKey)
    .set({ calls: sql`${apiKey.calls} + 1`, lastUsed: new Date() })
    .where(eq(apiKey.id, id));
}

export async function listApiKeys() {
  return db.select().from(apiKey).orderBy(desc(apiKey.createdAt));
}
