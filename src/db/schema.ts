import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ enums */

export const entityTypeEnum = pgEnum("entity_type", [
  "upi",
  "phone",
  "url",
  "domain",
]);

export const reportStatusEnum = pgEnum("report_status", [
  "pending",
  "verified",
  "rejected",
]);

export const verdictEnum = pgEnum("verdict", ["safe", "caution", "scam"]);

/* --------------------------------------------------------------- entities */
/* A payee / sender / link we know about — the node in our fraud graph. */

export const scamEntity = pgTable(
  "scam_entity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: entityTypeEnum("type").notNull(),
    value: text("value").notNull().unique(), // e.g. sbi-kyc@oksbi, +9198...
    displayName: text("display_name"),
    riskScore: integer("risk_score").notNull().default(0), // 0..100
    reportCount: integer("report_count").notNull().default(0),
    isFlagged: boolean("is_flagged").notNull().default(false), // confirmed fraud
    firstSeen: timestamp("first_seen", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastReported: timestamp("last_reported", { withTimezone: true }),
  },
  (t) => [index("scam_entity_value_idx").on(t.value)],
);

/* ---------------------------------------------------------------- reports */
/* Community reports — the reputation signal. */

export const report = pgTable(
  "report",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entityId: uuid("entity_id")
      .notNull()
      .references(() => scamEntity.id, { onDelete: "cascade" }),
    category: text("category").notNull(), // fake_kyc, lottery, qr_debit, ...
    evidenceText: text("evidence_text"),
    reporterLabel: text("reporter_label"), // anonymous handle, no PII
    city: text("city"),
    status: reportStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("report_entity_idx").on(t.entityId)],
);

/* --------------------------------------------------------- guard sessions */
/* A live-call analysis session (Live Guard). */

export const guardSession = pgTable("guard_session", {
  id: uuid("id").primaryKey().defaultRandom(),
  callSid: text("call_sid"),
  source: text("source").notNull().default("browser"), // browser | twilio
  fromNumber: text("from_number"),
  transcript: text("transcript"),
  verdict: verdictEnum("verdict"),
  score: integer("score"),
  bullets: text("bullets"), // JSON array of summary points
  advice: text("advice"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/* ---------------------------------------------------------------- API keys */
/* Keys for the public /api/check endpoint. */

export const apiKey = pgTable("api_key", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  prefix: text("prefix").notNull(), // first chars, shown in UI
  keyHash: text("key_hash").notNull().unique(), // sha-256 of the full key
  rateLimit: integer("rate_limit").notNull().default(60), // requests / minute
  calls: integer("calls").notNull().default(0),
  lastUsed: timestamp("last_used", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/* ------------------------------------------------------------- detections */
/* Individual scam tactics detected during a guard session. */

export const detection = pgTable(
  "detection",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => guardSession.id, { onDelete: "cascade" }),
    tactic: text("tactic").notNull(),
    severity: integer("severity").notNull(), // 1..5
    quote: text("quote"),
    atSecond: integer("at_second"),
  },
  (t) => [index("detection_session_idx").on(t.sessionId)],
);

/* ------------------------------------------------------------------ types */

export type ScamEntity = typeof scamEntity.$inferSelect;
export type NewScamEntity = typeof scamEntity.$inferInsert;
export type Report = typeof report.$inferSelect;
export type GuardSession = typeof guardSession.$inferSelect;
export type Detection = typeof detection.$inferSelect;
export type ApiKey = typeof apiKey.$inferSelect;
