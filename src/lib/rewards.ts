import type { ActivityKind } from "@/content/types";
import type { SubmittedAttempt } from "./records";

// Badges are earned after a scored set is submitted AND reviewed. Each badge
// unlocks a matching charm the pet can wear. Pure so the server can reuse it.

export interface Badge {
  id: string;
  name: string;
  description: string;
  charmId: string;
  earnedBy: (a: SubmittedAttempt) => boolean;
  hint: string; // how to earn it, for the "earn your first badge" list
}

export interface Charm {
  id: string;
  name: string;
  color: string;
  icon: "star" | "book" | "leaf" | "sun";
}

const firstOf = (kind: ActivityKind) => (a: SubmittedAttempt) => a.kind === kind;

export const BADGES: Badge[] = [
  { id: "badge-first-aptitude", name: "Aptitude Explorer", description: "Submitted and reviewed your first Aptitude set.", charmId: "charm-star", earnedBy: firstOf("aptitude"), hint: "Finish and review an Aptitude set" },
  { id: "badge-news-reader", name: "News Reader", description: "Submitted and reviewed your first Current Affairs set.", charmId: "charm-book", earnedBy: firstOf("current-affairs"), hint: "Finish and review a Current Affairs set" },
  { id: "badge-chapter-reviser", name: "Chapter Reviser", description: "Submitted and reviewed your first NCERT Revision set.", charmId: "charm-leaf", earnedBy: firstOf("ncert"), hint: "Finish and review an NCERT Revision set" },
  { id: "badge-perfect-five", name: "Perfect Five", description: "Scored 5 out of 5 on a daily set.", charmId: "charm-sun", earnedBy: (a) => a.total > 0 && a.score === a.total, hint: "Score 5 out of 5 on any daily set" },
];

export const CHARMS: Charm[] = [
  { id: "charm-star", name: "Star charm", color: "#E9B949", icon: "star" },
  { id: "charm-book", name: "Book charm", color: "#7C6BD6", icon: "book" },
  { id: "charm-leaf", name: "Leaf charm", color: "#4FA65B", icon: "leaf" },
  { id: "charm-sun", name: "Sun charm", color: "#F08A3C", icon: "sun" },
];

export const getBadge = (id: string) => BADGES.find((b) => b.id === id);
export const getCharm = (id: string | null | undefined) => CHARMS.find((c) => c.id === id);

/** Badge ids newly earned by a reviewed attempt, given the ids already owned. */
export function newBadgesFor(attempt: SubmittedAttempt, owned: string[]): Badge[] {
  if (!attempt.reviewedAt) return [];
  return BADGES.filter((b) => !owned.includes(b.id) && b.earnedBy(attempt));
}
