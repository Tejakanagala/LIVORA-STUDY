import { NextResponse } from "next/server";
import { activeGrades, ensureDailySets, todayIn } from "@/server/daily";

// Scheduled pre-generation of today's daily sets for every grade with students.
// Call once a day (e.g. Vercel Cron, Supabase pg_cron + pg_net, or any scheduler):
//   GET /api/cron/daily   with header  Authorization: Bearer <CRON_SECRET>
// Pages also generate on demand, so this only makes the first visit faster.
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const date = todayIn();
  const grades = await activeGrades();
  for (const g of grades) await ensureDailySets(g, date);
  return NextResponse.json({ date, grades });
}
