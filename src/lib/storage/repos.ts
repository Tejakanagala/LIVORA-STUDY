"use client";
import type { OptionId } from "@/content/types";
import type { SessionStudent } from "@/content/school/types";
import { DEFAULT_PET_ID, defaultAvatarFor } from "@/lib/characters";
import type { GradeResult, QuizDraft, SubmittedAttempt } from "@/lib/records";
import { BADGES, newBadgesFor, type Badge } from "@/lib/rewards";
import { read, update, useCollection, write } from "./store";

// Student data, one collection per concern (profile/preferences, settings,
// drafts, attempts, progress, rewards, notices). Each maps to one backend
// table later. All of it lives in this browser for the demo.

// ---------------------------------------------------------------- profile + preferences
export interface Profile {
  studentId: string;
  name: string;
  firstName: string;
  schoolName: string;
  grade: number;
  section: string;
  classId: string;
  avatarId: string; // illustrated avatar (Home card, tour, rewards)
  petId: string; // study buddy pet
  photo: string | null; // optional profile photo (header button only), data URL
  createdAt: string;
  updatedAt: string;
}

const PROFILE = "profile";
export const useProfile = () => useCollection<Profile | null>(PROFILE, null);
export const getProfile = () => read<Profile | null>(PROFILE, null);

/** Create the local profile for a signed-in student on first use on this device. */
export function ensureProfile(s: SessionStudent) {
  const existing = getProfile();
  if (existing && existing.studentId === s.studentId) return existing;
  const now = new Date().toISOString();
  const p: Profile = {
    studentId: s.studentId,
    name: s.name,
    firstName: s.firstName,
    schoolName: s.schoolName,
    grade: s.grade,
    section: s.section,
    classId: s.classId,
    avatarId: s.character.avatarId ?? defaultAvatarFor(s.character.gender),
    petId: s.character.petId ?? DEFAULT_PET_ID,
    photo: null,
    createdAt: now,
    updatedAt: now,
  };
  write(PROFILE, p);
  return p;
}

export function updatePreferences(patch: Partial<Pick<Profile, "avatarId" | "petId" | "photo">>) {
  update<Profile | null>(PROFILE, null, (p) => (p ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p));
}

// ---------------------------------------------------------------- settings
export interface Settings {
  motion: "system" | "reduce" | "full";
  hidePet: boolean;
  tour: "pending" | "done" | "skipped";
}
const SETTINGS = "settings";
const DEFAULT_SETTINGS: Settings = { motion: "system", hidePet: false, tour: "pending" };
export const useSettings = () => useCollection<Settings>(SETTINGS, DEFAULT_SETTINGS);
export const getSettings = () => read<Settings>(SETTINGS, DEFAULT_SETTINGS);
export const updateSettings = (patch: Partial<Settings>) => update<Settings>(SETTINGS, DEFAULT_SETTINGS, (s) => ({ ...s, ...patch }));

// ---------------------------------------------------------------- drafts
const DRAFTS = "drafts";
export const useDrafts = () => useCollection<Record<string, QuizDraft>>(DRAFTS, {});
export const getDraft = (quizId: string) => read<Record<string, QuizDraft>>(DRAFTS, {})[quizId];
export function saveDraft(draft: Omit<QuizDraft, "updatedAt">) {
  update<Record<string, QuizDraft>>(DRAFTS, {}, (all) => ({ ...all, [draft.quizId]: { ...draft, updatedAt: new Date().toISOString() } }));
}
export function clearDraft(quizId: string) {
  update<Record<string, QuizDraft>>(DRAFTS, {}, (all) => {
    const next = { ...all };
    delete next[quizId];
    return next;
  });
}

// ---------------------------------------------------------------- attempts
// One scored submission per student + quiz + version.
const ATTEMPTS = "attempts";
export const attemptKey = (studentId: string, quizId: string, version: number) => `${studentId}:${quizId}:v${version}`;
export const useAttempts = () => useCollection<Record<string, SubmittedAttempt>>(ATTEMPTS, {});
export const getAttempts = () => read<Record<string, SubmittedAttempt>>(ATTEMPTS, {});

