import { describe, expect, it } from "vitest";
import { GRADE8_SETS } from "@/content/grade8/days";
import type { OptionId, QuizSummary } from "@/content/types";
import { gradeSet } from "@/lib/grading";
import { homeAction, todayActivities } from "@/lib/analysis";
import type { QuizDraft, SubmittedAttempt } from "@/lib/records";

const DAY = "2026-12-08";
const summaries: QuizSummary[] = GRADE8_SETS.map((s) => ({ id: s.id, version: s.version, date: s.date, kind: s.kind, title: s.title, questionCount: 5 }));
const set = (kind: string) => GRADE8_SETS.find((s) => s.date === DAY && s.kind === kind)!;
const submit = (kind: string, right: number, at: string): SubmittedAttempt => {
  const s = set(kind);
  const answers: Record<string, OptionId> = {};
  s.questions.forEach((q, i) => (answers[q.id] = i < right ? q.correctOptionId : q.options.find((o) => o.id !== q.correctOptionId)!.id));
  return { ...gradeSet(s, answers), studentId: "s", submittedAt: at };
};
const draft = (kind: string, n: number): Record<string, QuizDraft> => {
  const s = set(kind);
  const answers = Object.fromEntries(s.questions.slice(0, n).map((q) => [q.id, "a" as OptionId]));
  return { [s.id]: { quizId: s.id, version: 1, answers, index: n, phase: "answering", updatedAt: "" } };
};

describe("homeAction", () => {
  it("nothing done → Start the first activity", () => {
    const a = homeAction(todayActivities(summaries, DAY, [], {}), []);
    expect(a).toMatchObject({ kind: "start", label: "Start Current Affairs", href: `/learn/g8-${DAY}-current-affairs`, done: 0, available: 3 });
  });
  it("a saved draft wins → Resume that draft, even if another quiz is unstarted", () => {
    const a = homeAction(todayActivities(summaries, DAY, [], draft("aptitude", 2)), []);
    expect(a).toMatchObject({ kind: "resume", label: "Resume Aptitude", href: `/learn/g8-${DAY}-aptitude` });
    expect(a.message).toMatch(/2 of 5/);
  });
  it("after a submit → count and message update, next activity", () => {
    const att = [submit("current-affairs", 4, `${DAY}T09:00:00`)];
    const a = homeAction(todayActivities(summaries, DAY, att, {}), att);
    expect(a).toMatchObject({ kind: "start", label: "Start Aptitude", done: 1 });
    expect(a.message).toMatch(/1 of 3 done \(4\/5 in Current Affairs\)/);
  });
  it("all complete → Review today's results opens the latest result", () => {
    const att = [submit("current-affairs", 5, `${DAY}T09:00:00`), submit("aptitude", 3, `${DAY}T10:00:00`), submit("ncert", 2, `${DAY}T11:00:00`)];
    const a = homeAction(todayActivities(summaries, DAY, att, {}), att);
    expect(a).toMatchObject({ kind: "review", label: "Review today's results", href: `/learn/g8-${DAY}-ncert`, done: 3 });
    expect(a.message).toMatch(/10 of 15 correct/);
  });
  it("no published sets → Open Learn", () => {
    expect(homeAction(todayActivities([], DAY, [], {}), []).kind).toBe("none");
  });
});
