/**
 * Simple in-memory sliding-window rate limiter (per process).
 * Fine for a single-instance deployment / hackathon. For multi-instance,
 * swap the Map for Redis with the same interface.
 */
const hits = new Map<string, number[]>();
const WINDOW_MS = 60_000;

export function rateLimit(
  id: string,
  limitPerMinute: number,
): { ok: boolean; remaining: number; reset: number } {
  const now = Date.now();
  const windowStart = now - WINDOW_MS;
  const recent = (hits.get(id) ?? []).filter((t) => t > windowStart);

  if (recent.length >= limitPerMinute) {
    const reset = Math.ceil((recent[0] + WINDOW_MS - now) / 1000);
    hits.set(id, recent);
    return { ok: false, remaining: 0, reset };
  }

  recent.push(now);
  hits.set(id, recent);
  return { ok: true, remaining: limitPerMinute - recent.length, reset: 60 };
}
