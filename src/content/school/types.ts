export interface SessionStudent {
  studentId: string;
  name: string;
  firstName: string;
  schoolCode: string;
  schoolName: string;
  grade: number;
  section: string;
  classId: string; // e.g. "LIV-DEMO:8-A"
  character: StudentCharacter;
}

/** Stored on the server so classmates see each other's avatar. */
export interface StudentCharacter {
  gender: "male" | "female" | null;
  avatarId: string | null; // null until the student's first pick
  petId: string | null;
  avatarChangesLeft: number; // 1 → may change once more, 0 → locked
  petChangesLeft: number;
}

export interface SchoolEvent {
  id: string;
  title: string;
  date: string; // ISO date
  time?: string;
  venue: string;
  banner?: "science-fair";
  summary: string;
  details: string[];
  classIds: string[] | "all";
  sample: true;
}

export interface Exam {
  id: string;
  subject: string;
  date: string;
  time?: string;
  note?: string; // e.g. date change
  classIds: string[];
  sample: true;
}

export interface ResultAnnouncement {
  id: string;
  title: string;
  publishedOn: string;
  classIds: string[];
  sample: true;
}

export interface StudentResult {
  resultId: string;
  subjects: { subject: string; marks: number; max: number; grade: string }[];
  remark?: string;
}

export interface Notice {
  id: string;
  kind: "announcement" | "exam" | "result";
  title: string;
  body: string[];
  date: string;
  link?: { href: string; label: string };
  classIds: string[] | "all";
  sample: true;
}

export interface LeaderboardEntry {
  alias: string;
  stars: number;
  avatarId?: string | null;
  section?: string;
  me?: boolean;
}
