import { ActionForm } from "@/components/ActionForm";
import { requireRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { createSubject, deleteSubject, updateSubjectGrades } from "../actions";

const ALL = Array.from({ length: 12 }, (_, i) => i + 1);
function GradeChecks({ checked }: { checked: number[] }) {
  return (
    <fieldset className="check-grid" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="xs muted" style={{ marginBottom: 4 }}>Classes</legend>
      {ALL.map((g) => (
        <label key={g}><input type="checkbox" name="grades" value={g} defaultChecked={checked.includes(g)} /> Class {g}</label>
      ))}
    </fieldset>
  );
}

export default async function SubjectsPage() {
  const a = await requireRole("admin");
  const subjects = await sql`
    select s.id, s.name, s.grades,
      (select count(*) from bank_questions b where b.subject_id = s.id)::int as bank,
      (select count(*) from teacher_assignments t where t.subject_id = s.id)::int as teachers
    from subjects s where s.school_id = ${a.schoolId} order by s.name`;
  return (
    <div>
      <div className="page-head"><h1>Subjects</h1><span className="small muted">Each subject has its own question bank per class (30 questions each).</span></div>
      <section className="card">
        <h2>Add a subject</h2>
        <ActionForm action={createSubject} submitLabel="Create subject" testId="create-subject" className="stack-form">
          <label>Subject name<input name="name" required placeholder="e.g. Computer Science" /></label>
          <GradeChecks checked={[6, 7, 8, 9, 10]} />
        </ActionForm>
      </section>
      <div className="stack section">
        {subjects.map((s) => (
          <section key={s.id} className="card" data-testid={`subject-${s.name}`}>
            <div className="row-between wrap">
              <h2 style={{ margin: 0 }}>{s.name}</h2>
              <span className="small muted">{s.bank} bank questions · {s.teachers} teacher assignments</span>
            </div>
            <details style={{ marginTop: 8 }}>
              <summary className="small">Classes: {(s.grades as number[]).join(", ")} — edit</summary>
              <ActionForm action={updateSubjectGrades} submitLabel="Save classes" className="stack-form" resetOnSuccess={false}>
                <input type="hidden" name="id" value={s.id} />
                <GradeChecks checked={s.grades as number[]} />
              </ActionForm>
            </details>
            <div style={{ marginTop: 8 }}>
              <ActionForm action={deleteSubject} submitLabel="Delete subject" confirmLabel="Confirm delete" danger small>
                <input type="hidden" name="id" value={s.id} />
              </ActionForm>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
