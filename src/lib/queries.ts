import { db } from "@/db";
import { scamEntity, report, guardSession, detection } from "@/db/schema";
import type { ScamEntity } from "@/db/schema";
import { and, avg, count, desc, eq, gte, ilike, inArray, or, sql } from "drizzle-orm";
import { computeEntityRisk, normalizePhone, type InputKind } from "@/lib/risk";
import { embedText, geminiAvailable } from "@/lib/gemini";

const SEVEN_DAYS = () => new Date(Date.now() - 7 * 86_400_000);

/* ----------------------------------------------------------- reputation */

export async function getEntityByValue(value: string) {
  const [row] = await db
    .select()
    .from(scamEntity)
    .where(eq(scamEntity.value, value))
    .limit(1);
  return row ?? null;
}

export async function getReputation(value: string) {
  const entity = await getEntityByValue(value);
  if (!entity) return null;

  const [{ recent }] = await db
    .select({ recent: count() })
    .from(report)
    .where(
      and(eq(report.entityId, entity.id), gte(report.createdAt, SEVEN_DAYS())),
    );

  return {
    entity,
    reportCount: entity.reportCount,
    recentCount: Number(recent),
    isFlagged: entity.isFlagged,
  };
}

/* --------------------------------------------------------------- search */

/**
 * Semantic search via Gemini embeddings + pgvector. Returns null if embeddings
 * aren't set up (no Gemini key, or `bun run db:embed` hasn't been run) so the
 * caller can fall back to text search.
 */
export async function semanticSearch(
  query: string,
  limit = 25,
): Promise<ScamEntity[] | null> {
  if (!geminiAvailable()) return null;
  let vec: number[];
  try {
    vec = await embedText(query);
  } catch {
    return null;
  }
  const literal = `[${vec.join(",")}]`;
  try {
    const idRows = (await db.execute(sql`
      SELECT emb.entity_id AS id
      FROM entity_embedding emb
      ORDER BY emb.embedding <=> ${literal}::vector
      LIMIT ${limit}
    `)) as unknown as { id: string }[];
    const ids = idRows.map((r) => r.id);
    if (!ids.length) return [];
    const rows = await db
      .select()
      .from(scamEntity)
      .where(inArray(scamEntity.id, ids));
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.map((id) => byId.get(id)).filter((e): e is ScamEntity => Boolean(e));
  } catch {
    // pgvector / entity_embedding not present — fall back to text search.
    return null;
  }
}

export async function searchEntities(query: string, limit = 25, sort: "risk" | "newest" = "risk") {
  const q = query.trim();
  if (!q) {
    return db
      .select()
      .from(scamEntity)
      .orderBy(
        sort === "newest"
          ? desc(scamEntity.lastReported)
          : desc(scamEntity.riskScore),
        sort === "newest"
          ? desc(scamEntity.riskScore)
          : desc(scamEntity.lastReported),
      )
      .limit(limit);
  }

  // Prefer semantic (meaning-based) search when embeddings are available.
  const semantic = await semanticSearch(q, limit);
  if (semantic && semantic.length) return semantic;

  // Fallback: full-text-ish substring match.
  const like = `%${q}%`;
  return db
    .select()
    .from(scamEntity)
    .where(or(ilike(scamEntity.value, like), ilike(scamEntity.displayName, like)))
    .orderBy(
      sort === "newest"
        ? desc(scamEntity.lastReported)
        : desc(scamEntity.riskScore),
    )
    .limit(limit);
}

export async function getReportsForEntity(entityId: string, limit = 20) {
  return db
    .select()
    .from(report)
    .where(eq(report.entityId, entityId))
    .orderBy(desc(report.createdAt))
    .limit(limit);
}

/* -------------------------------------------------------------- mutate */

