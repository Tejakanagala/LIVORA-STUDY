import { NextResponse } from "next/server";
import { getSetForGrading } from "@/content/catalog";
import { gradeSet } from "@/lib/grading";
import { getSessionUser } from "@/lib/auth";
import type { OptionId } from "@/content/types";
import { recordScore } from "@/server/leaderboard";

// Server-side grading against the exact content version the student answered.
// Requires a signed-in student; access is checked by getSetForGrading. The
// score is recorded once per student + quiz + version (first submission wins)
// for the grade leaderboard. Answers and review state stay on the device.

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "student") return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  let body: { quizId?: string; version?: number; answers?: Record<string, OptionId> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const { quizId, version, answers } = body;
  if (typeof quizId !== "string" || typeof version !== "number" || !answers || typeof answers !== "object")
    return NextResponse.json({ error: "quizId, version and answers are required" }, { status: 400 });
  const set = await getSetForGrading(quizId, version, user); // enforces grade + school access
  if (!set) return NextResponse.json({ error: "Quiz version not found" }, { status: 404 });
  const result = gradeSet(set, answers);
  await recordScore(user, set.grade, result).catch((e) => console.error("[grade] could not record score", e));
  return NextResponse.json(result);
}
