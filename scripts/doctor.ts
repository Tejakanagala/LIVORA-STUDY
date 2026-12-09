/**
 * npm run doctor — checks that this machine is ready to run Livora Study.
 * Prints a ✓ / ✗ line per check with the fix for anything wrong.
 */
import { existsSync, readFileSync } from "node:fs";
import postgres from "postgres";
import { TENANT_HELP, TENANT_RE } from "../src/server/setup-errors";

let failed = 0;
const ok = (m: string) => console.log(`  ✓ ${m}`);
const bad = (m: string, fix: string) => {
  failed++;
  console.log(`  ✗ ${m}\n      → ${fix}`);
};
const info = (m: string) => console.log(`  • ${m}`);

console.log("\nLivora Study — setup check\n");

// 1. env file
if (existsSync(".env.local")) ok(".env.local found");
else if (existsSync(".env.local.txt")) bad("Found .env.local.txt instead of .env.local", "Rename it to exactly .env.local (Windows may hide the .txt ending — turn on 'File name extensions' in Explorer).");
else bad(".env.local not found in this folder", "Copy .env.example to .env.local (same folder as package.json) and fill it in.");

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

// 2. DATABASE_URL shape
const url = process.env.DATABASE_URL ?? "";
let parsed: URL | null = null;
if (!url) bad("DATABASE_URL is empty", "Paste your Supabase connection string (Supabase → your project → Connect → Transaction pooler).");
else if (url.includes("[YOUR-PASSWORD]")) bad("DATABASE_URL still contains [YOUR-PASSWORD]", "Replace [YOUR-PASSWORD] (including the brackets) with your database password.");
else {
  try {
    parsed = new URL(url);
    if (!/^postgres(ql)?:$/.test(parsed.protocol)) throw new Error("protocol");
    ok(`DATABASE_URL points to ${parsed.hostname}:${parsed.port || 5432}`);
    if (parsed.hostname.includes("pooler.supabase.com") && parsed.port !== "6543") info("Tip: the Transaction pooler uses port 6543.");
    if (parsed.hostname.includes("pooler.supabase.com") && !parsed.username.includes(".")) bad("Pooler user should look like postgres.<project-ref>", "Copy the connection string again from Supabase → Connect.");
  } catch {
    bad("DATABASE_URL is not a valid connection string", "If your password has symbols like @ # / ? %, URL-encode them (e.g. @ → %40, # → %23), or reset the DB password to letters and numbers.");
  }
}

// 3. other settings
if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) ok("AUTH_SECRET is set");
else bad("AUTH_SECRET missing or too short", "Add AUTH_SECRET=<at least 16 random characters> to .env.local (needed for npm start).");
{
  const keys = [
    ["openai", "OPENAI_API_KEY", process.env.OPENAI_MODEL || "gpt-6.2-astra, gpt-5.5"],
    ["gemini", "GEMINI_API_KEY", process.env.GEMINI_MODEL || "gemini-3.5-flash, gemini-3.5-flash-lite, gemini-2.5-flash"],
    ["claude", "ANTHROPIC_API_KEY", process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5"],
  ] as const;
  const set = keys.filter(([, k]) => process.env[k]);
  for (const [, k, m] of set) ok(`${k} is set (models: ${m})`);
  const want = (process.env.AI_PROVIDER || "").toLowerCase();
  const alias: Record<string, string> = { gpt: "openai", chatgpt: "openai", anthropic: "claude", google: "gemini" };
  const chosen = alias[want] ?? want;
  if (!set.length) info("No AI key set yet — the app runs; AI features stay off until you add OPENAI_API_KEY, GEMINI_API_KEY or ANTHROPIC_API_KEY.");
  else if (chosen && !set.some(([p]) => p === chosen)) bad(`AI_PROVIDER=${process.env.AI_PROVIDER} but that provider's key isn't set`, `Add its key, or change AI_PROVIDER to one of: ${set.map(([p]) => p).join(", ")}.`);
  else ok(`AI provider in use: ${chosen || set[0][0]}`);
}

// 4. database connection + tables
(async () => {
  if (parsed) {
    const local = /localhost|127\.0\.0\.1/.test(url);
    const sql = postgres(url, { prepare: false, ssl: local || process.env.DATABASE_SSL === "disable" ? false : "require", connect_timeout: 10, onnotice: () => {} });
    try {
      await sql`select 1`;
      ok("Connected to the database");
      const t = await sql`select to_regclass('public.app_users') as users, to_regclass('public.quiz_sets') as quizzes, to_regclass('public.school_banners') as banners`;
      if (!t[0].users || !t[0].quizzes) bad("Tables are not created yet", "Run: npm run db:setup");
      else if (!t[0].banners) bad("The v2.3 update (avatars, leaderboard, banners) isn't applied to this database yet", "Run: npm run db:setup");
      else {
        ok("Tables exist (including v2.3)");
        const [c] = await sql`select (select count(*) from schools)::int as schools, (select count(*) from app_users)::int as users`;
        if (!c.users) bad("No schools or users yet", "Run: npm run db:seed");
        else ok(`${c.schools} school(s), ${c.users} user(s)`);
      }
    } catch (e) {
      const err = e as { code?: string; message?: string };
      const m = String(err.message ?? e);
      if (TENANT_RE.test(m)) bad("Supabase's pooler doesn't recognise this project on that host", TENANT_HELP);
      else if (err.code === "ENOTFOUND") bad(`Can't find host ${parsed.hostname}`, "Copy the connection string again from Supabase → Connect.");
      else if (err.code === "28P01" || /password authentication failed/i.test(m)) bad("Wrong database password", "Fix the password in DATABASE_URL (URL-encode symbols) or reset it in Supabase → Project Settings → Database.");
      else if (/timeout|ECONNREFUSED|ETIMEDOUT/i.test(m + err.code)) bad("Couldn't reach the database", "Check your internet connection and that you used the Transaction pooler string (port 6543).");
      else bad(`Database error: ${m}`, "Check DATABASE_URL.");
    } finally {
      await sql.end({ timeout: 2 });
    }
  }
  console.log(failed ? `\n${failed} problem(s) found. Fix them, then restart the server (env files are read at startup).\n` : "\nAll good. Start with: npm run dev\n");
  process.exitCode = failed ? 1 : 0;
})();