export async function addReport(input: {
  kind: InputKind;
  value: string;
  category: string;
  evidence?: string;
  city?: string;
  reporterLabel?: string;
}) {
  const type = (input.kind === "text" ? "url" : input.kind) as
    | "upi"
    | "phone"
    | "url"
    | "domain";
  const value =
    input.kind === "phone" ? normalizePhone(input.value) : input.value.trim();

  let entity = await getEntityByValue(value);
  if (!entity) {
    [entity] = await db
      .insert(scamEntity)
      .values({ type, value })
      .returning();
  }

  await db.insert(report).values({
    entityId: entity.id,
    category: input.category,
    evidenceText: input.evidence ?? null,
    city: input.city ?? null,
    reporterLabel: input.reporterLabel ?? "anonymous",
  });

  // recompute aggregates
  const [{ total }] = await db
    .select({ total: count() })
    .from(report)
    .where(eq(report.entityId, entity.id));
  const [{ recent }] = await db
    .select({ recent: count() })
    .from(report)
    .where(
      and(eq(report.entityId, entity.id), gte(report.createdAt, SEVEN_DAYS())),
    );

  const reportCount = Number(total);
  const riskScore = computeEntityRisk(reportCount, entity.isFlagged, Number(recent));

  const [updated] = await db
    .update(scamEntity)
    .set({ reportCount, riskScore, lastReported: new Date() })
    .where(eq(scamEntity.id, entity.id))
    .returning();

  return updated;
}

/* ---------------------------------------------------------- analytics */

export async function getStats() {
  const [[entities], [reports], [recent], [flagged]] = await Promise.all([
    db.select({ n: count() }).from(scamEntity),
    db.select({ n: count() }).from(report),
    db
      .select({ n: count() })
      .from(report)
      .where(gte(report.createdAt, SEVEN_DAYS())),
    db.select({ n: count() }).from(scamEntity).where(eq(scamEntity.isFlagged, true)),
  ]);
  return {
    entities: Number(entities.n),
    reports: Number(reports.n),
    recentReports: Number(recent.n),
    flagged: Number(flagged.n),
  };
}

export async function getCategoryBreakdown() {
  const rows = await db
    .select({ category: report.category, n: count() })
    .from(report)
    .groupBy(report.category)
    .orderBy(desc(count()));
  return rows.map((r) => ({ category: r.category, count: Number(r.n) }));
}

export async function getDailySeries(days = 14) {
  const rows = await db.execute<{ day: string; n: number }>(sql`
    SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day, count(*)::int AS n
    FROM report
    WHERE created_at >= now() - ${`${days} days`}::interval
    GROUP BY 1
    ORDER BY 1
  `);
  return rows as unknown as { day: string; n: number }[];
}

export async function getTopCities(limit = 6) {
  const rows = await db
    .select({ city: report.city, n: count() })
    .from(report)
    .where(sql`${report.city} is not null`)
    .groupBy(report.city)
    .orderBy(desc(count()))
    .limit(limit);
  return rows.map((r) => ({ city: r.city as string, count: Number(r.n) }));
}

export async function getTopEntities(limit = 8) {
  return db
    .select()
    .from(scamEntity)
    .orderBy(desc(scamEntity.riskScore), desc(scamEntity.reportCount))
    .limit(limit);
}

/* ----------------------------------------------------- guard sessions */

export async function getSessions(limit = 50) {
  return db
    .select()
    .from(guardSession)
    .orderBy(desc(guardSession.createdAt))
    .limit(limit);
}

export async function getSession(id: string) {
  const [session] = await db
    .select()
    .from(guardSession)
    .where(eq(guardSession.id, id))
    .limit(1);
  if (!session) return null;
  const detections = await db
    .select()
    .from(detection)
    .where(eq(detection.sessionId, id))
    .orderBy(desc(detection.severity));
  return { session, detections };
}

export async function getSessionStats() {
  const [[total], [scam], [avgRow]] = await Promise.all([
    db.select({ n: count() }).from(guardSession),
    db
      .select({ n: count() })
      .from(guardSession)
      .where(eq(guardSession.verdict, "scam")),
    db.select({ a: avg(guardSession.score) }).from(guardSession),
  ]);
  return {
    total: Number(total.n),
    scam: Number(scam.n),
    avgScore: Math.round(Number(avgRow.a ?? 0)),
  };
}
