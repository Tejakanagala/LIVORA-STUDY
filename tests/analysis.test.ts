import { describe, expect, it } from "vitest";
import { GRADE8_SETS } from "@/content/grade8/days";
import type { OptionId, QuizSet, QuizSummary } from "@/content/types";
import { gradeSet } from "@/lib/grading";
import { nextAction, resolveContentDay, streak, todayActivities, topicInsights, weekStats } from "@/lib/analysis";
import type { SubmittedAttempt } from "@/lib/records";

const get = (date: string, kind: string) => GRADE8_SETS.find((s) => s.date === date && s.kind === kind)!;
const summaries: QuizSummary[] = GRADE8_SETS.map((s) => ({ id: s.id, version: s.version, date: s.date, kind: s.kind, title: s.title, questionCount: 5 }));

function submit(set: QuizSet, pick: (i: number) => "right" | "wrong" | "skip", at: string): SubmittedAttempt {
  const answers: Record<string, OptionId> = {};
  set.questions.forEach((q, i) => {
    const p = pick(i);
    if (p === "right") answers[q.id] = q.correctOptionId;
    if (p === "wrong") answers[q.id] = q.options.find((o) => o.id !== q.correctOptionId)!.id;
  });
  return { ...gradeSet(set, answers), studentId: "s1", submittedAt: at };
}

describe("grading", () => {
  it("scores only valid selections and returns explanations", () => {
    const set = get("2026-12-08", "aptitude");
    const r = gradeSet(set, { [set.questions[0].id]: set.questions[0].correctOptionId, [set.questions[1].id]: "z" as OptionId });
    expect(r.score).toBe(1);
    expect(r.items[1].selectedOptionId).toBeNull();
    expect(r.items.every((i) => i.explanation.length > 0)).toBe(true);
  });
});

describe("Home analysis", () => {
  it("new student: everything to start, insufficient data, empty week", () => {
    const acts = todayActivities(summaries, "2026-12-08", [], {});
    expect(acts.map((a) => a.state)).toEqual(["start", "start", "start"]);
    expect(topicInsights([], "2026-12-08")).toEqual({ state: "insufficient", answered: 0, needed: 5 });
    expect(weekStats([], "2026-12-08")).toMatchObject({ scored: 0, accuracy: null, completed: 0 });
    expect(nextAction(acts, [], "2026-12-08")).toMatchObject({ type: "daily", href: "/learn/g8-2026-12-08-current-affairs" });
  });

  it("prioritises an in-progress daily set over not-started ones", () => {
    const drafts = { "g8-2026-12-08-aptitude": { quizId: "g8-2026-12-08-aptitude", version: 1, answers: { a: "a" as OptionId, b: "b" as OptionId }, index: 2, phase: "answering" as const, updatedAt: "" } };
    const acts = todayActivities(summaries, "2026-12-08", [], drafts);
    const n = nextAction(acts, [], "2026-12-08");
    expect(n.href).toBe("/learn/g8-2026-12-08-aptitude");
    expect(n.reason).toMatch(/2 of 5/);
  });

  it("weekly accuracy = correct / answered in the week; unanswered excluded", () => {
    const a = submit(get("2026-12-08", "aptitude"), (i) => (i < 3 ? "right" : i === 3 ? "wrong" : "skip"), "2026-12-08T10:00:00");
    const w = weekStats([a], "2026-12-08");
    expect(w).toMatchObject({ scored: 4, correct: 3, completed: 1 });
    expect(w.accuracy).toBeCloseTo(0.75);
    expect(weekStats([a], "2026-12-01").completed).toBe(0); // previous week is empty
  });

  it("after the daily sets, recommends the weakest topic with its chapter and a reason from real results", () => {
    const attempts = [
      submit(get("2026-12-08", "current-affairs"), () => "right", "2026-12-08T09:00:00"),
      submit(get("2026-12-08", "aptitude"), () => "right", "2026-12-08T09:10:00"),
      submit(get("2026-12-08", "ncert"), (i) => (i === 0 ? "right" : "wrong"), "2026-12-08T09:20:00"),
    ];
    const acts = todayActivities(summaries, "2026-12-08", attempts, {});
    expect(acts.every((a) => a.state === "review")).toBe(true);
    const ins = topicInsights(attempts, "2026-12-08");
    expect(ins.state).toBe("ready");
    if (ins.state === "ready") expect(ins.practise[0].topic.id).toBe("comparing-quantities");
    const n = nextAction(acts, attempts, "2026-12-08");
    expect(n).toMatchObject({ type: "topic", href: "/subjects/mathematics/math-comparing-quantities" });
    expect(n.reason).toMatch(/1 of 5 Comparing quantities/);
  });

  it("streak counts consecutive days with a submission", () => {
    const a1 = submit(get("2026-12-07", "aptitude"), () => "right", "2026-12-07T10:00:00");
    const a2 = submit(get("2026-12-08", "aptitude"), () => "right", "2026-12-08T10:00:00");
    expect(streak([a1, a2], "2026-12-08")).toBe(2);
    expect(streak([a1], "2026-12-08")).toBe(1);
    expect(streak([a1], "2026-12-10")).toBe(0);
  });

  it("falls back to the latest published day when today has no set", () => {
    expect(resolveContentDay(summaries, "2026-12-08")).toEqual({ day: "2026-12-08", isToday: true });
    expect(resolveContentDay(summaries, "2026-12-11")).toEqual({ day: "2026-12-08", isToday: false });
  });
});
