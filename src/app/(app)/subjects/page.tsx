"use client";
import Link from "next/link";
import { CHAPTERS, HOMEWORK, SUBJECTS, getChapter } from "@/content/grade8/curriculum";
import { today } from "@/lib/dates";
import { homeworkStatus } from "@/lib/homework";
import { useProfile, useProgress } from "@/lib/storage/repos";
import { AvatarArt, PetArt } from "@/components/Characters";

export default function SubjectsPage() {
  const profile = useProfile();
  const progress = useProgress();
  if (!profile || !progress) return <p className="muted">Loading…</p>;

  const day = today();
  const last = progress.lastChapterId ? getChapter(progress.lastChapterId) : CHAPTERS.find((c) => c.available);
  const lastLesson = last ? progress.lessons[last.id] : undefined;
  const lastSection = last?.sections.find((s) => s.id === lastLesson?.lastSectionId) ?? last?.sections[0];
  const due = HOMEWORK.map((t) => homeworkStatus(t, progress, day)).filter((h) => h.outstanding);
  const overdue = due.filter((h) => h.overdue).length;

  return (
    <div>
      <div className="page-head-art">
        <div>
          <h1>Grade {profile.grade} subjects</h1>
          <p className="small muted">Showing the subjects assigned to Class {profile.grade}{profile.section}.</p>
        </div>
        <span className="page-art page-art--inline" aria-hidden="true">
          <AvatarArt id={profile.avatarId} expr="support" height={92} sizes="84px" />
          <PetArt id={profile.petId} expr="smile" height={52} sizes="60px" />
        </span>
      </div>

      {last && lastSection && (
        <section className="card" data-testid="continue-learning" style={{ borderLeft: "4px solid var(--accent)" }}>
          <div className="xs muted" style={{ textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>
            Continue learning
          </div>
          <h2 style={{ marginTop: 4 }}>{last.title}</h2>
          <p className="small">
            {lastLesson ? `${lastLesson.done.length} of ${last.sections.length} sections done · next: ${lastSection.title}` : `Start with: ${lastSection.title}`}
          </p>
          <Link className="btn btn-primary" href={`/subjects/${last.subjectId}/${last.id}#${lastSection.id}`}>
            {lastLesson ? "Continue" : "Start chapter"}
          </Link>
        </section>
      )}

      <Link href="/subjects/homework" className="card row-between section" style={{ textDecoration: "none", color: "inherit", display: "flex" }} data-testid="homework-entry">
        <div>
          <h2 style={{ margin: 0 }}>Homework</h2>
          <div className="small muted">
            {due.length} to do{overdue ? ` · ${overdue} overdue` : ""}
          </div>
        </div>
        <span aria-hidden="true">→</span>
      </Link>

      <section className="section">
        <h2>Subjects</h2>
        <div className="grid-2">
          {SUBJECTS.map((s) => {
            const chapters = s.chapterIds.map(getChapter).filter(Boolean);
            const available = chapters.filter((c) => c!.available).length;
            return (
              <Link key={s.id} href={`/subjects/${s.id}`} className="card" style={{ textDecoration: "none", color: "inherit" }} data-testid={`subject-${s.id}`}>
                <h3 style={{ marginBottom: 2 }}>{s.name}</h3>
                <div className="small muted">
                  {available ? `${available} chapter${available > 1 ? "s" : ""} ready` : "Chapters coming soon"}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
