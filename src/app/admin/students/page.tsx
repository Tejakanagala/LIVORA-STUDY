import { ActionForm } from "@/components/ActionForm";
import { requireRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { MiniAvatar } from "@/components/Characters";
import { createStudent, resetPassword, setActive, updateStudentCharacter, updateStudentClass } from "../actions";

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ grade?: string }> }) {
  const a = await requireRole("admin");
  const { grade } = await searchParams;
  const g = Number(grade) || null;
  const students = await sql`
    select id, name, login_id, grade, section, active, gender, avatar_id, pet_id, avatar_changes, pet_changes from app_users
    where school_id = ${a.schoolId} and role = 'student' ${g ? sql`and grade = ${g}` : sql``}
    order by grade, section, name`;
  const grades = await sql`select distinct grade from app_users where school_id = ${a.schoolId} and role = 'student' order by grade`;
  return (
    <div>
      <div className="page-head"><h1>Students</h1><span className="small muted">{students.length} shown</span></div>
      <section className="card" aria-labelledby="new-student">
        <h2 id="new-student">Add a student</h2>
        <ActionForm action={createStudent} submitLabel="Create student" testId="create-student" className="stack-form">
          <div className="form-grid">
            <label>Full name<input name="name" required /></label>
            <label>Student ID<input name="loginId" required placeholder="e.g. S7B-014" autoCapitalize="characters" /></label>
            <label>Class<select name="grade" defaultValue="8">{Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select></label>
            <label>Section<input name="section" required defaultValue="A" maxLength={2} /></label>
            <label>Boy or girl<select name="gender" required defaultValue=""><option value="" disabled>Choose…</option><option value="male">Boy</option><option value="female">Girl</option></select></label>
          </div>
        </ActionForm>
      </section>
      <nav className="tabs-row section" aria-label="Filter by class">
        <a href="/admin/students" aria-current={!g ? "page" : undefined}>All</a>
        {grades.map((r) => <a key={r.grade} href={`/admin/students?grade=${r.grade}`} aria-current={g === r.grade ? "page" : undefined}>Class {r.grade}</a>)}
      </nav>
      <div className="table-wrap">
        <table className="table" data-testid="students-table">
          <thead><tr><th scope="col">Name</th><th scope="col">Student ID</th><th scope="col">Class</th><th scope="col">Avatar</th><th scope="col">Status</th><th scope="col">Manage</th></tr></thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id} data-testid={`student-${s.login_id}`}>
                <td><span className="row" style={{ gap: 8 }}>{s.avatar_id ? <MiniAvatar id={s.avatar_id} size={32} /> : <span className="mini-avatar mini-avatar--empty" style={{ width: 32, height: 32 }} aria-hidden="true" />}<strong>{s.name}</strong></span></td>
                <td className="mono">{s.login_id}</td>
                <td>
                  <details>
                    <summary>{s.grade}-{s.section}</summary>
                    <ActionForm action={updateStudentClass} submitLabel="Move" small resetOnSuccess={false}>
                      <input type="hidden" name="id" value={s.id} />
                      <div className="row" style={{ gap: 6, margin: "6px 0" }}>
                        <input className="input" name="grade" type="number" min={1} max={12} defaultValue={s.grade} style={{ width: 70 }} aria-label="Class" />
                        <input className="input" name="section" defaultValue={s.section} maxLength={2} style={{ width: 60 }} aria-label="Section" />
                      </div>
                    </ActionForm>
                  </details>
                </td>
                <td>
                  <details data-testid={`character-${s.login_id}`}>
                    <summary className="small">{s.gender === "male" ? "Boy" : s.gender === "female" ? "Girl" : "Not set"} · {s.avatar_id ? (s.avatar_changes || s.pet_changes ? "change used" : "1 change left") : "not chosen"}</summary>
                    <ActionForm action={updateStudentCharacter} submitLabel="Save" small resetOnSuccess={false}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="what" value="gender" />
                      <select className="input" name="gender" defaultValue={s.gender ?? ""} aria-label="Boy or girl" style={{ margin: "6px 0" }}>
                        <option value="" disabled>Choose…</option><option value="male">Boy</option><option value="female">Girl</option>
                      </select>
                    </ActionForm>
                    {(s.avatar_changes > 0 || s.pet_changes > 0) && (
                      <ActionForm action={updateStudentCharacter} submitLabel="Allow one more change" small testId={`allow-change-${s.login_id}`}>
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="what" value="allow-change" />
                      </ActionForm>
                    )}
                  </details>
                </td>
                <td>{s.active ? <span className="status status-published">active</span> : <span className="status status-failed">off</span>}</td>
                <td>
                  <div className="row wrap" style={{ gap: 6, alignItems: "flex-start" }}>
                    <ActionForm action={resetPassword} submitLabel="Reset password" confirmLabel="Confirm reset" small>
                      <input type="hidden" name="id" value={s.id} />
                    </ActionForm>
                    <ActionForm action={setActive} submitLabel={s.active ? "Turn off" : "Turn on"} confirmLabel={s.active ? "Confirm turn off" : undefined} danger={s.active} small>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="active" value={s.active ? "false" : "true"} />
                    </ActionForm>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
