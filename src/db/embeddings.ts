/**
 * Builds semantic-search embeddings for every entity using Gemini, stored in a
 * pgvector table. Enables meaning-based search in the Community DB.
 *
 * Run with:  bun run db:embed   (requires DATABASE_URL + GEMINI_API_KEY)
 * Safe to re-run — it upserts.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import postgres from "postgres";
import { embedText, EMBED_DIM } from "../lib/gemini";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set.");
if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set.");

const sql = postgres(connectionString, { prepare: false });

async function main() {
  console.log("Enabling pgvector + creating embedding table...");
  await sql`CREATE EXTENSION IF NOT EXISTS vector`;
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS entity_embedding (
      entity_id uuid PRIMARY KEY REFERENCES scam_entity(id) ON DELETE CASCADE,
      embedding vector(${EMBED_DIM})
    )
  `);

  const rows = (await sql`
    SELECT e.id, e.value, e.display_name, e.type,
      coalesce(string_agg(DISTINCT r.category, ' '), '') AS cats,
      coalesce(string_agg(DISTINCT r.evidence_text, ' '), '') AS evidence
    FROM scam_entity e
    LEFT JOIN report r ON r.entity_id = e.id
    GROUP BY e.id
  `) as unknown as {
    id: string;
    value: string;
    display_name: string | null;
    type: string;
    cats: string;
    evidence: string;
  }[];

  console.log(`Embedding ${rows.length} entities...`);
  let done = 0;
  for (const row of rows) {
    const text = [row.value, row.display_name ?? "", row.type, row.cats, row.evidence]
      .filter(Boolean)
      .join(" — ");
    const vec = await embedText(text);
    const literal = `[${vec.join(",")}]`;
    await sql`
      INSERT INTO entity_embedding (entity_id, embedding)
      VALUES (${row.id}, ${literal}::vector)
      ON CONFLICT (entity_id) DO UPDATE SET embedding = EXCLUDED.embedding
    `;
    done++;
  }

  console.log(`Done. Embedded ${done} entities.`);
  await sql.end();
}

main().catch(async (e) => {
  console.error(e);
  await sql.end();
  process.exit(1);
});
