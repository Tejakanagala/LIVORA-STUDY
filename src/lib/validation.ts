import { APTITUDE_SLOTS, type Question, type QuizSet } from "@/content/types";

// Publishing checks. A set that fails validation is never served to students.

export interface ValidationIssue {
  setId: string;
  questionId?: string;
  message: string;
}

/** Rules every question must meet: 4 distinct options, exactly one key, a short explanation, tags, a topic. */
export function questionProblems(q: Pick<Question, "prompt" | "options" | "correctOptionId" | "explanation" | "tags" | "topic">): string[] {
  const out: string[] = [];
  if (!q.prompt?.trim()) out.push("Prompt is empty");
  if (q.prompt && q.prompt.length > 600) out.push("Prompt is too long (max 600 characters)");
  if (!Array.isArray(q.options) || q.options.length !== 4) out.push(`Needs exactly 4 options, found ${q.options?.length ?? 0}`);
  else {
    const optionIds = q.options.map((o) => o.id);
    if (new Set(optionIds).size !== optionIds.length) out.push("Option ids are not unique");
    const texts = q.options.map((o) => (o.text ?? "").trim().toLowerCase());
    if (texts.some((t) => !t)) out.push("An option is empty");
    if (new Set(texts).size !== texts.length) out.push("Options are not distinct");
    if (q.options.filter((o) => o.id === q.correctOptionId).length !== 1) out.push("Answer key must match exactly one option");
  }
  if (!q.explanation?.trim()) out.push("Explanation is missing");
  if (q.explanation && q.explanation.length > 320) out.push("Explanation should be short (≤ 320 characters)");
  if (!q.tags?.length) out.push("At least one topic tag is required");
  if (!q.topic?.id) out.push("Topic is required");
  return out;
}

export function validateQuestions(set: QuizSet): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const push = (message: string, questionId?: string) => issues.push({ setId: set.id, questionId, message });

  if (set.questions.length !== 5) push(`Expected 5 questions, found ${set.questions.length}`);
  const seenIds = new Set<string>();
  const seenPrompts = new Set<string>();

  for (const q of set.questions) {
    if (seenIds.has(q.id)) push("Duplicate question id", q.id);
    seenIds.add(q.id);
    const p = q.prompt.trim().toLowerCase();
    if (seenPrompts.has(p)) push("Exact repeat of another prompt in this set", q.id);
    seenPrompts.add(p);
    for (const m of questionProblems(q)) push(m, q.id);
  }

  if (set.kind === "current-affairs" && set.intro.kind === "current-affairs") {
    if (!set.intro.eventDate) push("Current Affairs passage needs a date");
    if (!set.intro.source?.name) push("Current Affairs passage needs a source");
    if (!set.intro.passage.length) push("Passage is empty");
  }
  if (set.kind === "ncert" && set.intro.kind === "ncert") {
    if (!set.intro.chapterId) push("NCERT Revision needs a chapter reference");
  }
  return issues;
}

export function validateAptitude(set: QuizSet, previousDay?: QuizSet): ValidationIssue[] {
  const issues = validateQuestions(set);
  if (set.kind !== "aptitude") return issues;
  const push = (message: string, questionId?: string) => issues.push({ setId: set.id, questionId, message });

  APTITUDE_SLOTS.forEach(({ slot, label }, i) => {
    const q = set.questions[i];
    if (!q) return push(`Slot Q${i + 1} ${label} is empty`);
    if (q.slot !== slot) push(`Q${i + 1} must be the ${label} slot (found ${q.slot ?? "none"})`, q.id);
    if (!q.subtopic) push(`Q${i + 1} needs a subtopic for rotation`, q.id);
  });

  const q1 = set.questions[0];
  if (q1) {
    if (!q1.sourceClass) push("Q1 Foundation needs a source class", q1.id);
    else if (q1.sourceClass !== set.grade - 1) push(`Q1 should come from Class ${set.grade - 1}`, q1.id);
    if (!q1.curriculumTopic) push("Q1 Foundation needs a curriculum topic", q1.id);
  }

  if (previousDay) {
    set.questions.forEach((q, i) => {
      const prev = previousDay.questions[i];
      if (prev && q.subtopic && prev.subtopic === q.subtopic)
        push(`Q${i + 1} repeats yesterday's subtopic "${q.subtopic}"`, q.id);
      if (previousDay.questions.some((pq) => pq.prompt.trim().toLowerCase() === q.prompt.trim().toLowerCase()))
        push("Exact repeat of a previous day's question", q.id);
    });
  }
  return issues;
}

/** Validate every set, comparing each Aptitude set to the previous day's set of the same grade. */
export function validateCatalog(sets: QuizSet[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const aptitude = sets.filter((s) => s.kind === "aptitude").sort((a, b) => a.date.localeCompare(b.date));
  for (const s of sets) {
    if (s.kind !== "aptitude") issues.push(...validateQuestions(s));
  }
  aptitude.forEach((s, i) => {
    const prev = aptitude
      .slice(0, i)
      .reverse()
      .find((p) => p.grade === s.grade);
    const consecutive = prev && dayDiff(prev.date, s.date) === 1 ? prev : undefined;
    issues.push(...validateAptitude(s, consecutive));
  });
  return issues;
}

function dayDiff(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}
