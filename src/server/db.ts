import "server-only";
import postgres from "postgres";

// One shared connection pool. DATABASE_URL is the Supabase Postgres
// connection string (Project → Connect). `prepare: false` keeps it compatible
// with Supabase's transaction pooler (port 6543).
declare global {
  // eslint-disable-next-line no-var
  var __livoraSql: ReturnType<typeof postgres> | undefined;
}

export function dbConfigured() {
  return !!process.env.DATABASE_URL;
}

export const sql: ReturnType<typeof postgres> =
  globalThis.__livoraSql ??
  (globalThis.__livoraSql = postgres(process.env.DATABASE_URL || "postgres://user@missing-database-url.invalid/none", {
    prepare: false,
    max: Number(process.env.DB_POOL_MAX || 5),
    idle_timeout: 20,
    connect_timeout: 15,
    ssl: process.env.DATABASE_SSL === "disable" || /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || "") ? false : "require",
    onnotice: () => {},
    // Return DATE columns as plain "YYYY-MM-DD" strings (no timezone shifts).
    types: { date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x } },
  }));
