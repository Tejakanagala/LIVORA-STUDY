import "server-only";
import { sql } from "./db";
import { todayIn } from "./daily";
import { weekStart } from "@/lib/dates";
import type { SessionUser } from "@/lib/auth";
import type { LeaderboardEntry } from "@/content/school/types";
import type { GradeResult } from "@/lib/records";

const TZ = () => process.env.SCHOOL_TIMEZONE || "Asia/Kolkata";

/** Store a graded score once (a retry or second device keeps the first score). */
export async function recordScore(u: SessionUser, grade: number, r: Pick<GradeResult, "quizId" | "version" | "kind" | "date" | "score" | "total">, submittedAt?: string) {
  await sql`
    insert into quiz_scores (student_id, quiz_id, version, school_id, grade, kind, quiz_date, score, total, submitted_at)
    values (${u.id}, ${r.quizId}, ${r.version}, ${u.schoolId}, ${grade}, ${r.kind}, ${r.date}, ${r.score}, ${r.total}, ${submittedAt ?? new Date().toISOString()})
    on conflict (student_id, quiz_id, version) do nothing`;
}

/** "Aarav Mehta" → "Aarav M." — classmates see first name + initial only. */
export const alias = (name: string) => {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
};

/**
 * This week's ranking for the student's own grade in their own school (all
 * sections). Stars = correct answers in quizzes submitted since Monday.
 * Students with no stars are left out, except the signed-in student.
 */
export async function gradeLeaderboard(u: SessionUser, limit = 10) {
  const week = weekStart(todayIn(TZ()));
  if (u.grade == null) return { week, entries: [] as LeaderboardEntry[] };
  const rows = await sql`
    select u.id, u.name, u.section, u.avatar_id, coalesce(sum(q.score), 0)::int as stars
    from app_users u
    left join quiz_scores q on q.student_id = u.id and (q.submitted_at at time zone ${TZ()})::date >= ${week}::date
    where u.school_id = ${u.schoolId} and u.role = 'student' and u.active and u.grade = ${u.grade}
    group by u.id
    having coalesce(sum(q.score), 0) > 0 or u.id = ${u.id}
    order by stars desc, u.name`;
  const all: LeaderboardEntry[] = rows.map((r) => ({
    alias: r.id === u.id ? `${u.firstName} (you)` : alias(r.name),
    stars: r.stars,
    avatarId: r.avatar_id ?? null,
    section: r.section ?? undefined,
    me: r.id === u.id,
  }));
  const top = all.slice(0, limit);
  const mine = all.find((e) => e.me);
  return { week, entries: mine && !top.includes(mine) ? [...top, mine] : top, total: all.length };
}
