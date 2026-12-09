import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { requireRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { resetPassword, saveAssignments, setActive } from "../../actions";

export default async function TeacherPage({ params }: { params: Promise<{ id: string }> }) {
  const a = await requireRole("admin");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [t] = await sql`select id, name, login_id, active from app_users where id = ${id} and school_id = ${a.schoolId} and role = 'teacher'`;
  if (!t) notFound();
  const subjects = await sql`select id, name, grades from subjects where school_id = ${a.schoolId} order by name`;
  const assigned = await sql`select subject_id, grade from teacher_assignments where teacher_id = ${id}`;
  const has = (s: string, g: number) => assigned.some((x) => x.subject_id === s && x.grade === g);
  const grades = [...new Set(subjects.flatMap((s) => s.grades as number[]))].sort((x, y) => x - y);
  return (
    <div>
      <Link href="/admin/teachers" className="small">← Teachers</Link>
      <div className="page-head" style={{ marginTop: 8 }}>
        <h1>{t.name}</h1>
        <span className="small muted mono">{t.login_id} · {t.active ? "active" : "turned off"}</span>
      </div>
      <section className="card" aria-labelledby="assign-title">
        <h2 id="assign-title">Classes and subjects this teacher can access</h2>
        <p className="small muted">The teacher only sees question banks and quizzes for the ticked class + subject pairs.</p>
        <ActionForm action={saveAssignments} submitLabel="Save access" testId="assignments-form" resetOnSuccess={false}>
          <input type="hidden" name="id" value={t.id} />
          <div className="table-wrap" style={{ marginBottom: 12 }}>
            <table className="table">
              <thead><tr><th scope="col">Subject</th>{grades.map((g) => <th key={g} scope="col">Class {g}</th>)}</tr></thead>
              <tbody>
                {subjects.map((s) => (
                  <tr key={s.id}>
                    <th scope="row" style={{ textTransform: "none", fontSize: "0.92rem", color: "var(--navy)", background: "#fff" }}>{s.name}</th>
                    {grades.map((g) => (
                      <td key={g}>
                        {(s.grades as number[]).includes(g) ? (
                          <input type="checkbox" name="assign" value={`${s.id}|${g}`} defaultChecked={has(s.id, g)} aria-label={`Class ${g} ${s.name}`} />
                        ) : (
                          <span className="xs muted">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ActionForm>
      </section>
      <section className="section card split">
        <div>
          <h2>Password</h2>
          <ActionForm action={resetPassword} submitLabel="Reset password" confirmLabel="Confirm reset" small>
            <input type="hidden" name="id" value={t.id} />
          </ActionForm>
        </div>
        <div>
          <h2>Account</h2>
          <ActionForm action={setActive} submitLabel={t.active ? "Turn off sign-in" : "Turn on sign-in"} confirmLabel={t.active ? "Confirm turn off" : undefined} danger={t.active} small>
            <input type="hidden" name="id" value={t.id} />
            <input type="hidden" name="active" value={t.active ? "false" : "true"} />
          </ActionForm>
        </div>
      </section>
    </div>
  );
}
