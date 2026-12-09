import type { ActivityKind, OptionId, Topic } from "@/content/types";

// Student-data records. Kept separate from content so each collection can
// move to its own backend table: attempts, progress, rewards, profile.

export interface GradedItem {
  questionId: string;
  selectedOptionId: OptionId | null;
  correctOptionId: OptionId;
  correct: boolean;
  explanation: string;
  topic: Topic;
  tags: string[];
}

export interface GradeResult {
  quizId: string;
  version: number;
  kind: ActivityKind;
  date: string;
  score: number;
  total: number;
  items: GradedItem[];
  gradedAt: string;
}

export interface QuizDraft {
  quizId: string;
  version: number;
  answers: Record<string, OptionId>;
  index: number;
  phase: "intro" | "answering" | "review";
  updatedAt: string;
}

export interface SubmittedAttempt extends GradeResult {
  studentId: string;
  submittedAt: string;
  reviewedAt?: string;
}
