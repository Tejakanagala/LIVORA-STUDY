import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { QuizIntroContent } from "@/components/QuizIntro";
import { APTITUDE_SLOTS, type Question, type QuizIntro } from "@/content/types";

export default async function DailySetPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const { id } = await params;
  const [s] = await sql`select * from quiz_sets where id = ${id} and school_id is null`;
  if (!s) notFound();
  const qs = s.questions as Question[];
  const sources = (s.meta?.sources ?? []) as { title: string; url: string }[];
  return (
    <div>
      <Link href={`/admin/daily?date=${String(s.date).slice(0, 10)}`} className="small">← Daily AI sets</Link>
      <div className="page-head" style={{ marginTop: 8 }}>
        <h1>{s.title}</h1>
        <span className="small muted">Class {s.grade} · {String(s.date).slice(0, 10)} · {s.source} · v{s.version}</span>
      </div>
      {s.intro && <div className="card"><QuizIntroContent intro={s.intro as QuizIntro} /></div>}
      {sources.length > 0 && (
        <div className="card section small">
          <strong>Search sources</strong>
          <ul>{sources.map((x, i) => <li key={i}><a href={x.url} target="_blank" rel="noreferrer">{x.title || x.url}</a></li>)}</ul>
        </div>
      )}
      <div className="section">
        {qs.map((q, i) => (
          <div key={q.id} className="bank-q" data-testid={`admin-q-${i + 1}`}>
            <div className="xs muted">
              Q{i + 1}
              {q.slot ? ` · ${APTITUDE_SLOTS.find((x) => x.slot === q.slot)?.label} · ${q.subtopic}` : ""}
              {q.sourceClass ? ` · from Class ${q.sourceClass}: ${q.curriculumTopic}` : ""}
            </div>
            <strong>{q.prompt}</strong>
            <ol type="A">{q.options.map((o) => <li key={o.id} className={o.id === q.correctOptionId ? "correct" : ""}>{o.text}{o.id === q.correctOptionId ? " ✓" : ""}</li>)}</ol>
            <div className="xs muted" style={{ marginTop: 4 }}>{q.explanation} · tags: {q.tags.join(", ")}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
