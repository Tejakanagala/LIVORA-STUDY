import type { LeaderboardEntry, ResultAnnouncement } from "./types";

// SAMPLE school data for the demo school (LIV-DEMO), class 8-A.
// Everything here is labelled as sample in the UI.

const C8A = "LIV-DEMO:8-A";

// Events, exams and notices now live in the database (managed by admins);
// see src/server/updates.ts. Results and the class leaderboard stay sample data.

export const RESULTS: ResultAnnouncement[] = [
  { id: "res-term-test-2", title: "Term Test 2 Results", publishedOn: "2026-12-05", classIds: [C8A], sample: true },
];

/** Sample weekly class ranking (stars from daily quizzes) for the week starting `week`. */
export const CLASS_LEADERBOARD: { classId: string; week: string; entries: LeaderboardEntry[] }[] = [
  {
    classId: C8A,
    week: "2026-12-07",
    entries: [
      { alias: "Swift Falcon", stars: 14 },
      { alias: "Bright Lotus", stars: 12 },
      { alias: "Clever Comet", stars: 11 },
      { alias: "Calm River", stars: 9 },
      { alias: "Sunny Maple", stars: 7 },
      { alias: "Brave Tiger", stars: 6 },
      { alias: "Quiet Pebble", stars: 4 },
      { alias: "Happy Kite", stars: 2 },
    ],
  },
];

const forClass = (ids: string[] | "all", classId: string) => ids === "all" || ids.includes(classId);
export const sampleResultsFor = (classId: string) => RESULTS.filter((r) => forClass(r.classIds, classId));
export const sampleLeaderboardFor = (classId: string) => CLASS_LEADERBOARD.filter((l) => l.classId === classId);
