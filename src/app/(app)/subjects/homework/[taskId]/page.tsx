"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { HOMEWORK, getSubject } from "@/content/grade8/curriculum";
import { formatDay, formatLong, today } from "@/lib/dates";
import { HOMEWORK_LABELS, homeworkStatus } from "@/lib/homework";
import { saveHomeworkDraft, submitHomework, useProgress } from "@/lib/storage/repos";

export default function HomeworkTaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = use(params);
  const task = HOMEWORK.find((h) => h.id === taskId);
  const progress = useProgress();
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    if (progress && text === null) setText(progress.homework[taskId]?.text ?? "");
  }, [progress, taskId, text]);

  if (!task) return <p>Homework not found. <Link href="/subjects/homework">Back</Link></p>;
  if (!progress || text === null) return <p className="muted">Loading…</p>;
  const st = homeworkStatus(task, progress, today());
  const editable = st.status === "assigned" || st.status === "in-progress" || st.status === "revision-requested";

  return (
    <div>
      <Link href="/subjects/homework" className="small">← Homework</Link>
      <h1 style={{ marginTop: 8 }}>{task.title}</h1>
      <div className="row wrap small" style={{ gap: 6, marginBottom: 12 }}>
        <span className="chip">{getSubject(task.subjectId)?.name}</span>
        <span className="chip">{HOMEWORK_LABELS[st.status]}</span>
        {st.overdue && <span className="chip chip-bad">Overdue</span>}
        <span className="muted">Due {formatLong(task.dueDate)} · set by {task.teacher}</span>
      </div>
      <div className="card">
        <h2>Instructions</h2>
        <p>{task.instructions}</p>
      </div>

      {editable ? (
        <div className="card">
          <label htmlFor="hw-text"><strong>Your answer</strong></label>
          <textarea
            id="hw-text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              saveHomeworkDraft(task.id, e.target.value);
            }}
            style={{ marginTop: 6 }}
          />
          <div className="row-between" style={{ marginTop: 10 }}>
            <span className="xs muted">Draft saves as you type.</span>
            <button className="btn btn-primary" disabled={!text.trim()} onClick={() => submitHomework(task.id, text)} data-testid="hw-submit">
              Submit homework
            </button>
          </div>
        </div>
      ) : (
        <div className="card" data-testid="hw-receipt">
          {st.status === "reviewed" ? (
            <>
              <h2>Teacher feedback</h2>
              <p>{task.seededFeedback}</p>
              {task.seededGrade && <p className="small">Grade: <strong>{task.seededGrade}</strong></p>}
              <p className="xs muted">Sample review shown for the demo.</p>
            </>
          ) : (
            <>
              <h2>Submitted</h2>
              <p className="small">
                Receipt <strong>{st.local?.receipt}</strong> · {st.local?.submittedAt && formatDay(st.local.submittedAt.slice(0, 10))}
              </p>
              <p className="small muted">Waiting for teacher review. (Saved on this device; teacher review arrives in the next phase.)</p>
              {st.local?.text && <div className="explain" style={{ whiteSpace: "pre-wrap" }}>{st.local.text}</div>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
