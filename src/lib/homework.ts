import type { HomeworkStatus, HomeworkTask } from "@/content/types";
import type { Progress } from "./storage/repos";

export const HOMEWORK_LABELS: Record<HomeworkStatus, string> = {
  assigned: "Assigned",
  "in-progress": "In progress",
  submitted: "Submitted",
  "revision-requested": "Revision requested",
  reviewed: "Reviewed",
};

export function homeworkStatus(task: HomeworkTask, progress: Progress | undefined, day: string) {
  const local = progress?.homework[task.id];
  const status: HomeworkStatus = task.seededStatus ?? local?.status ?? "assigned";
  const outstanding = status === "assigned" || status === "in-progress" || status === "revision-requested";
  const overdue = outstanding && day > task.dueDate;
  return { status, overdue, outstanding, local };
}
