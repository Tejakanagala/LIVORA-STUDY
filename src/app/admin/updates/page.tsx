import { ActionForm } from "@/components/ActionForm";
import { requireRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { createEvent, createExam, createNotice, deleteUpdate } from "../actions";

const d = (x: unknown) => String(x instanceof Date ? x.toISOString() : x).slice(0, 10);
const GradesPick = () => (
  <fieldset className="check-grid" style={{ border: 0, padding: 0, margin: 0 }}>
    <legend className="xs muted">Only for classes (leave empty for the whole school)</legend>
    {[6, 7, 8, 9, 10, 11, 12].map((g) => <label key={g}><input type="checkbox" name="grades" value={g} /> Class {g}</label>)}
  </fieldset>
);
function Del({ id, table }: { id: string; table: string }) {
  return (
    <ActionForm action={deleteUpdate} submitLabel="Delete" confirmLabel="Confirm" danger small>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="table" value={table} />
    </ActionForm>
  );
}

export default async function UpdatesPage() {
  const a = await requireRole("admin");
  const [notices, events, exams] = await Promise.all([
    sql`select * from notices where school_id = ${a.schoolId} order by date desc`,
    sql`select * from school_events where school_id = ${a.schoolId} order by date`,
    sql`select * from exams where school_id = ${a.schoolId} order by date, grade`,
  ]);
  return (
    <div>
      <div className="page-head"><h1>School updates</h1><span className="small muted">Shown to students on Home and under the bell.</span></div>
      <div className="split">
        <section className="card">
          <h2>New notice</h2>
          <ActionForm action={createNotice} submitLabel="Publish notice" className="stack-form" testId="create-notice">
            <div className="form-grid">
              <label>Type<select name="kind"><option value="announcement">Announcement</option><option value="exam">Exam date / change</option><option value="result">Results</option></select></label>
              <label>Date<input type="date" name="date" required /></label>
            </div>
            <label>Title<input name="title" required /></label>
            <label>Message<textarea name="body" required /></label>
            <div className="form-grid">
              <label>Link (optional)<input name="linkHref" placeholder="/updates/calendar" /></label>
              <label>Link text<input name="linkLabel" placeholder="View exam calendar" /></label>
            </div>
            <GradesPick />
          </ActionForm>
        </section>
        <section className="card">
          <h2>New exam</h2>
          <ActionForm action={createExam} submitLabel="Add exam" className="stack-form" testId="create-exam">
            <div className="form-grid">
              <label>Class<select name="grade" defaultValue="8">{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
              <label>Subject<input name="subject" required /></label>
              <label>Date<input type="date" name="date" required /></label>
              <label>Time (optional)<input name="time" placeholder="9:30 – 11:00 AM" /></label>
            </div>
            <label>Note (optional)<input name="note" placeholder="Moved from Wed, 16 Dec" /></label>
          </ActionForm>
          <h2 style={{ marginTop: 18 }}>New event</h2>
          <ActionForm action={createEvent} submitLabel="Add event" className="stack-form" testId="create-event">
            <div className="form-grid">
              <label>Title<input name="title" required /></label>
              <label>Date<input type="date" name="date" required /></label>
              <label>Time<input name="time" /></label>
              <label>Venue<input name="venue" required /></label>
            </div>
            <label>Summary<input name="summary" /></label>
            <label>Details (one point per line)<textarea name="details" /></label>
            <GradesPick />
          </ActionForm>
        </section>
      </div>
      <section className="section">
        <h2>Notices</h2>
        <div className="table-wrap"><table className="table"><tbody>
          {notices.map((n) => <tr key={n.id}><td className="small">{d(n.date)}</td><td><strong>{n.title}</strong><div className="xs muted">{n.kind}{n.grades ? ` · Class ${n.grades.join(", ")}` : " · whole school"}</div></td><td><Del id={n.id} table="notices" /></td></tr>)}
        </tbody></table></div>
      </section>
      <section className="section">
        <h2>Exams</h2>
        <div className="table-wrap"><table className="table"><tbody>
          {exams.map((e) => <tr key={e.id}><td className="small">{d(e.date)}</td><td>Class {e.grade} · <strong>{e.subject}</strong><div className="xs muted">{e.time ?? "time TBA"}{e.note ? ` · ${e.note}` : ""}</div></td><td><Del id={e.id} table="exams" /></td></tr>)}
        </tbody></table></div>
      </section>
      <section className="section">
        <h2>Events</h2>
        <div className="table-wrap"><table className="table"><tbody>
          {events.map((e) => <tr key={e.id}><td className="small">{d(e.date)}</td><td><strong>{e.title}</strong><div className="xs muted">{e.venue}</div></td><td><Del id={e.id} table="events" /></td></tr>)}
        </tbody></table></div>
      </section>
    </div>
  );
}
