// Turn database / configuration failures into plain setup instructions.
// Messages never include the connection string or passwords.

export const TENANT_RE = /tenant(\/| or )user .*not found/i;
export const TENANT_HELP =
  "Supabase's pooler doesn't know this project on that host. Pooler hosts differ by project (aws-0-… vs aws-1-…, and the region), so don't retype it: in Supabase → Connect → Transaction pooler, copy the whole string and paste it as DATABASE_URL. The user part must be postgres.<project-ref>.";

export function setupProblem(e: unknown): string | null {
  const err = e as { code?: string; message?: string; hostname?: string };
  const msg = String(err?.message ?? e);
  const url = process.env.DATABASE_URL ?? "";
  if (!url || err?.hostname === "missing-database-url.invalid")
    return "The server has no DATABASE_URL. Create a file named .env.local next to package.json with DATABASE_URL=<your Supabase connection string>, then restart the server.";
  if (url.includes("[YOUR-PASSWORD]")) return "DATABASE_URL still contains [YOUR-PASSWORD]. Replace it with your Supabase database password, then restart the server.";
  if (msg.includes("AUTH_SECRET")) return "AUTH_SECRET is not set. Add AUTH_SECRET=<a long random string> to .env.local, then restart the server.";
  // Supabase's pooler reports this with code ENOTFOUND, so check it before the DNS case below.
  if (TENANT_RE.test(msg)) return TENANT_HELP;
  if (err?.code === "ENOTFOUND" || err?.code === "EAI_AGAIN") return `Can't find the database host (${err.hostname}). Copy the connection string again from Supabase → Connect, then restart the server.`;
  if (err?.code === "ECONNREFUSED" || err?.code === "ETIMEDOUT" || /CONNECT_TIMEOUT|timeout/i.test(msg)) return "Can't connect to the database. Check DATABASE_URL (use the Transaction pooler string, port 6543) and your internet connection.";
  if (err?.code === "28P01" || /password authentication failed/i.test(msg)) return "The database password in DATABASE_URL is wrong. If it contains symbols like @ # / ? %, write them URL-encoded (e.g. @ → %40).";
  if (err?.code === "42P01" || /relation .* does not exist/i.test(msg)) return "The database tables aren't created yet. Run: npm run db:setup";
  if (err?.code === "3D000") return "The database named in DATABASE_URL doesn't exist. Use the connection string from Supabase → Connect.";
  return null;
}
