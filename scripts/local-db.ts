/**
 * npm run dev:local — run Livora Study with a built-in local Postgres (no Supabase).
 *
 * The first run downloads nothing extra (Postgres binaries come with npm install via
 * the `embedded-postgres` package), creates a database in ./.livora-db, creates the
 * tables and the demo school, then starts `next dev`. Data persists between runs.
 * Press Ctrl+C to stop both the app and the database.
 *
 *   npm run dev:local              database + app
 *   npm run dev:local -- --db-only database only (for running npm start yourself)
 *
 * Optional env: LIVORA_DB_DIR (data folder), LIVORA_DB_PORT (default 54329).
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawn, type ChildProcess } from "node:child_process";
import { createRequire } from "node:module";
import EmbeddedPostgres from "embedded-postgres";

const require = createRequire(import.meta.url);
const dataDir = path.resolve(process.env.LIVORA_DB_DIR || ".livora-db");
const port = Number(process.env.LIVORA_DB_PORT || 54329);
const password = "livora-local";
const dbOnly = process.argv.includes("--db-only");
const databaseUrl = `postgres://postgres:${password}@localhost:${port}/livora`;

// "C" locale + UTF-8 exists on every OS (Windows, macOS, Linux); the package's default
// en_US.UTF-8 is missing on many machines and makes first-time setup fail.
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password,
  port,
  persistent: true,
  initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
  onLog: () => {},
});
let app: ChildProcess | null = null;
let stopping = false;

async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  console.log("\nStopping…");
  app?.kill();
  try {
    await pg.stop();
  } catch {
    /* already stopped */
  }
  process.exit(code);
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());

(async () => {
  try {
    if (!existsSync(path.join(dataDir, "PG_VERSION"))) {
      console.log(`Creating a local database in ${dataDir} (first run only)…`);
      await pg.initialise();
    }
    await pg.start();
    try {
      await pg.createDatabase("livora");
    } catch {
      /* already exists */
    }
    console.log(`Local Postgres running on port ${port}.`);

    // Tables + demo school (both are safe to repeat).
    process.env.DATABASE_URL = databaseUrl;
    const db = await import("./db");
    await db.migrate();
    await db.seed();
    await db.closeDb();

    const env = { ...process.env, DATABASE_URL: databaseUrl };
    if (existsSync(".env.local") && /^\s*DATABASE_URL\s*=\s*\S+/m.test(readFileSync(".env.local", "utf8")))
      console.log("Note: .env.local has a DATABASE_URL; it is ignored while dev:local runs.");

    if (dbOnly) {
      console.log(`\nDatabase only. In another terminal:\n  set DATABASE_URL=${databaseUrl}   (Windows cmd)\n  $env:DATABASE_URL="${databaseUrl}"   (PowerShell)\n  export DATABASE_URL=${databaseUrl}   (macOS/Linux)\nPress Ctrl+C here to stop the database.`);
      return;
    }
    console.log("\nStarting the app… open http://localhost:3000 (school code LIV-DEMO)\n");
    app = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "dev"], { stdio: "inherit", env });
    app.on("exit", (code) => void stop(code ?? 0));
  } catch (e) {
    console.error("\nCouldn't start the local database:", e instanceof Error ? e.message : e);
    console.error("If port", port, "is busy, set LIVORA_DB_PORT to another port and try again.");
    await stop(1);
  }
})();
