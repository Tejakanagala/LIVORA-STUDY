"use client";
import Link from "next/link";
import { ACTIVITY_LABELS, type ActivityKind, type QuizSummary } from "@/content/types";
import { formatDay, formatLong } from "@/lib/dates";
import { todayActivities } from "@/lib/analysis";
import { useStudentData } from "@/lib/useStudentData";
import { AutoRefresh } from "@/components/AutoRefresh";
import { PetArt } from "@/components/Characters";
import { useProfile } from "@/lib/storage/repos";
import type { Expression } from "@/lib/characters";

const KIND_EXPR: Record<ActivityKind, Expression> = { "current-affairs": "read", aptitude: "puzzle", ncert: "support", subject: "think" };

const BLURB: Record<ActivityKind, string> = {
  "current-affairs": "Read a dated, sourced passage, then answer five questions.",
  aptitude: "A short concept and worked example, then five scored questions in fixed skill slots.",
  ncert: "A grade-specific chapter recap, then five revision questions.",
  subject: "Five questions set by your subject teacher.",
};

export function LearnView({ summaries, preparing = false }: { summaries: QuizSummary[]; preparing?: boolean }) {
  const { ready, content, activities, attempts, drafts } = useStudentData(summaries);
  const profile = useProfile();
  if (!ready || !profile) return <p className="muted">Loading…</p>;

  const daily = summaries.filter((s) => s.kind !== "subject");
  const subjectQuizzes = summaries.filter((s) => s.kind === "subject").slice(0, 12);
  const previousDays = [...new Set(daily.map((s) => s.date))].filter((d) => d !== content?.day).sort().reverse();

  return (
    <div>
      <h1>Daily learning</h1>
      <p className="muted small">{content ? formatLong(content.day) : "No sets published yet."}</p>
      {content && !content.isToday && (
        <div className="notice notice-warn" style={{ marginBottom: 12 }}>
          Today&apos;s sets aren&apos;t published yet. You can work on the latest sets below.
        </div>
      )}
      <div className="stack">
        {activities.map((a) => (
          <div key={a.kind} className="card" data-testid={`learn-${a.kind}`}>
            <div className="row-between" style={{ alignItems: "flex-start" }}>
              <span className="learn-pet" aria-hidden="true">
                <PetArt id={profile.petId} expr={a.state === "review" ? "celebrate" : KIND_EXPR[a.kind]} height={54} sizes="60px" />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2 style={{ marginBottom: 2 }}>{a.label}</h2>
                <p className="small muted" style={{ margin: 0 }}>{BLURB[a.kind]}</p>
              </div>
              {a.state === "review" && a.score && <span className="chip chip-ok">{a.score.score}/{a.score.total}</span>}
              {a.state === "resume" && <span className="chip chip-warn">In progress</span>}
            </div>
            {a.summary ? (
              <div className="row-between" style={{ marginTop: 12 }}>
                <span className="small">{a.summary.title}</span>
                <Link href={`/learn/${a.summary.id}`} className={`btn btn-sm ${a.state === "review" ? "" : "btn-primary"}`}>
                  {a.state === "start" ? "Start" : a.state === "resume" ? "Resume" : "Review"}
                </Link>
              </div>
            ) : (
              <p className="small muted" style={{ marginTop: 8 }}>Not published for this day.</p>
            )}
          </div>
        ))}
      </div>

      <AutoRefresh active={preparing} />
      {preparing && (
        <div className="notice" role="status" style={{ marginTop: 12 }} data-testid="daily-preparing">
          Today&apos;s Aptitude and Current Affairs sets are being prepared. This page updates on its own.
        </div>
      )}

      <section className="section" aria-labelledby="subject-quizzes-title" data-testid="subject-quizzes">
        <h2 id="subject-quizzes-title">Subject quizzes from your teachers</h2>
        {subjectQuizzes.length === 0 ? (
          <div className="card small muted">No subject quizzes yet. They appear here when your teachers publish them.</div>
        ) : (
          <ul className="quiz-rows">
            {subjectQuizzes.map((q) => {
              const done = attempts.find((a) => a.quizId === q.id && a.version === q.version);
              const draft = drafts[q.id];
              const started = !done && draft && draft.version === q.version && (Object.keys(draft.answers).length > 0 || draft.phase !== "intro");
              const label = done ? "Review" : started ? "Resume" : "Start";
              return (
                <li key={q.id} className="quiz-row" data-testid={`subject-quiz-${q.id}`}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong>{q.subjectName ?? "Subject"}</strong>
                    <div className="xs muted">{q.title} · {formatDay(q.date, { weekday: "short", day: "numeric", month: "short" })}</div>
                    {done && <div className="xs" style={{ color: "var(--ok)" }}>Done · {done.score}/{done.total}</div>}
                  </div>
                  <Link className="btn btn-sm btn-soft" href={`/learn/${q.id}`} aria-label={`${label} ${q.subjectName} quiz`}>{label}</Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {previousDays.length > 0 && (
        <section className="section">
          <h2>Previous sets</h2>
          <div className="card">
            <ul className="list">
              {previousDays.map((d) => (
                <li key={d}>
                  <div className="small muted" style={{ marginBottom: 6 }}>{formatDay(d, { weekday: "short", day: "numeric", month: "short" })}</div>
                  <div className="row wrap">
                    {todayActivities(summaries, d, attempts, drafts).map((a) =>
                      a.summary ? (
                        <Link key={a.kind} href={`/learn/${a.summary.id}`} className="btn btn-sm" data-testid={`prev-${d}-${a.kind}`}>
                          {ACTIVITY_LABELS[a.kind]}
                          {a.state === "review" && a.score ? ` · ${a.score.score}/${a.score.total}` : a.state === "resume" ? " · in progress" : ""}
                        </Link>
                      ) : null,
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
