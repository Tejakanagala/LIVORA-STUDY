import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { aiConfigured, aiModel, aiModelList, aiProviderLabel } from "@/server/ai/provider";
import { todayIn } from "@/server/daily";
import { DailyTable } from "./DailyTable";
import { dailyRows, schoolGrades } from "./data";

export default async function AdminHome() {
  const a = await requireRole("admin");
  const [counts] = await sql`
    select
      (select count(*) from app_users where school_id = ${a.schoolId} and role = 'teacher')::int as teachers,
      (select count(*) from app_users where school_id = ${a.schoolId} and role = 'student')::int as students,
      (select count(*) from subjects where school_id = ${a.schoolId})::int as subjects,
      (select count(*) from bank_questions where school_id = ${a.schoolId})::int as bank,
      (select count(*) from quiz_sets where school_id = ${a.schoolId} and kind = 'subject')::int as quizzes`;
  const date = todayIn();
  const grades = await schoolGrades(a.schoolId);
  const rows = await dailyRows(grades, date);
  return (
    <div>
      <div className="page-head">
        <h1>School overview</h1>
        <span className="small muted">{a.schoolName}</span>
      </div>
      <div className="grid-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
        {[
          ["Teachers", counts.teachers, "/admin/teachers"],
          ["Students", counts.students, "/admin/students"],
          ["Subjects", counts.subjects, "/admin/subjects"],
          ["Bank questions", counts.bank, null],
          ["Teacher quizzes", counts.quizzes, null],
        ].map(([label, n, href]) => (
          <div key={String(label)} className="card stat" data-testid={`count-${String(label).toLowerCase().replace(/\s/g, "-")}`}>
            <div className="stat-value">{n}</div>
            <div className="stat-label">{href ? <Link href={String(href)}>{label}</Link> : label}</div>
          </div>
        ))}
      </div>

      <section className="section card" data-testid="ai-status">
        <h2>AI generation</h2>
        {aiConfigured() ? (
          <p className="small" style={{ margin: 0 }}>{aiProviderLabel()} is connected (model <code>{aiModel()}</code>{aiModelList().length > 1 ? <> · backups: <code>{aiModelList().filter((m) => m !== aiModel()).join(", ")}</code></> : null}). Daily Aptitude and Current Affairs sets are generated automatically for every class and validated before students see them. Teachers can generate question-bank questions.</p>
        ) : (
          <p className="small" style={{ margin: 0 }}>
            <strong>No AI key added yet.</strong> Add <code>OPENAI_API_KEY</code> (GPT), <code>GEMINI_API_KEY</code> or <code>ANTHROPIC_API_KEY</code> (Claude) to .env.local and restart to switch on AI. Until then, daily Aptitude uses the built-in rule-based generator, Current Affairs is paused (news must come from real sources), and teachers write bank questions by hand.
          </p>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Today&apos;s daily sets · {date}</h2>
          <Link href="/admin/daily" className="small">All dates</Link>
        </div>
        {grades.length ? <DailyTable rows={rows} date={date} /> : <p className="card small muted">Add subjects or students to see classes here.</p>}
      </section>
    </div>
  );
}
