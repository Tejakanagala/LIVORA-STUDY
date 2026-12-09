"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { HOMEWORK, getChapter, getSubject } from "@/content/grade8/curriculum";
import type { OptionId, PracticeQuestion } from "@/content/types";
import { topicStats } from "@/lib/analysis";
import { formatDay, localDate, today } from "@/lib/dates";
import { homeworkStatus, HOMEWORK_LABELS } from "@/lib/homework";
import { petReact } from "@/lib/pet";
import {
  useProfile,
  openSection,
  recordPractice,
  resetPractice,
  toggleSectionDone,
  useAttempts,
  useProgress,
} from "@/lib/storage/repos";

function PracticeItem({ chapterId, q, saved }: { chapterId: string; q: PracticeQuestion; saved?: { selected: OptionId; correct: boolean } }) {
  const [picked, setPicked] = useState<OptionId | null>(saved?.selected ?? null);
  const checked = !!saved;
  useEffect(() => setPicked(saved?.selected ?? null), [saved]);

  const check = () => {
    if (!picked) return;
    const ok = picked === q.correctOptionId;
    recordPractice(chapterId, q.id, picked, ok);
    // Unscored practice: the gecko reacts right after the answer is checked.
    petReact(ok ? "hop" : "tilt", ok ? "Correct!" : "Have a look at why");
  };

  return (
    <div className="result-item" data-testid={`practice-${q.id}`}>
      <p className="q-prompt" style={{ fontSize: "1rem" }}>{q.prompt}</p>
      <div className="options" role="radiogroup" aria-label={q.prompt}>
        {q.options.map((o) => {
          const cls = checked ? (o.id === q.correctOptionId ? "is-correct" : o.id === picked ? "is-wrong" : "") : "";
          return (
            <button key={o.id} role="radio" aria-checked={picked === o.id} className={`option ${cls}`} disabled={checked} onClick={() => setPicked(o.id)}>
              <span className="letter">{o.id.toUpperCase()}</span>
              {o.text}
            </button>
          );
        })}
      </div>
      {!checked ? (
        <button className="btn btn-sm" style={{ marginTop: 10 }} disabled={!picked} onClick={check}>
          Check answer
        </button>
      ) : (
        <div className={`notice ${saved!.correct ? "notice-ok" : "notice-warn"}`} style={{ marginTop: 10 }} role="status">
          <strong>{saved!.correct ? "Correct. " : "Not quite. "}</strong>
          {q.explanation}
        </div>
      )}
    </div>
  );
}

