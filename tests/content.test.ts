import { describe, expect, it } from "vitest";
import { GRADE8_SETS } from "@/content/grade8/days";
import { APTITUDE_SLOTS, type QuizSet } from "@/content/types";
import { validateAptitude, validateCatalog } from "@/lib/validation";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const aptitude = GRADE8_SETS.filter((s) => s.kind === "aptitude").sort((a, b) => a.date.localeCompare(b.date));

describe("seeded Grade 8 content", () => {
  it("passes every publishing check", () => {
    expect(validateCatalog(GRADE8_SETS)).toEqual([]);
  });

  it("has all three activities on each seeded day", () => {
    const days = [...new Set(GRADE8_SETS.map((s) => s.date))];
    expect(days.length).toBeGreaterThanOrEqual(2);
    for (const d of days) {
      expect(GRADE8_SETS.filter((s) => s.date === d).map((s) => s.kind).sort()).toEqual(["aptitude", "current-affairs", "ncert"]);
    }
  });

  it("keeps Aptitude slots in the exact order Q1–Q5", () => {
    for (const s of aptitude) expect(s.questions.map((q) => q.slot)).toEqual(APTITUDE_SLOTS.map((x) => x.slot));
  });

  it("rotates every slot's subtopic between consecutive days", () => {
    const [d1, d2] = aptitude;
    d2.questions.forEach((q, i) => expect(q.subtopic).not.toBe(d1.questions[i].subtopic));
  });

  it("gives Q1 a previous-class source and curriculum topic", () => {
    for (const s of aptitude) {
      expect(s.questions[0].sourceClass).toBe(7);
      expect(s.questions[0].curriculumTopic).toBeTruthy();
    }
  });
});

describe("validator rejects bad sets", () => {
  const [d1, d2] = aptitude;
  const issuesFor = (mut: (s: QuizSet) => void, prev?: QuizSet) => {
    const s = clone(d2);
    mut(s);
    return validateAptitude(s, prev).map((i) => i.message).join(" | ");
  };

  it("slot order", () => expect(issuesFor((s) => ([s.questions[0], s.questions[1]] = [s.questions[1], s.questions[0]]))).toMatch(/must be the Foundation slot/));
  it("missing slot", () => expect(issuesFor((s) => s.questions.pop())).toMatch(/Expected 5 questions/));
  it("duplicate options", () => expect(issuesFor((s) => (s.questions[1].options[1].text = s.questions[1].options[0].text))).toMatch(/not distinct/));
  it("three options", () => expect(issuesFor((s) => s.questions[2].options.pop())).toMatch(/exactly 4 options/));
  it("bad answer key", () => expect(issuesFor((s) => ((s.questions[3] as { correctOptionId: string }).correctOptionId = "z"))).toMatch(/Answer key/));
  it("missing explanation", () => expect(issuesFor((s) => (s.questions[4].explanation = " "))).toMatch(/Explanation is missing/));
  it("missing tags", () => expect(issuesFor((s) => (s.questions[4].tags = []))).toMatch(/topic tag/));
  it("Q1 source class", () => expect(issuesFor((s) => delete s.questions[0].sourceClass)).toMatch(/source class/));
  it("consecutive-day subtopic reuse", () =>
    expect(issuesFor((s) => (s.questions[3].subtopic = d1.questions[3].subtopic), d1)).toMatch(/repeats yesterday's subtopic/));
  it("exact repeat from the previous day", () =>
    expect(issuesFor((s) => (s.questions[2].prompt = d1.questions[2].prompt), d1)).toMatch(/Exact repeat/));
});
