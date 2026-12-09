"use client";
import Link from "next/link";
import { use } from "react";
import { getChapter, getSubject } from "@/content/grade8/curriculum";
import { useProgress } from "@/lib/storage/repos";

export default function SubjectPage({ params }: { params: Promise<{ subjectId: string }> }) {
  const { subjectId } = use(params);
  const subject = getSubject(subjectId);
  const progress = useProgress();
  if (!subject) return <p>Subject not found. <Link href="/subjects">Back to Subjects</Link></p>;
  const chapters = subject.chapterIds.map(getChapter).filter((c) => !!c);

  return (
    <div>
      <Link href="/subjects" className="small">← Subjects</Link>
      <h1 style={{ marginTop: 8 }}>{subject.name}</h1>
      {chapters.length === 0 && <div className="card small muted">Chapters for this subject will be added in a later content release.</div>}
      <div className="stack">
        {chapters.map((c) => {
          const l = progress?.lessons[c.id];
          const pct = c.sections.length ? Math.round(((l?.done.length ?? 0) / c.sections.length) * 100) : 0;
          return c.available ? (
            <Link key={c.id} href={`/subjects/${subject.id}/${c.id}`} className="card" style={{ display: "block", textDecoration: "none", color: "inherit" }}>
              <div className="row-between">
                <h2 style={{ margin: 0 }}>{c.title}</h2>
                <span className="chip">{pct}%</span>
              </div>
              <p className="small muted" style={{ margin: "4px 0 8px" }}>{c.summary}</p>
              <div className="bar"><span style={{ width: `${pct}%` }} /></div>
            </Link>
          ) : (
            <div key={c.id} className="card" aria-disabled="true">
              <div className="row-between">
                <h2 style={{ margin: 0, color: "var(--muted)" }}>{c.title}</h2>
                <span className="chip">Coming soon</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
