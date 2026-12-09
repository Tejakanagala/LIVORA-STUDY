"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { aiConfigured } from "@/server/ai/provider";
import { generateBankQuestions, type BankDraft } from "@/server/ai/generate";
import { questionProblems, validateQuestions } from "@/lib/validation";
import { CHAPTERS } from "@/content/grade8/curriculum";
import type { OptionId, Question, QuizSet } from "@/content/types";
import { BANK_LIMIT } from "@/lib/bank";

// Teachers can only touch the class + subject pairs an admin assigned to them.
// Every action checks that on the server.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "general";
type R<T = object> = ({ ok: true; message: string } & T) | { ok: false; message: string };

async function teacherFor(subjectId: string, grade: number) {
  const t = await assertRole("teacher");
  if (!UUID.test(subjectId) || !(grade >= 1 && grade <= 12)) throw new Error("Not allowed");
  const [s] = await sql`
    select s.id, s.name from teacher_assignments a join subjects s on s.id = a.subject_id
    where a.teacher_id = ${t.id} and a.subject_id = ${subjectId} and a.grade = ${grade} and s.school_id = ${t.schoolId}`;
  if (!s) throw new Error("You are not assigned to this class and subject.");
  return { t, subject: s as { id: string; name: string } };
}

async function bankCount(schoolId: string, subjectId: string, grade: number) {
  const [r] = await sql`select count(*)::int as n from bank_questions where school_id = ${schoolId} and subject_id = ${subjectId} and grade = ${grade}`;
  return r.n as number;
}

const clean = (d: BankDraft): BankDraft => ({
  topic: String(d.topic ?? "").trim().slice(0, 80),
  prompt: String(d.prompt ?? "").trim(),
  options: (d.options ?? []).slice(0, 4).map((o, i) => ({ id: (["a", "b", "c", "d"] as OptionId[])[i], text: String(o.text ?? "").trim() })),
  correctOptionId: d.correctOptionId,
  explanation: String(d.explanation ?? "").trim(),
  tags: (d.tags ?? []).map((x) => String(x).toLowerCase().trim()).filter(Boolean).slice(0, 6),
});
const problems = (d: BankDraft) => [...(d.topic ? [] : ["Topic is required"]), ...questionProblems({ ...d, topic: { id: slug(d.topic), label: d.topic } })];

/** Ask the AI (Gemini or Claude) for draft questions on a topic (not saved until the teacher accepts them). */
export async function aiDraftQuestions(input: { subjectId: string; grade: number; topic: string; count: number; difficulty: string }): Promise<R<{ drafts: BankDraft[]; rejected: number }>> {
  const { t, subject } = await teacherFor(input.subjectId, input.grade);
  if (!aiConfigured()) return { ok: false, message: "AI isn't set up yet (the school's AI key hasn't been added). You can still write questions by hand." };
  const topic = input.topic.trim().slice(0, 80);
  if (topic.length < 2) return { ok: false, message: "Enter a topic first." };
  const remaining = BANK_LIMIT - (await bankCount(t.schoolId, subject.id, input.grade));
  if (remaining <= 0) return { ok: false, message: `The bank is full (${BANK_LIMIT} questions). Delete used questions to make room.` };
  const count = Math.max(1, Math.min(10, remaining, Math.floor(input.count) || 5));
  const difficulty = ["easy", "medium", "hard", "mixed"].includes(input.difficulty) ? input.difficulty : "mixed";
  const existing = await sql`select prompt from bank_questions where school_id = ${t.schoolId} and subject_id = ${subject.id} and grade = ${input.grade}`;
  try {
    const { drafts, rejected } = await generateBankQuestions({ grade: input.grade, subject: subject.name, topic, count, difficulty, avoid: existing.map((r) => r.prompt) });
    if (!drafts.length) return { ok: false, message: "The AI's questions didn't pass the checks. Try again or rephrase the topic." };
    return { ok: true, drafts, rejected, message: `${drafts.length} draft question${drafts.length === 1 ? "" : "s"} ready to review${rejected ? ` (${rejected} rejected by the checks)` : ""}.` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "AI request failed." };
  }
}

