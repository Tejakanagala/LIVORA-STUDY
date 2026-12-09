"use client";
import { useMemo } from "react";
import type { QuizSummary } from "@/content/types";
import { resolveContentDay, todayActivities } from "./analysis";
import { today } from "./dates";
import { useAttempts, useDrafts, useProfile } from "./storage/repos";
import type { SubmittedAttempt } from "./records";

/** Shared client view of the student's stored data plus today's schedule. */
export function useStudentData(summaries: QuizSummary[]) {
  const profile = useProfile();
  const attemptsMap = useAttempts();
  const drafts = useDrafts();
  const ready = !!profile && attemptsMap !== undefined && drafts !== undefined;
  const studentId = profile?.studentId ?? "";

  return useMemo(() => {
    const attempts: SubmittedAttempt[] = Object.values(attemptsMap ?? {}).filter((a) => a.studentId === studentId);
    const realToday = ready ? today() : "";
    const content = ready ? resolveContentDay(summaries.filter((s) => s.kind !== "subject"), realToday) : null;
    const activities = content ? todayActivities(summaries, content.day, attempts, drafts ?? {}) : [];
    return { ready, studentId, attempts, drafts: drafts ?? {}, today: realToday, content, activities };
  }, [ready, attemptsMap, drafts, studentId, summaries]);
}
