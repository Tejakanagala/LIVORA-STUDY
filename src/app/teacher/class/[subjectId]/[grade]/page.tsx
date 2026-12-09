import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { aiConfigured } from "@/server/ai/provider";
import { todayIn } from "@/server/daily";
import { CHAPTERS } from "@/content/grade8/curriculum";
import { ClassWorkspace, type BankRow, type QuizRow } from "./ClassWorkspace";

export default async function ClassPage({ params }: { params: Promise<{ subjectId: string; grade: string }> }) {
  const t = await requireRole("teacher");
  const { subjectId, grade: g } = await params;
  const grade = Number(g);
  if (!/^[0-9a-f-]{36}$/i.test(subjectId) || !(grade >= 1 && grade <= 12)) notFound();
  // Only assigned class + subject pairs are visible.
  const [subject] = await sql`
    select s.id, s.name from teacher_assignments a join subjects s on s.id = a.subject_id
    where a.teacher_id = ${t.id} and a.subject_id = ${subjectId} and a.grade = ${grade} and s.school_id = ${t.schoolId}`;
  if (!subject) notFound();
  const bank = await sql`
    select id, topic, prompt, options, correct_option_id, explanation, tags, source, used_count, created_at
    from bank_questions where school_id = ${t.schoolId} and subject_id = ${subjectId} and grade = ${grade}
    order by lower(topic), created_at`;
  const quizzes = await sql`
    select id, date, title, intro, questions from quiz_sets
    where school_id = ${t.schoolId} and subject_id = ${subjectId} and grade = ${grade} and kind = 'subject'
    order by date desc`;
  const suggestions = grade === 8 && subject.name === "Mathematics" ? CHAPTERS.filter((c) => c.subjectId === "mathematics").map((c) => c.title) : [];
  return (
    <div>
      <Link href="/teacher" className="small">← My classes</Link>
      <div className="page-head" style={{ marginTop: 8 }}>
        <h1>Class {grade} · {subject.name}</h1>
      </div>
      <ClassWorkspace
        subjectId={subjectId}
        subjectName={subject.name}
        grade={grade}
        today={todayIn()}
        aiReady={aiConfigured()}
        topicSuggestions={suggestions}
        bank={bank.map((b): BankRow => ({ id: b.id, topic: b.topic, prompt: b.prompt, options: b.options, correctOptionId: b.correct_option_id, explanation: b.explanation, tags: b.tags, source: b.source, usedCount: b.used_count }))}
        quizzes={quizzes.map((q): QuizRow => ({ id: q.id, date: String(q.date instanceof Date ? q.date.toISOString() : q.date).slice(0, 10), title: q.title, topics: q.intro?.topics ?? [], count: (q.questions as unknown[]).length }))}
      />
    </div>
  );
}
