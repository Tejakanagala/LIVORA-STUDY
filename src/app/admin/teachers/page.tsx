import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { requireRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { createTeacher } from "../actions";

export default async function TeachersPage() {
  const a = await requireRole("admin");
  const teachers = await sql`
    select u.id, u.name, u.login_id, u.active,
      coalesce(json_agg(json_build_object('subject', s.name, 'grade', t.grade) order by t.grade, s.name) filter (where t.grade is not null), '[]') as assigned
    from app_users u
    left join teacher_assignments t on t.teacher_id = u.id
    left join subjects s on s.id = t.subject_id
    where u.school_id = ${a.schoolId} and u.role = 'teacher'
    group by u.id order by u.name`;
  return (
    <div>
      <div className="page-head"><h1>Teachers</h1><span className="small muted">{teachers.length} total</span></div>
      <section className="card" aria-labelledby="new-teacher">
        <h2 id="new-teacher">Add a teacher</h2>
        <ActionForm action={createTeacher} submitLabel="Create teacher" testId="create-teacher" className="stack-form">
          <div className="form-grid">
            <label>Full name<input name="name" required placeholder="e.g. Mr. Arjun Das" /></label>
            <label>Staff ID<input name="loginId" required placeholder="e.g. T-102" autoCapitalize="characters" /></label>
          </div>
          <p className="xs muted" style={{ margin: 0 }}>A temporary password is generated. Then open the teacher to assign classes and subjects.</p>
        </ActionForm>
      </section>
      <div className="table-wrap section">
        <table className="table" data-testid="teachers-table">
          <thead><tr><th scope="col">Name</th><th scope="col">Staff ID</th><th scope="col">Can access</th><th scope="col">Status</th><th scope="col"></th></tr></thead>
          <tbody>
            {teachers.map((t) => (
              <tr key={t.id} data-testid={`teacher-${t.login_id}`}>
                <td><strong>{t.name}</strong></td>
                <td className="mono">{t.login_id}</td>
                <td className="small">{(t.assigned as { subject: string; grade: number }[]).map((x) => `Class ${x.grade} ${x.subject}`).join(", ") || <span className="muted">Nothing assigned yet</span>}</td>
                <td>{t.active ? <span className="status status-published">active</span> : <span className="status status-failed">off</span>}</td>
                <td><Link className="btn btn-sm" href={`/admin/teachers/${t.id}`}>Manage</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
