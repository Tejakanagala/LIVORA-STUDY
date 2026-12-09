// Content model. Content is versioned and kept separate from student data
// (attempts, progress, rewards) so it can move to a CMS/backend later.

export type ActivityKind = "current-affairs" | "aptitude" | "ncert" | "subject";

/** The three daily activities shown on Home. Teacher subject quizzes are listed separately. */
export const ACTIVITY_KINDS: ActivityKind[] = ["current-affairs", "aptitude", "ncert"];

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  "current-affairs": "Current Affairs",
  aptitude: "Aptitude",
  ncert: "NCERT Revision",
  subject: "Subject quiz",
};

export type OptionId = "a" | "b" | "c" | "d";

export interface Option {
  id: OptionId;
  text: string;
}

export interface Topic {
  id: string; // stable id used for analysis, e.g. "rational-numbers"
  label: string; // shown to students
  chapterId?: string; // links Home recommendations / results to Subjects
}

export type AptitudeSlot = "foundation" | "logical" | "analytical" | "quantitative" | "applied";

export const APTITUDE_SLOTS: { slot: AptitudeSlot; label: string; focus: string }[] = [
  { slot: "foundation", label: "Foundation", focus: "Previous-class mathematics fundamentals" },
  { slot: "logical", label: "Logical reasoning", focus: "Patterns, sequences and relationships" },
  { slot: "analytical", label: "Analytical reasoning", focus: "Deduction and problem-solving" },
  { slot: "quantitative", label: "Quantitative aptitude", focus: "Competitive numerical ability" },
  { slot: "applied", label: "Applied aptitude", focus: "Real-life problems and data interpretation" },
];

/** A question as stored by editors, including the answer key. Server-only. */
export interface Question {
  id: string;
  prompt: string;
  options: Option[];
  correctOptionId: OptionId;
  explanation: string;
  tags: string[];
  topic: Topic;
  // Aptitude-only metadata
  slot?: AptitudeSlot;
  subtopic?: string;
  sourceClass?: number; // Q1 Foundation: the class the skill comes from
  curriculumTopic?: string; // Q1 Foundation: e.g. "Integers"
}

export interface Source {
  name: string;
  url?: string;
}

export interface CurrentAffairsIntro {
  kind: "current-affairs";
  headline: string;
  eventDate: string; // ISO date of the reported event
  source: Source;
  passage: string[];
}

export interface AptitudeIntro {
  kind: "aptitude";
  concept: string;
  conceptText: string[];
  example: { problem: string; steps: string[]; answer: string };
}

export interface NcertIntro {
  kind: "ncert";
  book: string;
  chapterId: string;
  chapterTitle: string;
  recap: string[];
}

export interface SubjectIntro {
  kind: "subject";
  subject: string;
  teacher: string;
  topics: string[];
  note?: string;
}

export type QuizIntro = CurrentAffairsIntro | AptitudeIntro | NcertIntro | SubjectIntro;

export interface QuizSet {
  id: string; // e.g. "g8-2026-12-08-aptitude"
  version: number; // attempts are tied to the version used for scoring
  grade: number;
  date: string; // ISO date the set is scheduled for
  kind: ActivityKind;
  title: string;
  intro: QuizIntro;
  questions: Question[];
  status: "draft" | "approved";
}

/** What the browser receives for a scored quiz: no answer keys or explanations. */
export interface PublicQuestion {
  id: string;
  prompt: string;
  options: Option[];
  topic: Topic;
  slot?: AptitudeSlot;
  sourceClass?: number;
  curriculumTopic?: string;
}

export interface PublicQuizSet {
  id: string;
  version: number;
  grade: number;
  date: string;
  kind: ActivityKind;
  title: string;
  intro: QuizIntro;
  questions: PublicQuestion[];
}

export interface QuizSummary {
  id: string;
  version: number;
  date: string;
  kind: ActivityKind;
  title: string;
  questionCount: number;
  subjectName?: string; // subject quizzes only
}

// ---------- Curriculum (Subjects tab) ----------

export interface PracticeQuestion {
  id: string;
  prompt: string;
  options: Option[];
  correctOptionId: OptionId;
  explanation: string;
}

export interface LessonSection {
  id: string;
  title: string;
  body: string[];
}

export interface Chapter {
  id: string;
  subjectId: string;
  title: string;
  summary: string;
  available: boolean;
  sections: LessonSection[];
  practice: PracticeQuestion[];
  topicIds: string[]; // analysis topics that map to this chapter
}

export interface Subject {
  id: string;
  name: string;
  chapterIds: string[];
}

export type HomeworkStatus = "assigned" | "in-progress" | "submitted" | "revision-requested" | "reviewed";

export interface HomeworkTask {
  id: string;
  subjectId: string;
  chapterId?: string;
  title: string;
  instructions: string;
  assignedOn: string;
  dueDate: string;
  teacher: string;
  // Seeded teacher-side state for the demo (teacher review is next phase)
  seededStatus?: HomeworkStatus;
  seededFeedback?: string;
  seededGrade?: string;
}
