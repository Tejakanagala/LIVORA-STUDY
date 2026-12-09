import "server-only";
import type { StudentResult } from "./types";

// SAMPLE marks, keyed by student. Served only to the signed-in student.
const MARKS: Record<string, StudentResult[]> = {
  "S8A-001": [
    {
      resultId: "res-term-test-2",
      subjects: [
        { subject: "Mathematics", marks: 42, max: 50, grade: "A" },
        { subject: "Science", marks: 38, max: 50, grade: "B+" },
        { subject: "English", marks: 45, max: 50, grade: "A+" },
        { subject: "Social Studies", marks: 40, max: 50, grade: "A" },
        { subject: "Hindi", marks: 44, max: 50, grade: "A" },
        { subject: "Computer Science", marks: 47, max: 50, grade: "A+" },
      ],
      remark: "Good progress. Revise Science diagrams.",
    },
  ],
  "S8A-002": [
    {
      resultId: "res-term-test-2",
      subjects: [
        { subject: "Mathematics", marks: 46, max: 50, grade: "A+" },
        { subject: "Science", marks: 44, max: 50, grade: "A" },
        { subject: "English", marks: 41, max: 50, grade: "A" },
        { subject: "Social Studies", marks: 43, max: 50, grade: "A" },
        { subject: "Hindi", marks: 39, max: 50, grade: "B+" },
        { subject: "Computer Science", marks: 48, max: 50, grade: "A+" },
      ],
      remark: "Excellent work in Mathematics.",
    },
  ],
};

export const ownResult = (studentId: string, resultId: string) => MARKS[studentId]?.find((r) => r.resultId === resultId);
