import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;

let _db: DB | null = null;

function init(): DB {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and add your Supabase connection string.",
    );
  }
  // Supabase pooler doesn't support prepared statements. idle_timeout closes
  // idle connections so a stale one the server already dropped is never reused
  // (the cause of "db not connected" after a few idle minutes).
  const client = postgres(connectionString, {
    prepare: false,
    idle_timeout: 20,
    max_lifetime: 60 * 30,
    connect_timeout: 15,
    max: 5,
  });
  return drizzle(client, { schema });
}

// Lazy proxy: importing this module never throws; the connection is only
// created on first actual query, so build-time imports stay safe.
export const db = new Proxy({} as DB, {
  get(_target, prop, receiver) {
    if (!_db) _db = init();
    const value = Reflect.get(_db as object, prop, receiver);
    return typeof value === "function" ? value.bind(_db) : value;
  },
});

export { schema };
