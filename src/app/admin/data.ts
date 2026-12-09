import "server-only";
import { sql } from "@/server/db";
import type { DailyRow } from "./DailyTable";

/** Grades this school teaches (from subjects and students). */
export async function schoolGrades(schoolId: string): Promise<number[]> {
  const rows = await sql`
    select distinct g from (
      select unnest(grades) as g from subjects where school_id = ${schoolId}
      union select grade from app_users where school_id = ${schoolId} and role = 'student' and grade is not null
    ) x order by g`;
  return rows.map((r) => r.g as number);
}

export async function dailyRows(grades: number[], date: string): Promise<DailyRow[]> {
  const sets = await sql`select id, grade, kind, status, source, title, version, meta from quiz_sets where school_id is null and date = ${date} and kind in ('aptitude','current-affairs') and grade = any(${grades})`;
  return grades.flatMap((g) =>
    (["aptitude", "current-affairs"] as const).map((kind): DailyRow => {
      const r = sets.find((s) => s.grade === g && s.kind === kind);
      if (!r) return { grade: g, kind, status: "missing" };
      const m = r.meta ?? {};
      return { grade: g, kind, id: r.id, status: r.status, source: r.source, title: r.title, version: r.version, note: m.error ?? m.reason ?? m.aiError ?? m.note };
    }),
  );
}
