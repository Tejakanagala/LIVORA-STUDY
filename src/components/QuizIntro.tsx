import Link from "next/link";
import type { QuizIntro as Intro } from "@/content/types";
import { formatLong } from "@/lib/dates";
import { getChapter } from "@/content/grade8/curriculum";

export function QuizIntroContent({ intro }: { intro: Intro }) {
  if (intro.kind === "current-affairs")
    return (
      <article className="passage" data-testid="passage">
        <h2>{intro.headline}</h2>
        <p className="small muted" style={{ fontFamily: "var(--sans)" }}>
          Event date: <time dateTime={intro.eventDate}>{formatLong(intro.eventDate)}</time> · Source:{" "}
          {intro.source.url ? (
            <a href={intro.source.url} target="_blank" rel="noreferrer">
              {intro.source.name}
            </a>
          ) : (
            intro.source.name
          )}
        </p>
        {intro.passage.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </article>
    );
  if (intro.kind === "aptitude")
    return (
      <article data-testid="concept">
        <div className="xs muted" style={{ textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>
          Concept of the day
        </div>
        <h2>{intro.concept}</h2>
        {intro.conceptText.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        <div className="explain">
          <strong>Worked example.</strong> {intro.example.problem}
          <ol style={{ margin: "6px 0", paddingLeft: 20 }}>
            {intro.example.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <strong>{intro.example.answer}</strong>
        </div>
        <p className="xs muted" style={{ marginTop: 8 }}>
          Q1–Q5 follow fixed skill slots: Foundation, Logical, Analytical, Quantitative and Applied.
        </p>
      </article>
    );
  if (intro.kind === "subject")
    return (
      <article data-testid="subject-intro">
        <div className="eyebrow">{intro.subject} · set by {intro.teacher}</div>
        <h2 style={{ marginTop: 4 }}>Today&apos;s {intro.subject} quiz</h2>
        <p className="small">Topics: {intro.topics.join(", ")}</p>
        {intro.note && <p className="small muted">{intro.note}</p>}
        <p className="small muted">5 scored questions. You can review your answers before you submit.</p>
      </article>
    );
  return (
    <article data-testid="recap">
      <div className="xs muted">{intro.book}</div>
      <h2>{intro.chapterTitle}: chapter recap</h2>
      <ul style={{ paddingLeft: 20 }}>
        {intro.recap.map((r, i) => (
          <li key={i} style={{ marginBottom: 4 }}>
            {r}
          </li>
        ))}
      </ul>
      <Link href={`/subjects/${getChapter(intro.chapterId)?.subjectId ?? "mathematics"}/${intro.chapterId}`} className="small">
        Open the full chapter in Subjects
      </Link>
    </article>
  );
}
