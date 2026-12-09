import "server-only";
import { sql } from "@/server/db";
import type { PublicQuizSet, QuizSet, QuizSummary } from "./types";

// Published quiz content from the database. Answer keys never leave the
// server: the browser only gets PublicQuizSet. Daily Current Affairs /
// Aptitude / NCERT sets are shared per grade (school_id null); teacher
// subject quizzes belong to one school.

type Row = {
  id: string; version: number; school_id: string | null; grade: number; date: string | Date; kind: QuizSet["kind"];
  title: string; intro: QuizSet["intro"]; questions: QuizSet["questions"]; subject_name?: string | null;
};

const iso = (d: string | Date) => (typeof d === "string" ? d.slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);

function toSet(r: Row): QuizSet {
  return { id: r.id, version: r.version, grade: r.grade, date: iso(r.date), kind: r.kind, title: r.title, intro: r.intro, questions: r.questions, status: "approved" };
}

/** Everything a student of this grade + school may see, newest first. */
export async function getPublishedSummaries(grade: number, schoolId?: string): Promise<QuizSummary[]> {
  const rows = await sql<Row[]>`
    select q.id, q.version, q.date, q.kind, q.title, jsonb_array_length(q.questions) as n, s.name as subject_name
    from quiz_sets q left join subjects s on s.id = q.subject_id
    where q.grade = ${grade} and q.status = 'published'
      and (q.school_id is null or q.school_id = ${schoolId ?? null})
    order by q.date desc, q.kind`;
  return rows.map((r) => ({
    id: r.id, version: r.version, date: iso(r.date), kind: r.kind, title: r.title,
    questionCount: Number((r as unknown as { n: number }).n), subjectName: r.subject_name ?? undefined,
  }));
}

async function loadPublished(id: string): Promise<(Row & { status: string }) | undefined> {
  const rows = await sql<(Row & { status: string })[]>`
    select q.*, s.name as subject_name from quiz_sets q left join subjects s on s.id = q.subject_id
    where q.id = ${id} and q.status = 'published'`;
  return rows[0];
}

/** May this student open the set? Same grade, and same school for subject quizzes. */
export function studentCanAccess(r: { grade: number; school_id: string | null }, student: { grade: number | null; schoolId: string }) {
  return r.grade === student.grade && (r.school_id === null || r.school_id === student.schoolId);
}

export async function getSetForGrading(id: string, version: number, student?: { grade: number | null; schoolId: string }): Promise<QuizSet | undefined> {
  const r = await loadPublished(id);
  if (!r || r.version !== version) return undefined;
  if (student && !studentCanAccess(r, student)) return undefined;
  return toSet(r);
}

export async function getPublicSet(id: string, student?: { grade: number | null; schoolId: string }): Promise<PublicQuizSet | undefined> {
  const r = await loadPublished(id);
  if (!r) return undefined;
  if (student && !studentCanAccess(r, student)) return undefined;
  const s = toSet(r);
  return {
    id: s.id, version: s.version, grade: s.grade, date: s.date, kind: s.kind, title: s.title, intro: s.intro,
    questions: s.questions.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options, topic: q.topic, slot: q.slot, sourceClass: q.sourceClass, curriculumTopic: q.curriculumTopic })),
  };
}
