/**
 * Seeds the database with realistic Indian fraud data.
 * Run with:  npm run db:seed   (requires DATABASE_URL in .env.local)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import { createHash } from "crypto";
import * as schema from "./schema";
import { scamEntity, report, guardSession, detection, apiKey } from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set. Add it to .env.local first.");
}

const client = postgres(connectionString, { prepare: false });
const db = drizzle(client, { schema });

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

type Seed = {
  type: "upi" | "phone" | "url" | "domain";
  value: string;
  displayName?: string;
  isFlagged?: boolean;
  reports: { category: string; daysAgo: number; city: string; evidence?: string }[];
};

const SEEDS: Seed[] = [
  {
    type: "upi",
    value: "sbi-kyc@oksbi",
    displayName: "SBI KYC UPDATE",
    isFlagged: true,
    reports: [
      { category: "fake_kyc", daysAgo: 1, city: "Jabalpur", evidence: "Asked to update KYC or account blocks in 24h" },
      { category: "fake_kyc", daysAgo: 2, city: "Indore" },
      { category: "fake_kyc", daysAgo: 2, city: "Bhopal" },
      { category: "fake_kyc", daysAgo: 4, city: "Gwalior" },
      { category: "impersonation", daysAgo: 5, city: "Sagar" },
      { category: "fake_kyc", daysAgo: 6, city: "Rewa" },
      { category: "fake_kyc", daysAgo: 9, city: "Satna" },
    ],
  },
  {
    type: "phone",
    value: "+919876500011",
    displayName: "Fake bank executive",
    isFlagged: true,
    reports: [
      { category: "impersonation", daysAgo: 1, city: "Jabalpur", evidence: "Caller claimed to be from bank, asked for OTP" },
      { category: "impersonation", daysAgo: 3, city: "Gwalior" },
      { category: "impersonation", daysAgo: 3, city: "Ratlam" },
      { category: "refund_scam", daysAgo: 7, city: "Dewas" },
      { category: "impersonation", daysAgo: 8, city: "Indore" },
    ],
  },
  {
    type: "url",
    value: "http://sbi-kyc-update.in/verify",
    displayName: "Look-alike SBI domain",
    isFlagged: true,
    reports: [
      { category: "fake_kyc", daysAgo: 2, city: "Bhopal" },
      { category: "fake_kyc", daysAgo: 4, city: "Sagar" },
      { category: "fake_kyc", daysAgo: 10, city: "Gwalior" },
    ],
  },
  {
    type: "upi",
    value: "kbc-lottery@ybl",
    displayName: "KBC Lottery Winner",
    isFlagged: true,
    reports: [
      { category: "lottery", daysAgo: 1, city: "Satna", evidence: "You won 25 lakh, pay processing fee" },
      { category: "lottery", daysAgo: 3, city: "Rewa" },
      { category: "lottery", daysAgo: 6, city: "Jabalpur" },
      { category: "lottery", daysAgo: 12, city: "Ratlam" },
    ],
  },
  {
    type: "phone",
    value: "+919812345678",
    displayName: "Electricity bill scam",
    reports: [
      { category: "electricity_bill", daysAgo: 2, city: "Gwalior", evidence: "Power will be cut tonight, pay now" },
      { category: "electricity_bill", daysAgo: 5, city: "Ujjain" },
      { category: "electricity_bill", daysAgo: 11, city: "Sagar" },
    ],
  },
  {
    type: "upi",
    value: "quickloan-approve@paytm",
    displayName: "Instant Loan App",
    reports: [
      { category: "loan_app", daysAgo: 3, city: "Dewas" },
      { category: "loan_app", daysAgo: 8, city: "Indore" },
    ],
  },
  {
    type: "upi",
    value: "courier-customs@apl",
    displayName: "Courier customs fee",
    reports: [
      { category: "courier_scam", daysAgo: 4, city: "Katni" },
      { category: "courier_scam", daysAgo: 9, city: "Gwalior" },
    ],
  },
  {
    type: "phone",
    value: "+919900112233",
    displayName: "Work-from-home job scam",
    reports: [
      { category: "job_scam", daysAgo: 2, city: "Ratlam", evidence: "Pay registration for guaranteed job" },
      { category: "job_scam", daysAgo: 7, city: "Rewa" },
      { category: "job_scam", daysAgo: 14, city: "Satna" },
    ],
  },
  {
    type: "url",
    value: "http://rbi-refund-portal.com",
    displayName: "Fake RBI refund portal",
    reports: [
      { category: "refund_scam", daysAgo: 5, city: "Ujjain" },
      { category: "refund_scam", daysAgo: 13, city: "Gwalior" },
    ],
  },
  {
    type: "phone",
    value: "+919811223344",
    displayName: "Digital arrest scam",
    isFlagged: true,
    reports: [
      { category: "impersonation", daysAgo: 1, city: "Jabalpur", evidence: "Caller posed as CBI, threatened arrest unless money paid" },
      { category: "impersonation", daysAgo: 2, city: "Indore" },
      { category: "impersonation", daysAgo: 4, city: "Bhopal" },
      { category: "impersonation", daysAgo: 6, city: "Gwalior" },
    ],
  },
  {
    type: "upi",
    value: "electricity-bill@ybl",
    displayName: "MP electricity bill",
    reports: [
      { category: "electricity_bill", daysAgo: 1, city: "Jabalpur" },
      { category: "electricity_bill", daysAgo: 3, city: "Sagar" },
      { category: "electricity_bill", daysAgo: 5, city: "Rewa" },
    ],
  },
  {
    type: "url",
    value: "http://upi-reward-claim.in",
    displayName: "Fake cashback reward",
    reports: [
      { category: "lottery", daysAgo: 2, city: "Indore" },
      { category: "refund_scam", daysAgo: 8, city: "Ujjain" },
    ],
  },
  {
    type: "phone",
    value: "+919700556677",
    displayName: "Fake customer care",
    isFlagged: true,
    reports: [
      { category: "impersonation", daysAgo: 1, city: "Bhopal", evidence: "Fake Paytm customer care asked to install AnyDesk" },
      { category: "impersonation", daysAgo: 3, city: "Jabalpur" },
      { category: "impersonation", daysAgo: 7, city: "Katni" },
    ],
  },
  {
    type: "upi",
    value: "trading-profit@oksbi",
    displayName: "Investment / trading scam",
    reports: [
      { category: "job_scam", daysAgo: 2, city: "Indore" },
      { category: "lottery", daysAgo: 6, city: "Dewas" },
      { category: "refund_scam", daysAgo: 11, city: "Bhopal" },
    ],
  },
  {
    type: "upi",
    value: "pmkisan-yojana@apl",
    displayName: "Fake govt scheme (PM-Kisan)",
    reports: [
      { category: "fake_kyc", daysAgo: 3, city: "Rewa" },
      { category: "fake_kyc", daysAgo: 9, city: "Satna" },
    ],
  },
  {
    type: "phone",
    value: "+919655443322",
    displayName: "Loan-app harassment",
    reports: [
      { category: "loan_app", daysAgo: 4, city: "Gwalior" },
      { category: "loan_app", daysAgo: 10, city: "Ratlam" },
    ],
  },
  {
    type: "upi",
    value: "merchant.legit@oksbi",
    displayName: "Verified merchant",
    reports: [], // a clean entity, used to show "looks safe"
  },
];

function computeRisk(reportCount: number, isFlagged: boolean, recent: number) {
  if (isFlagged && reportCount > 0) return Math.min(99, 70 + reportCount * 3 + recent * 2);
  if (reportCount === 0) return 5;
  return Math.min(95, reportCount * 8 + recent * 4);
}

async function main() {
  console.log("Clearing existing data...");
  await db.execute(sql`TRUNCATE TABLE detection, guard_session, report, scam_entity RESTART IDENTITY CASCADE`);

  console.log("Seeding entities and reports...");
  for (const s of SEEDS) {
    const recent = s.reports.filter((r) => r.daysAgo <= 7).length;
    const lastReported = s.reports.length
      ? daysAgo(Math.min(...s.reports.map((r) => r.daysAgo)))
      : null;

    const [entity] = await db
      .insert(scamEntity)
      .values({
        type: s.type,
        value: s.value,
        displayName: s.displayName,
        isFlagged: s.isFlagged ?? false,
        reportCount: s.reports.length,
        riskScore: computeRisk(s.reports.length, s.isFlagged ?? false, recent),
        lastReported,
      })
      .returning();

    if (s.reports.length) {
      await db.insert(report).values(
        s.reports.map((r) => ({
          entityId: entity.id,
          category: r.category,
          evidenceText: r.evidence ?? null,
          city: r.city,
          reporterLabel: `user_${Math.abs(hash(r.city + r.daysAgo)) % 9999}`,
          status: (s.isFlagged ? "verified" : "pending") as "verified" | "pending",
          createdAt: daysAgo(r.daysAgo),
        })),
      );
    }
  }

  console.log("Seeding a sample Live Guard session...");
  const [session] = await db
    .insert(guardSession)
    .values({
      callSid: "CA_demo_seed_0001",
      fromNumber: "+919876500011",
      verdict: "scam",
      score: 94,
      transcript:
        "Hello, I am calling from SBI. Your KYC has expired and your account will be blocked in 30 minutes. Please share the OTP you just received to verify your identity.",
      createdAt: daysAgo(1),
    })
    .returning();

  await db.insert(detection).values([
    { sessionId: session.id, tactic: "authority_impersonation", severity: 4, quote: "I am calling from SBI", atSecond: 4 },
    { sessionId: session.id, tactic: "urgency_pressure", severity: 4, quote: "account will be blocked in 30 minutes", atSecond: 9 },
    { sessionId: session.id, tactic: "otp_request", severity: 5, quote: "share the OTP you just received", atSecond: 15 },
  ]);

  console.log("Seeding a demo API key...");
  const DEMO_KEY = "flk_demo_key_2026";
  await db.insert(apiKey).values({
    name: "Demo key",
    prefix: DEMO_KEY.slice(0, 12),
    keyHash: createHash("sha256").update(DEMO_KEY).digest("hex"),
    rateLimit: 120,
  });

  const counts = await db.execute(sql`SELECT count(*)::int AS n FROM scam_entity`);
  console.log(`Done. Entities: ${(counts as unknown as { n: number }[])[0]?.n}`);
  console.log(`Demo API key for /api/check: ${DEMO_KEY}`);
  await client.end();
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i);
  return h;
}

main().catch(async (e) => {
  console.error(e);
  await client.end();
  process.exit(1);
});
