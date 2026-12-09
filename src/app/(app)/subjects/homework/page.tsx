"use client";
import Link from "next/link";
import { HOMEWORK, getSubject } from "@/content/grade8/curriculum";
import { formatDay, today } from "@/lib/dates";
import { HOMEWORK_LABELS, homeworkStatus } from "@/lib/homework";
import { useProgress } from "@/lib/storage/repos";

export default function HomeworkList() {
  const progress = useProgress();
  if (!progress) return <p className="muted">Loading…</p>;
  const day = today();
  const rows = HOMEWORK.map((t) => ({ t, ...homeworkStatus(t, progress, day) })).sort(
    (a, b) => Number(b.outstanding) - Number(a.outstanding) || a.t.dueDate.localeCompare(b.t.dueDate),
  );
  return (
    <div>
      <Link href="/subjects" className="small">← Subjects</Link>
      <h1 style={{ marginTop: 8 }}>Homework</h1>
      <div className="card">
        <ul className="list">
          {rows.map(({ t, status, overdue }) => (
            <li key={t.id} className="row-between" data-testid={`hw-${t.id}`}>
              <div>
                <Link href={`/subjects/homework/${t.id}`}><strong>{t.title}</strong></Link>
                <div className="small muted">
                  {getSubject(t.subjectId)?.name} · {t.teacher} · due {formatDay(t.dueDate)}
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                {overdue && <span className="chip chip-bad">Overdue</span>}
                <span className={`chip ${status === "reviewed" ? "chip-ok" : status === "submitted" ? "chip-accent" : ""}`}>{HOMEWORK_LABELS[status]}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="xs muted" style={{ marginTop: 10 }}>
        Teacher review, revision requests and grades arrive with school sign-in in the next phase. In this demo, submissions stay on this device.
      </p>
    </div>
  );
}