const inflight = new Map<string, Promise<SubmittedAttempt>>();
export class SubmitError extends Error {}

/** Idempotent submit: a retry, double tap or second tab returns the stored result. */
export async function submitAttempt(
  studentId: string,
  quiz: { id: string; version: number },
  answers: Record<string, OptionId>,
): Promise<{ attempt: SubmittedAttempt; duplicate: boolean }> {
  const key = attemptKey(studentId, quiz.id, quiz.version);
  const existing = getAttempts()[key];
  if (existing) return { attempt: existing, duplicate: true };
  const pending = inflight.get(key);
  if (pending) return { attempt: await pending, duplicate: true };

  const run = (async () => {
    let res: Response;
    try {
      res = await fetch("/api/grade", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": key },
        body: JSON.stringify({ quizId: quiz.id, version: quiz.version, answers }),
      });
    } catch {
      throw new SubmitError("You seem to be offline.");
    }
    if (res.status === 401) throw new SubmitError("Your session has ended. Sign in again.");
    if (!res.ok) throw new SubmitError(`The server couldn't grade this set (${res.status}).`);
    const result = (await res.json()) as GradeResult;
    const again = getAttempts()[key];
    if (again) return again;
    const attempt: SubmittedAttempt = { ...result, studentId, submittedAt: new Date().toISOString() };
    update<Record<string, SubmittedAttempt>>(ATTEMPTS, {}, (all) => (all[key] ? all : { ...all, [key]: attempt }));
    clearDraft(quiz.id);
    return getAttempts()[key];
  })();

  inflight.set(key, run);
  try {
    return { attempt: await run, duplicate: false };
  } finally {
    inflight.delete(key);
  }
}

export function markReviewed(studentId: string, quizId: string, version: number): SubmittedAttempt | undefined {
  const key = attemptKey(studentId, quizId, version);
  update<Record<string, SubmittedAttempt>>(ATTEMPTS, {}, (all) =>
    all[key] && !all[key].reviewedAt ? { ...all, [key]: { ...all[key], reviewedAt: new Date().toISOString() } } : all,
  );
  return getAttempts()[key];
}

// ---------------------------------------------------------------- progress (lessons, practice, homework)
export type HomeworkLocalStatus = "in-progress" | "submitted";
export interface Progress {
  lessons: Record<string, { done: string[]; lastSectionId?: string; updatedAt: string }>;
  lastChapterId?: string;
  practice: Record<string, Record<string, { selected: OptionId; correct: boolean }>>;
  homework: Record<string, { text: string; status: HomeworkLocalStatus; submittedAt?: string; receipt?: string }>;
}
const PROGRESS = "progress";
const EMPTY_PROGRESS: Progress = { lessons: {}, practice: {}, homework: {} };
export const useProgress = () => useCollection<Progress>(PROGRESS, EMPTY_PROGRESS);
const updateProgress = (fn: (p: Progress) => Progress) => update<Progress>(PROGRESS, EMPTY_PROGRESS, fn);