/** Save reviewed AI drafts or a hand-written question into the bank (max 30 per class subject). */
export async function saveQuestions(input: { subjectId: string; grade: number; source: "ai" | "manual"; questions: BankDraft[] }): Promise<R<{ saved: number }>> {
  const { t, subject } = await teacherFor(input.subjectId, input.grade);
  const qs = (input.questions ?? []).map(clean);
  if (!qs.length) return { ok: false, message: "Nothing to save." };
  for (const [i, q] of qs.entries()) {
    const p = problems(q);
    if (p.length) return { ok: false, message: `${qs.length > 1 ? `Question ${i + 1}: ` : ""}${p.join("; ")}.` };
  }
  const source = input.source === "ai" ? "ai" : "manual";
  const saved = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${`${t.schoolId}|${subject.id}|${input.grade}`}))`;
    const [{ n }] = await tx`select count(*)::int as n from bank_questions where school_id = ${t.schoolId} and subject_id = ${subject.id} and grade = ${input.grade}`;
    if (n + qs.length > BANK_LIMIT) return -(BANK_LIMIT - n) - 1;
    for (const q of qs)
      await tx`insert into bank_questions (school_id, subject_id, grade, topic, prompt, options, correct_option_id, explanation, tags, source, created_by)
        values (${t.schoolId}, ${subject.id}, ${input.grade}, ${q.topic}, ${q.prompt}, ${tx.json(q.options as never)}, ${q.correctOptionId}, ${q.explanation}, ${q.tags}, ${source}, ${t.id})`;
    return qs.length;
  });
  if (saved < 0) {
    const room = -saved - 1;
    return { ok: false, message: room ? `Only ${room} more question${room === 1 ? "" : "s"} fit — the bank holds ${BANK_LIMIT}.` : `The bank is full (${BANK_LIMIT}). Delete used questions to make room.` };
  }
  revalidatePath(`/teacher/class/${subject.id}/${input.grade}`);
  return { ok: true, saved, message: `${saved} question${saved === 1 ? "" : "s"} added to the ${subject.name} bank.` };
}

export async function deleteQuestion(input: { id: string }): Promise<R> {
  const t = await assertRole("teacher");
  if (!UUID.test(input.id)) return { ok: false, message: "Bad request." };
  const rows = await sql`
    delete from bank_questions b using teacher_assignments a
    where b.id = ${input.id} and b.school_id = ${t.schoolId}
      and a.teacher_id = ${t.id} and a.subject_id = b.subject_id and a.grade = b.grade
    returning b.subject_id, b.grade`;
  if (!rows.length) return { ok: false, message: "Question not found." };
  revalidatePath(`/teacher/class/${rows[0].subject_id}/${rows[0].grade}`);
  return { ok: true, message: "Question deleted from the bank." };
}

/** Build a 5-question daily quiz from the bank and publish it to the class's students. */
export async function publishQuiz(input: { subjectId: string; grade: number; date: string; title: string; note?: string; questionIds: string[] }): Promise<R<{ quizId: string }>> {
  const { t, subject } = await teacherFor(input.subjectId, input.grade);
  if (!DATE_RE.test(input.date)) return { ok: false, message: "Choose a date." };
  const ids = [...new Set(input.questionIds)].filter((x) => UUID.test(x));
  if (ids.length !== 5) return { ok: false, message: `A daily quiz needs exactly 5 questions — ${ids.length} selected.` };
  const rows = await sql`select * from bank_questions where id = any(${ids}) and school_id = ${t.schoolId} and subject_id = ${subject.id} and grade = ${input.grade}`;
  if (rows.length !== 5) return { ok: false, message: "Some selected questions are no longer in this bank." };
  const ordered = ids.map((id) => rows.find((r) => r.id === id)!);
  const quizId = `sq-${randomUUID()}`;
  const chapterFor = (topic: string) => CHAPTERS.find((c) => c.available && c.title.toLowerCase() === topic.toLowerCase())?.id;
  const questions: Question[] = ordered.map((r, i) => ({
    id: `${quizId}-q${i + 1}`,
    prompt: r.prompt,
    options: r.options,
    correctOptionId: r.correct_option_id,
    explanation: r.explanation,
    tags: r.tags?.length ? r.tags : [slug(r.topic)],
    topic: { id: `${slug(subject.name)}-${slug(r.topic)}`, label: r.topic, ...(chapterFor(r.topic) ? { chapterId: chapterFor(r.topic) } : {}) },
  }));
  const topics = [...new Set(ordered.map((r) => r.topic as string))];
  const title = (input.title || `${subject.name}: ${topics.join(", ")}`).trim().slice(0, 120);
  const set: QuizSet = {
    id: quizId, version: 1, grade: input.grade, date: input.date, kind: "subject", status: "approved", title,
    intro: { kind: "subject", subject: subject.name, teacher: t.name, topics, note: input.note?.trim().slice(0, 200) || undefined },
    questions,
  };
  const issues = validateQuestions(set);
  if (issues.length) return { ok: false, message: issues.map((x) => x.message).join("; ") };
  try {
    await sql.begin(async (tx) => {
      await tx`insert into quiz_sets (id, version, school_id, grade, date, kind, subject_id, title, intro, questions, status, source, created_by, meta)
        values (${quizId}, 1, ${t.schoolId}, ${input.grade}, ${input.date}, 'subject', ${subject.id}, ${title}, ${tx.json(set.intro as never)}, ${tx.json(questions as never)}, 'published', 'teacher', ${t.id}, ${tx.json({ bankIds: ids } as never)})`;
      await tx`update bank_questions set used_count = used_count + 1, last_used_at = now() where id = any(${ids})`;
    });
  } catch (e) {
    if (String(e).includes("quiz_subject_unique")) return { ok: false, message: `There is already a ${subject.name} quiz for Class ${input.grade} on ${input.date}. Delete it first or pick another date.` };
    throw e;
  }
  revalidatePath(`/teacher/class/${subject.id}/${input.grade}`);
  return { ok: true, quizId, message: `Published to Class ${input.grade} students for ${input.date}.` };
}

export async function deleteQuiz(input: { id: string }): Promise<R> {
  const t = await assertRole("teacher");
  const rows = await sql`
    delete from quiz_sets q using teacher_assignments a
    where q.id = ${input.id} and q.kind = 'subject' and q.school_id = ${t.schoolId}
      and a.teacher_id = ${t.id} and a.subject_id = q.subject_id and a.grade = q.grade
    returning q.subject_id, q.grade`;
  if (!rows.length) return { ok: false, message: "Quiz not found." };
  revalidatePath(`/teacher/class/${rows[0].subject_id}/${rows[0].grade}`);
  return { ok: true, message: "Quiz removed. Students who already took it keep their results on their device." };
}
