// TEMPORARY DEMO BANK — delete this test together with src/content/demo-current-affairs.ts
import { describe, expect, it } from "vitest";
import { DEMO_LESSONS, demoCurrentAffairs, demoLessonToSet, demoSetProblems } from "@/content/demo-current-affairs";

describe("demo Current Affairs bank", () => {
  it("has 5 lessons for each of Classes 6–10, all from PIB", () => {
    for (const g of [6, 7, 8, 9, 10]) expect(DEMO_LESSONS.filter((l) => l.grade === g)).toHaveLength(5);
    expect(new Set(DEMO_LESSONS.map((l) => l.key)).size).toBe(25);
    expect(new Set(DEMO_LESSONS.map((l) => l.headline)).size).toBe(25);
  });

  it("every lesson passes the same checks as an AI lesson (rules, PIB source, class reading level)", () => {
    for (const l of DEMO_LESSONS) expect(demoSetProblems(demoLessonToSet(l, "2026-12-10")), l.key).toEqual([]);
  });

  it("answers are spread across a–d", () => {
    const keys = DEMO_LESSONS.flatMap((l) => demoLessonToSet(l, "2026-12-10").questions.map((q) => q.correctOptionId));
    for (const k of ["a", "b", "c", "d"]) expect(keys.filter((x) => x === k).length).toBeGreaterThan(10);
  });

  it("picks an unused lesson, and Regenerate always gives a different one", () => {
    const first = demoCurrentAffairs(8, "2026-12-10", [], null)!;
    const second = demoCurrentAffairs(8, "2026-12-10", [], first.title)!;
    expect(second.title).not.toBe(first.title);
    const used = DEMO_LESSONS.filter((l) => l.grade === 8).slice(0, 4).map((l) => l.headline);
    const fifth = demoCurrentAffairs(8, "2026-12-11", used, null)!;
    expect(used).not.toContain(fifth.title);
  });

  it("cycles from the oldest when all 5 were used, and has nothing for Class 11", () => {
    const all = DEMO_LESSONS.filter((l) => l.grade === 6).map((l) => l.headline); // pretend: newest first
    const next = demoCurrentAffairs(6, "2026-12-15", all, all[0])!;
    expect(next.title).toBe(all[4]); // the oldest
    expect(demoCurrentAffairs(11, "2026-12-10", [], null)).toBeNull();
  });

  it("builds a proper set for the date", () => {
    const s = demoCurrentAffairs(9, "2026-12-12", [], null)!;
    expect(s.id).toBe("g9-2026-12-12-current-affairs");
    expect(s.questions.map((q) => q.id)).toEqual([1, 2, 3, 4, 5].map((n) => `g9-2026-12-12-current-affairs-q${n}`));
  });
});
