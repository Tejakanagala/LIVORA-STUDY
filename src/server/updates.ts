import "server-only";
import { sql } from "./db";
import type { SessionUser } from "@/lib/auth";
import { toStudent } from "@/lib/auth";
import type { Exam, Notice, SchoolEvent } from "@/content/school/types";
import { sampleLeaderboardFor, sampleResultsFor } from "@/content/school/updates";

const iso = (d: string | Date) => (typeof d === "string" ? d.slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
const lines = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);

/** School updates relevant to this student's school and grade. */
export async function updatesFor(u: SessionUser) {
  const grade = u.grade ?? -1;
  const [events, exams, notices] = await Promise.all([
    sql`select * from school_events where school_id = ${u.schoolId} and (grades is null or ${grade} = any(grades)) order by date`,
    sql`select * from exams where school_id = ${u.schoolId} and grade = ${grade} order by date, subject`,
    sql`select * from notices where school_id = ${u.schoolId} and (grades is null or ${grade} = any(grades)) order by date desc, created_at desc`,
  ]);
  const classId = toStudent(u).classId;
  return {
    events: events.map((e): SchoolEvent => ({
      id: e.id, title: e.title, date: iso(e.date), time: e.time ?? undefined, venue: e.venue,
      banner: e.banner === "science-fair" ? "science-fair" : undefined, summary: e.summary, details: lines(e.details), classIds: "all", sample: true,
    })),
    exams: exams.map((e): Exam => ({ id: e.id, subject: e.subject, date: iso(e.date), time: e.time ?? undefined, note: e.note ?? undefined, classIds: [classId], sample: true })),
    notices: notices.map((n): Notice => ({
      id: n.id, kind: n.kind, title: n.title, body: lines(n.body), date: iso(n.date),
      link: n.link_href ? { href: n.link_href, label: n.link_label || "Open" } : undefined, classIds: "all", sample: true,
    })),
    results: sampleResultsFor(classId),
    leaderboard: sampleLeaderboardFor(classId),
  };
}
