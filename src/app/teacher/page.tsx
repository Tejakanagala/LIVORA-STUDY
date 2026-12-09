import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { todayIn } from "@/server/daily";
import { BANK_LIMIT } from "@/lib/bank";

export default async function TeacherHome() {
  const t = await requireRole("teacher");
  const today = todayIn();
  const classes = await sql`
    select s.id as subject_id, s.name, a.grade,
      (select count(*) from bank_questions b where b.school_id = s.school_id and b.subject_id = s.id and b.grade = a.grade)::int as bank,
      (select count(*) from quiz_sets q where q.school_id = s.school_id and q.subject_id = s.id and q.grade = a.grade and q.date = ${today})::int as today_quiz,
      (select count(*) from app_users u where u.school_id = s.school_id and u.role = 'student' and u.active and u.grade = a.grade)::int as students
    from teacher_assignments a join subjects s on s.id = a.subject_id
    where a.teacher_id = ${t.id} and s.school_id = ${t.schoolId}
    order by a.grade, s.name`;
  return (
    <div>
      <div className="page-head"><h1>Hello, {t.firstName}</h1><span className="small muted">You can work on the classes your admin assigned to you.</span></div>
      {classes.length === 0 ? (
        <div className="card">No classes assigned yet. Ask your school admin to assign classes and subjects.</div>
      ) : (
        <div className="grid-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
          {classes.map((c) => (
            <Link key={`${c.subject_id}-${c.grade}`} href={`/teacher/class/${c.subject_id}/${c.grade}`} className="card" style={{ textDecoration: "none", color: "inherit" }} data-testid={`class-${c.name}-${c.grade}`}>
              <div className="eyebrow">Class {c.grade} · {c.students} students</div>
              <h2 style={{ margin: "4px 0 8px" }}>{c.name}</h2>
              <div className="meter small"><span className="bar"><span style={{ width: `${(c.bank / BANK_LIMIT) * 100}%` }} /></span>{c.bank}/{BANK_LIMIT} in question bank</div>
              <div className="small" style={{ marginTop: 6 }}>{c.today_quiz ? <span className="status status-published">today&apos;s quiz published</span> : <span className="status status-missing">no quiz today</span>}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