export function openSection(chapterId: string, sectionId: string) {
  updateProgress((p) => {
    const l = p.lessons[chapterId] ?? { done: [], updatedAt: "" };
    return { ...p, lastChapterId: chapterId, lessons: { ...p.lessons, [chapterId]: { ...l, lastSectionId: sectionId, updatedAt: new Date().toISOString() } } };
  });
}
export function toggleSectionDone(chapterId: string, sectionId: string, done: boolean) {
  updateProgress((p) => {
    const l = p.lessons[chapterId] ?? { done: [], updatedAt: "" };
    const set = new Set(l.done);
    if (done) set.add(sectionId);
    else set.delete(sectionId);
    return { ...p, lastChapterId: chapterId, lessons: { ...p.lessons, [chapterId]: { ...l, done: [...set], lastSectionId: sectionId, updatedAt: new Date().toISOString() } } };
  });
}
export function recordPractice(chapterId: string, questionId: string, selected: OptionId, correct: boolean) {
  updateProgress((p) => ({ ...p, practice: { ...p.practice, [chapterId]: { ...(p.practice[chapterId] ?? {}), [questionId]: { selected, correct } } } }));
}
export function resetPractice(chapterId: string) {
  updateProgress((p) => ({ ...p, practice: { ...p.practice, [chapterId]: {} } }));
}
export function saveHomeworkDraft(id: string, text: string) {
  updateProgress((p) => (p.homework[id]?.status === "submitted" ? p : { ...p, homework: { ...p.homework, [id]: { text, status: "in-progress" } } }));
}
export function submitHomework(id: string, text: string) {
  updateProgress((p) => {
    if (p.homework[id]?.status === "submitted") return p;
    const receipt = `HW-${id.slice(3, 9).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
    return { ...p, homework: { ...p.homework, [id]: { text, status: "submitted", submittedAt: new Date().toISOString(), receipt } } };
  });
}

// ---------------------------------------------------------------- rewards
export interface Rewards {
  badges: { id: string; earnedAt: string; attemptKey: string }[];
  charms: { id: string; earnedAt: string }[];
  equippedCharm: string | null;
  celebrated: string[]; // badge ids whose reward screen has been shown
}
const REWARDS = "rewards";
const EMPTY_REWARDS: Rewards = { badges: [], charms: [], equippedCharm: null, celebrated: [] };
export const useRewards = () => useCollection<Rewards>(REWARDS, EMPTY_REWARDS);
export const getRewards = () => read<Rewards>(REWARDS, EMPTY_REWARDS);

/** Grant any badges (and matching charms) this reviewed attempt earns. Idempotent. */
export function grantRewardsFor(attempt: SubmittedAttempt): Badge[] {
  let granted: Badge[] = [];
  update<Rewards>(REWARDS, EMPTY_REWARDS, (r) => {
    granted = newBadgesFor(attempt, r.badges.map((b) => b.id));
    if (!granted.length) return r;
    const now = new Date().toISOString();
    const key = attemptKey(attempt.studentId, attempt.quizId, attempt.version);
    const charms = [...r.charms];
    for (const b of granted) if (!charms.some((c) => c.id === b.charmId)) charms.push({ id: b.charmId, earnedAt: now });
    return {
      ...r,
      badges: [...r.badges, ...granted.map((b) => ({ id: b.id, earnedAt: now, attemptKey: key }))],
      charms,
      equippedCharm: r.equippedCharm ?? granted[0].charmId,
    };
  });
  return granted;
}
export function markCelebrated(ids: string[]) {
  update<Rewards>(REWARDS, EMPTY_REWARDS, (r) => ({ ...r, celebrated: [...new Set([...r.celebrated, ...ids])] }));
}
export function equipCharm(id: string | null) {
  update<Rewards>(REWARDS, EMPTY_REWARDS, (r) => (id && !r.charms.some((c) => c.id === id) ? r : { ...r, equippedCharm: id }));
}

// ---------------------------------------------------------------- notices (read state)
const NOTICES_READ = "notices-read";
export const useReadNotices = () => useCollection<string[]>(NOTICES_READ, []);
export function markNoticeRead(id: string) {
  update<string[]>(NOTICES_READ, [], (ids) => (ids.includes(id) ? ids : [...ids, id]));
}

// ---------------------------------------------------------------- demo seed (returning student)
export interface DemoSeed {
  attempts: SubmittedAttempt[];
  badges: { id: string; earnedAt: string; attemptKey: string }[];
}
/** Apply a returning-student demo history, only if this device has no data for them yet. */
export function applySeedIfEmpty(student: SessionStudent, seed: DemoSeed | null) {
  const fresh = !getProfile();
  ensureProfile(student);
  if (!seed || !fresh) return;
  write(ATTEMPTS, Object.fromEntries(seed.attempts.map((a) => [attemptKey(a.studentId, a.quizId, a.version), a])));
  const earned = seed.badges.map((b) => ({ id: b.id, earnedAt: b.earnedAt, attemptKey: b.attemptKey }));
  const charms = earned.map((b) => ({ id: BADGES.find((x) => x.id === b.id)!.charmId, earnedAt: b.earnedAt }));
  write<Rewards>(REWARDS, { badges: earned, charms, equippedCharm: charms[0]?.id ?? null, celebrated: earned.map((b) => b.id) });
  updateSettings({ tour: "done" });
}
