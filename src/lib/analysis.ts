import { ACTIVITY_KINDS, ACTIVITY_LABELS, type ActivityKind, type QuizSummary, type Topic } from "@/content/types";
import { chapterForTopic } from "@/content/grade8/curriculum";
import type { QuizDraft, SubmittedAttempt } from "./records";
import { addDays, formatDay, localDate, weekStart } from "./dates";

// Home analysis, computed only from stored, submitted results.
// Unanswered or draft questions never count toward strengths or weak topics.

export const MIN_ANSWERS_FOR_INSIGHTS = 5;
export const MIN_TOPIC_ANSWERS = 3;
export const STRENGTH_AT = 0.75;
export const PRACTISE_BELOW = 0.6;
export const TOPIC_WINDOW_DAYS = 14;

export type ActivityState = "start" | "resume" | "review";

export interface TodayActivity {
  kind: ActivityKind;
  label: string;
  summary?: QuizSummary;
  state: ActivityState | "unavailable";
  answered: number;
  score?: { score: number; total: number };
}

export function todayActivities(
  summaries: QuizSummary[],
  day: string,
  attempts: SubmittedAttempt[],
  drafts: Record<string, QuizDraft>,
): TodayActivity[] {
  return ACTIVITY_KINDS.map((kind) => {
    const summary = summaries.find((s) => s.date === day && s.kind === kind);
    if (!summary) return { kind, label: ACTIVITY_LABELS[kind], state: "unavailable", answered: 0 };
    const attempt = attempts.find((a) => a.quizId === summary.id && a.version === summary.version);
    if (attempt)
      return { kind, label: ACTIVITY_LABELS[kind], summary, state: "review", answered: attempt.total, score: { score: attempt.score, total: attempt.total } };
    const draft = drafts[summary.id];
    const answered = draft && draft.version === summary.version ? Object.keys(draft.answers).length : 0;
    const started = !!draft && draft.version === summary.version && (answered > 0 || draft.phase !== "intro");
    return { kind, label: ACTIVITY_LABELS[kind], summary, state: started ? "resume" : "start", answered };
  });
}

export interface WeekStats {
  start: string;
  end: string;
  scored: number;
  correct: number;
  accuracy: number | null;
  completed: number;
}

export function weekStats(attempts: SubmittedAttempt[], anyDayInWeek: string): WeekStats {
  const start = weekStart(anyDayInWeek);
  const end = addDays(start, 6);
  const inWeek = attempts.filter((a) => {
    const d = localDate(new Date(a.submittedAt));
    return d >= start && d <= end;
  });
  const scored = inWeek.reduce((n, a) => n + a.items.filter((i) => i.selectedOptionId !== null).length, 0);
  const correct = inWeek.reduce((n, a) => n + a.score, 0);
  return { start, end, scored, correct, accuracy: scored ? correct / scored : null, completed: inWeek.length };
}

export interface TopicStat {
  topic: Topic;
  correct: number;
  total: number;
  accuracy: number;
  lastDate: string;
  kinds: ActivityKind[];
}

export type TopicInsights =
  | { state: "insufficient"; answered: number; needed: number }
  | { state: "ready"; strengths: TopicStat[]; practise: TopicStat[]; building: TopicStat[] };

export function topicStats(attempts: SubmittedAttempt[], day: string): TopicStat[] {
  const from = addDays(day, -(TOPIC_WINDOW_DAYS - 1));
  const map = new Map<string, TopicStat>();
  for (const a of attempts) {
    const d = localDate(new Date(a.submittedAt));
    if (d < from || d > day) continue;
    for (const item of a.items) {
      if (item.selectedOptionId === null) continue; // never infer from unanswered questions
      const s = map.get(item.topic.id) ?? { topic: item.topic, correct: 0, total: 0, accuracy: 0, lastDate: d, kinds: [] };
      s.total += 1;
      if (item.correct) s.correct += 1;
      if (d > s.lastDate) s.lastDate = d;
      if (!s.kinds.includes(a.kind)) s.kinds.push(a.kind);
      map.set(item.topic.id, s);
    }
  }
  return [...map.values()].map((s) => ({ ...s, accuracy: s.correct / s.total }));
}

export function topicInsights(attempts: SubmittedAttempt[], day: string): TopicInsights {
  const stats = topicStats(attempts, day);
  const answered = stats.reduce((n, s) => n + s.total, 0);
  if (answered < MIN_ANSWERS_FOR_INSIGHTS) return { state: "insufficient", answered, needed: MIN_ANSWERS_FOR_INSIGHTS };
  const enough = stats.filter((s) => s.total >= MIN_TOPIC_ANSWERS);
  return {
    state: "ready",
    strengths: enough.filter((s) => s.accuracy >= STRENGTH_AT).sort((a, b) => b.accuracy - a.accuracy || b.total - a.total),
    practise: enough.filter((s) => s.accuracy < PRACTISE_BELOW).sort((a, b) => a.accuracy - b.accuracy || b.total - a.total),
    building: stats.filter((s) => s.total < MIN_TOPIC_ANSWERS),
  };
}

export interface NextAction {
  type: "daily" | "topic" | "caught-up";
  title: string;
  reason: string;
  href: string;
  cta: string;
}

