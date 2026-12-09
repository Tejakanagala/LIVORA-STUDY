import type { OptionId, QuizSet } from "@/content/types";
import type { GradeResult } from "./records";

// Pure grading. Runs only on the server (src/app/api/grade/route.ts) so the
// answer key never reaches the browser before submission.

export function gradeSet(set: QuizSet, answers: Record<string, OptionId | undefined>, now = new Date()): GradeResult {
  const items = set.questions.map((q) => {
    const selected = answers[q.id] ?? null;
    const valid = selected && q.options.some((o) => o.id === selected) ? selected : null;
    return {
      questionId: q.id,
      selectedOptionId: valid,
      correctOptionId: q.correctOptionId,
      correct: valid === q.correctOptionId,
      explanation: q.explanation,
      topic: q.topic,
      tags: q.tags,
    };
  });
  return {
    quizId: set.id,
    version: set.version,
    kind: set.kind,
    date: set.date,
    score: items.filter((i) => i.correct).length,
    total: items.length,
    items,
    gradedAt: now.toISOString(),
  };
}
