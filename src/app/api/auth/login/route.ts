import { NextResponse } from "next/server";
import { sql } from "@/server/db";
import { verifyPassword } from "@/server/passwords";
import { setupProblem } from "@/server/setup-errors";
import { createSessionValue, homeFor, loadUser, SESSION_COOKIE, sessionCookieOptions, toStudent } from "@/lib/auth";
import { getSetForGrading } from "@/content/catalog";
import { gradeSet } from "@/lib/grading";
import { newBadgesFor } from "@/lib/rewards";
import { recordScore } from "@/server/leaderboard";
import type { SessionUser } from "@/lib/auth";
import type { OptionId } from "@/content/types";
import type { SubmittedAttempt } from "@/lib/records";

// One sign-in for students, teachers and admins: school code + user ID + password.
// Basic per-IP+account throttling (in memory; use a shared store when scaling out).
const attempts = new Map<string, { n: number; until: number }>();
const WINDOW = 5 * 60_000, LIMIT = 8;

export async function POST(req: Request) {
  try {
    return await login(req);
  } catch (e) {
    const problem = setupProblem(e);
    console.error(`[login] ${problem ?? "unexpected error"}`, problem ? "" : e);
    return NextResponse.json(
      { error: problem ? `Sign-in is not set up on this server yet: ${problem}` : "Something went wrong on the server. Please try again." },
      { status: problem ? 503 : 500 },
    );
  }
}

async function login(req: Request) {
  let body: { schoolCode?: string; studentId?: string; userId?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const schoolCode = (body.schoolCode ?? "").trim().toUpperCase();
  const loginId = (body.userId ?? body.studentId ?? "").trim().toUpperCase();
  const password = body.password ?? "";
  if (!schoolCode || !loginId || !password)
    return NextResponse.json({ error: "Enter your school code, user ID and password." }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `${ip}|${schoolCode}|${loginId}`;
  const a = attempts.get(key);
  if (a && a.n >= LIMIT && a.until > Date.now())
    return NextResponse.json({ error: "Too many attempts. Wait a few minutes, then try again." }, { status: 429 });

  await new Promise((r) => setTimeout(r, 350)); // uniform delay; also lets the loading state show
  const rows = await sql`
    select u.id, u.password_hash, u.active from app_users u join schools s on s.id = u.school_id
    where s.code = ${schoolCode} and u.login_id = ${loginId}`;
  const row = rows[0];
  const ok = row && row.active && verifyPassword(password, row.password_hash);
  if (!ok) {
    const cur = a && a.until > Date.now() ? a : { n: 0, until: Date.now() + WINDOW };
    attempts.set(key, { n: cur.n + 1, until: cur.until });
    return NextResponse.json(
      { error: row && !row.active ? "This account is turned off. Ask your school admin." : "School code, user ID or password is incorrect. Check them and try again." },
      { status: 401 },
    );
  }
  attempts.delete(key);
  const user = (await loadUser(row.id))!;
  const student = user.role === "student" ? toStudent(user) : null;
  const seed = student && user.schoolCode === "LIV-DEMO" && user.loginId === "S8A-002" && process.env.DEMO_SEED !== "0" ? await buildSeed(student.studentId, user) : null;

  const res = NextResponse.json({ role: user.role, redirect: homeFor(user.role), student, seed });
  const https = new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
  res.cookies.set(SESSION_COOKIE, createSessionValue(user.id), sessionCookieOptions(https));
  return res;
}

/** DEMO: sample history for the returning-student account (yesterday's three sets, reviewed). */
async function buildSeed(studentId: string, user: SessionUser) {
  const day = "2026-12-07";
  const plan: [string, OptionId[]][] = [
    [`g8-${day}-current-affairs`, ["b", "c", "a", "d", "b"]],
    [`g8-${day}-aptitude`, ["b", "c", "d", "a", "a"]],
    [`g8-${day}-ncert`, ["b", "c", "a", "a", "a"]],
  ];
  const attemptsOut: SubmittedAttempt[] = [];
  const badges: { id: string; earnedAt: string; attemptKey: string }[] = [];
  for (const [i, [quizId, picks]] of plan.entries()) {
    const set = await getSetForGrading(quizId, 1);
    if (!set) continue;
    const answers = Object.fromEntries(set.questions.map((q, j) => [q.id, picks[j]]));
    const at = `${day}T${String(10 + i).padStart(2, "0")}:00:00+05:30`;
    const attempt: SubmittedAttempt = { ...gradeSet(set, answers, new Date(at)), studentId, submittedAt: at, reviewedAt: at };
    attemptsOut.push(attempt);
    await recordScore(user, set.grade, attempt, at);
    for (const b of newBadgesFor(attempt, badges.map((x) => x.id))) badges.push({ id: b.id, earnedAt: at, attemptKey: `${studentId}:${quizId}:v1` });
  }
  return { attempts: attemptsOut, badges };
}