export function nextAction(activities: TodayActivity[], attempts: SubmittedAttempt[], day: string): NextAction {
  const done = activities.filter((a) => a.state === "review").length;
  const available = activities.filter((a) => a.state !== "unavailable").length;
  const inProgress = activities.find((a) => a.state === "resume");
  if (inProgress?.summary) {
    const total = inProgress.summary.questionCount;
    return {
      type: "daily",
      title: `Finish today's ${inProgress.label}`,
      reason: `You've answered ${inProgress.answered} of ${total} questions so far. Your answers are saved as a draft.`,
      href: `/learn/${inProgress.summary.id}`,
      cta: "Resume",
    };
  }
  const notStarted = activities.find((a) => a.state === "start");
  if (notStarted?.summary) {
    return {
      type: "daily",
      title: `Start today's ${notStarted.label}`,
      reason: `${done} of ${available} daily activities done today. ${notStarted.label} is next.`,
      href: `/learn/${notStarted.summary.id}`,
      cta: "Start",
    };
  }
  const insights = topicInsights(attempts, day);
  if (insights.state === "ready") {
    const target = insights.practise.find((s) => chapterForTopic(s.topic.id)) ?? insights.practise[0];
    if (target) {
      const chapter = chapterForTopic(target.topic.id);
      const sources = target.kinds.map((k) => ACTIVITY_LABELS[k]).join(" and ");
      return {
        type: "topic",
        title: `Practise ${target.topic.label}`,
        reason: `You answered ${target.correct} of ${target.total} ${target.topic.label} questions correctly in ${sources} (latest ${formatDay(target.lastDate)}).`,
        href: chapter ? `/subjects/${chapter.subjectId}/${chapter.id}` : "/learn",
        cta: chapter ? "Open chapter" : "Open Learn",
      };
    }
  }
  return {
    type: "caught-up",
    title: "You're done for today",
    reason:
      insights.state === "ready"
        ? "No topic in your recent results is below 60%. Keep going with your current chapter."
        : `Today's sets are complete. Answer ${Math.max(0, MIN_ANSWERS_FOR_INSIGHTS - insights.answered)} more scored questions to unlock topic advice.`,
    href: "/subjects",
    cta: "Continue learning",
  };
}

export function stars(attempts: SubmittedAttempt[]) {
  return attempts.reduce((n, a) => n + a.score, 0);
}

/** Consecutive days with at least one submitted set, ending today (or yesterday if today is not yet done). */
export function streak(attempts: SubmittedAttempt[], day: string) {
  const days = new Set(attempts.map((a) => localDate(new Date(a.submittedAt))));
  let cursor = days.has(day) ? day : addDays(day, -1);
  let n = 0;
  while (days.has(cursor)) {
    n += 1;
    cursor = addDays(cursor, -1);
  }
  return n;
}

/** The latest scheduled day with published content on or before `day`. */
export function resolveContentDay(summaries: QuizSummary[], day: string): { day: string; isToday: boolean } | null {
  const dates = [...new Set(summaries.map((s) => s.date))].sort().reverse();
  if (dates.includes(day)) return { day, isToday: true };
  const prev = dates.find((d) => d < day);
  return prev ? { day: prev, isToday: false } : dates.length ? { day: dates[dates.length - 1], isToday: false } : null;
}

// ------------------------------------------------------------------ Home companion card

export interface HomeAction {
  kind: "resume" | "start" | "review" | "none";
  label: string; // primary button text
  href: string;
  message: string; // the companion's one contextual message
  done: number;
  available: number;
}

/**
 * The one primary action on Home, from real state:
 * 1) a daily quiz with a saved draft → Resume that draft;
 * 2) otherwise an incomplete daily quiz → Start <activity>;
 * 3) all complete → Review today's results (the most recent result view).
 */
export function homeAction(activities: TodayActivity[], attempts: SubmittedAttempt[]): HomeAction {
  const available = activities.filter((a) => a.state !== "unavailable");
  const doneList = available.filter((a) => a.state === "review");
  const done = doneList.length;
  const base = { done, available: available.length };
  if (!available.length)
    return { ...base, kind: "none", label: "Open Learn", href: "/learn", message: "No daily quizzes are published yet today. You can practise in Learn." };

  const draft = available.find((a) => a.state === "resume");
  if (draft?.summary)
    return {
      ...base,
      kind: "resume",
      label: `Resume ${draft.label}`,
      href: `/learn/${draft.summary.id}`,
      message: `You've answered ${draft.answered} of ${draft.summary.questionCount} in ${draft.label}. Your answers are saved — let's finish it.`,
    };

  const next = available.find((a) => a.state === "start");
  if (next?.summary) {
    const last = [...doneList].pop();
    const message =
      done === 0
        ? `${available.length} quizzes are waiting today. Let's begin with ${next.label}.`
        : `Nice — ${done} of ${available.length} done${last?.score ? ` (${last.score.score}/${last.score.total} in ${last.label})` : ""}. ${next.label} is next.`;
    return { ...base, kind: "start", label: `Start ${next.label}`, href: `/learn/${next.summary.id}`, message };
  }

  const ids = new Set(doneList.map((a) => a.summary!.id));
  const todays = attempts.filter((a) => ids.has(a.quizId)).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const correct = todays.reduce((n, a) => n + a.score, 0);
  const total = todays.reduce((n, a) => n + a.total, 0);
  return {
    ...base,
    kind: "review",
    label: "Review today's results",
    href: todays[0] ? `/learn/${todays[0].quizId}` : "/learn",
    message: `All ${done} done today — ${correct} of ${total} correct. Review today's results to see every explanation.`,
  };
}