export default function ChapterPage({ params }: { params: Promise<{ subjectId: string; chapterId: string }> }) {
  const { chapterId } = use(params);
  const chapter = getChapter(chapterId);
  const progress = useProgress();
  const attempts = useAttempts();
  const profile = useProfile();

  useEffect(() => {
    if (!chapter?.available) return;
    const hash = typeof window !== "undefined" ? window.location.hash.slice(1) : "";
    const section = chapter.sections.find((s) => s.id === hash) ?? chapter.sections[0];
    if (section) openSection(chapter.id, section.id);
  }, [chapter]);

  if (!chapter) return <p>Chapter not found. <Link href="/subjects">Back to Subjects</Link></p>;
  if (!chapter.available)
    return (
      <div>
        <Link href={`/subjects/${chapter.subjectId}`} className="small">← Back</Link>
        <h1 style={{ marginTop: 8 }}>{chapter.title}</h1>
        <div className="card small muted">{chapter.summary}</div>
      </div>
    );
  if (!progress || !attempts || !profile) return <p className="muted">Loading…</p>;

  const lesson = progress.lessons[chapter.id];
  const done = new Set(lesson?.done ?? []);
  const pct = Math.round((done.size / chapter.sections.length) * 100);
  const practice = progress.practice[chapter.id] ?? {};
  const practiceDone = Object.keys(practice).length;
  const practiceCorrect = Object.values(practice).filter((p) => p.correct).length;

  const mine = Object.values(attempts).filter((a) => a.studentId === profile.studentId);
  const ncert = mine.filter((a) => a.kind === "ncert" && a.items.some((i) => i.topic.chapterId === chapter.id));
  const stats = topicStats(mine, today()).filter((s) => chapter.topicIds.includes(s.topic.id));
  const homework = HOMEWORK.filter((h) => h.chapterId === chapter.id);

  return (
    <div>
      <Link href={`/subjects/${chapter.subjectId}`} className="small">← {getSubject(chapter.subjectId)?.name ?? "Back"}</Link>
      <h1 style={{ marginTop: 8 }}>{chapter.title}</h1>
      <p className="muted small">{chapter.summary}</p>
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="row-between small" style={{ marginBottom: 6 }}>
          <span>Lesson progress</span>
          <strong data-testid="lesson-progress">{done.size} of {chapter.sections.length} sections</strong>
        </div>
        <div className="bar"><span style={{ width: `${pct}%` }} /></div>
      </div>

      {(stats.length > 0 || ncert.length > 0) && (
        <div className="card" data-testid="chapter-results" style={{ marginBottom: 12 }}>
          <h2>Your results for this chapter</h2>
          <ul className="list small">
            {stats.map((s) => (
              <li key={s.topic.id} className="row-between">
                <span>{s.topic.label} (last 14 days)</span>
                <span className={`chip ${s.accuracy >= 0.75 ? "chip-ok" : s.accuracy < 0.6 ? "chip-bad" : ""}`}>
                  {s.correct}/{s.total} correct
                </span>
              </li>
            ))}
            {ncert.map((a) => (
              <li key={a.quizId} className="row-between">
                <span>NCERT Revision · {formatDay(localDate(new Date(a.submittedAt)))}</span>
                <Link href={`/learn/${a.quizId}`}>Review {a.score}/{a.total}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <section aria-labelledby="notes-title">
        <h2 id="notes-title">Lesson notes</h2>
        <div className="stack">
          {chapter.sections.map((s, i) => (
            <article key={s.id} id={s.id} className="card" onFocus={() => openSection(chapter.id, s.id)} data-testid={`section-${s.id}`}>
              <div className="row-between" style={{ alignItems: "flex-start" }}>
                <h3>
                  {i + 1}. {s.title}
                </h3>
                {done.has(s.id) && <span className="chip chip-ok">Done</span>}
              </div>
              {s.body.map((p, j) => (
                <p key={j} className="small">{p}</p>
              ))}
              <label className="row small" style={{ gap: 8 }}>
                <input
                  type="checkbox"
                  checked={done.has(s.id)}
                  onChange={(e) => toggleSectionDone(chapter.id, s.id, e.target.checked)}
                  data-testid={`done-${s.id}`}
                />
                Mark section as done
              </label>
            </article>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="practice-title">
        <div className="section-head">
          <h2 id="practice-title">Chapter practice</h2>
          <span className="small muted">Unscored · {practiceCorrect}/{practiceDone} correct</span>
        </div>
        <p className="small muted">Practice doesn&apos;t affect your quiz scores. You&apos;ll see if you&apos;re right straight away.</p>
        {chapter.practice.map((q) => (
          <PracticeItem key={q.id} chapterId={chapter.id} q={q} saved={practice[q.id]} />
        ))}
        {practiceDone > 0 && (
          <button className="btn btn-sm" style={{ marginTop: 10 }} onClick={() => resetPractice(chapter.id)}>
            Try practice again
          </button>
        )}
      </section>

      {homework.length > 0 && (
        <section className="section">
          <h2>Homework for this chapter</h2>
          <div className="card">
            <ul className="list">
              {homework.map((h) => {
                const st = homeworkStatus(h, progress, today());
                return (
                  <li key={h.id} className="row-between">
                    <Link href={`/subjects/homework/${h.id}`}>{h.title}</Link>
                    <span className="chip">{HOMEWORK_LABELS[st.status]}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
