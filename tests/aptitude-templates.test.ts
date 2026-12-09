import { describe, expect, it } from "vitest";
import { templateAptitudeSet, subtopicFor } from "@/lib/aptitude-templates";
import { validateAptitude } from "@/lib/validation";
import { addDays } from "@/lib/dates";
import { APTITUDE_SLOTS } from "@/content/types";

describe("template Aptitude sets follow the daily rules", () => {
  for (const grade of [6, 7, 8, 9, 10, 11, 12]) {
    it(`grade ${grade}: 120 consecutive days pass validation incl. rotation`, () => {
      let prev = templateAptitudeSet(grade, "2026-11-01");
      expect(validateAptitude(prev)).toEqual([]);
      for (let i = 1; i < 120; i++) {
        const date = addDays("2026-11-01", i);
        const set = templateAptitudeSet(grade, date);
        const issues = validateAptitude(set, prev);
        expect(issues, `${date}: ${JSON.stringify(issues)}`).toEqual([]);
        expect(set.questions.map((q) => q.slot)).toEqual(APTITUDE_SLOTS.map((s) => s.slot));
        expect(set.questions[0].sourceClass).toBe(grade - 1);
        expect(set.intro.kind).toBe("aptitude");
        prev = set;
      }
    });
  }
  it("is deterministic for a grade + date and spreads the answer key", () => {
    expect(templateAptitudeSet(7, "2026-12-08")).toEqual(templateAptitudeSet(7, "2026-12-08"));
    const keys = new Set<string>();
    for (let i = 0; i < 20; i++) templateAptitudeSet(8, addDays("2026-12-01", i)).questions.forEach((q) => keys.add(q.correctOptionId));
    expect(keys.size).toBe(4);
  });
  it("rotates every slot's subtopic day to day", () => {
    for (const s of APTITUDE_SLOTS) expect(subtopicFor(s.slot, 8, "2026-12-08")).not.toBe(subtopicFor(s.slot, 8, "2026-12-09"));
  });
});
