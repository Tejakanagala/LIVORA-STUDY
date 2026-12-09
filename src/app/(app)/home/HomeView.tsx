"use client";
import Link from "next/link";
import { useState } from "react";
import { ScienceFairBanner } from "@/components/EventBanner";
import { chapterForTopic } from "@/content/grade8/curriculum";
import type { Exam, LeaderboardEntry, ResultAnnouncement, SchoolEvent } from "@/content/school/types";
import type { QuizSummary } from "@/content/types";
import { MIN_TOPIC_ANSWERS, homeAction, nextAction, stars, streak, topicInsights, weekStats, type TodayActivity } from "@/lib/analysis";
import { formatDay, localDate, weekStart } from "@/lib/dates";
import { useProfile, useRewards, useSettings } from "@/lib/storage/repos";
import { CompanionCard, PendingCelebration } from "./CompanionCard";
import { AutoRefresh } from "@/components/AutoRefresh";
import { MiniAvatar, PetArt } from "@/components/Characters";
import { BannerCarousel, type HomeBanner } from "./BannerCarousel";
import { useStudentData } from "@/lib/useStudentData";

const pct = (x: number) => `${Math.round(x * 100)}%`;

const ICONS: Record<string, string> = {
  "current-affairs": "M5 5h11v14H6a1 1 0 0 1-1-1zM16 9h3v9a1 1 0 0 1-1 1h-2M8 8h5M8 11h5M8 14h3",
  aptitude: "M4 19h16M6 16v-3M10 16V9M14 16v-5M18 16V5",
  ncert: "M4 6.5C6.5 5 9.5 5 12 6.5 14.5 5 17.5 5 20 6.5V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0zM12 6.5V19",
};
const BLURB: Record<string, string> = {
  "current-affairs": "Quiz on a dated, sourced news passage",
  aptitude: "Practise logical and numerical skills",
  ncert: "Revise key concepts from NCERT",
};

function QuizRow({ a }: { a: TodayActivity }) {
  const label = a.state === "start" ? "Start" : a.state === "resume" ? "Resume" : a.state === "review" ? "Review" : null;
  return (
    <li className="quiz-row" data-testid={`activity-${a.kind}`} data-state={a.state}>
      <span className="icon-tile" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
          <path d={ICONS[a.kind]} />
        </svg>
      </span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <strong>{a.label}</strong>
        <div className="xs muted">{BLURB[a.kind]}</div>
        {a.state === "resume" && a.summary && <div className="xs" style={{ color: "var(--warn)" }}>{a.answered} of {a.summary.questionCount} answered</div>}
        {a.state === "review" && a.score && <div className="xs" style={{ color: "var(--ok)" }}>Done · {a.score.score}/{a.score.total}</div>}
        {a.state === "unavailable" && <div className="xs muted">Not published today</div>}
      </div>
      {label && a.summary && (
        <Link className={`btn btn-sm btn-soft`} href={`/learn/${a.summary.id}`} aria-label={`${label} ${a.label}`} data-testid={`activity-${a.kind}-action`}>
          {label}
        </Link>
      )}
    </li>
  );
}

function Leaderboard({ entries, grade }: { entries: LeaderboardEntry[]; grade: number }) {
  const anyStars = entries.some((e) => e.stars > 0);
  if (!anyStars)
    return (
      <div className="empty" data-testid="leaderboard-empty">
        <strong>No rankings yet this week.</strong>
        <p className="small muted" style={{ margin: "4px 0 0" }}>The Class {grade} ranking appears once students complete daily quizzes this week.</p>
      </div>
    );
  let rank = 0;
  let prev = -1;
  const ranked = entries.map((r, i) => {
    if (r.stars !== prev) rank = i + 1;
    prev = r.stars;
    return { ...r, rank };
  });
  return (
    <div data-testid="leaderboard">
      <ol className="leaderboard" aria-label={`Weekly Class ${grade} ranking`}>
        {ranked.map((r) => (
          <li key={`${r.alias}-${r.section}`} className={r.me ? "me" : ""} aria-current={r.me ? "true" : undefined} data-testid={r.me ? "leaderboard-me" : "leaderboard-row"}>
            <span className="lb-rank">{r.me && r.stars === 0 ? "–" : r.rank}</span>
            <MiniAvatar id={r.avatarId} expr={r.rank === 1 && r.stars > 0 ? "trophy" : "proud"} size={36} />
            <span className="lb-name">
              {r.alias}
              {r.section && <span className="xs muted"> · {grade}-{r.section}</span>}
            </span>
            <span className="lb-stars">★ {r.stars}</span>
          </li>
        ))}
      </ol>
      <p className="xs muted" style={{ margin: "8px 2px 0" }}>
        Class {grade} only · ranked by stars from this week&apos;s quizzes. Classmates appear by first name and initial. Exam marks are never shown here.
      </p>
    </div>
  );
}

export function HomeView({
  preparing = false,
  summaries,
  events,
  exams,
  results,
  leaderboard,
  banners,
  grade,
}: {
  preparing?: boolean;
  summaries: QuizSummary[];
  events: SchoolEvent[];
  exams: Exam[];
  results: ResultAnnouncement[];
  leaderboard: { week: string; entries: LeaderboardEntry[] };
  banners: HomeBanner[];
  grade: number;
}) {
  const { ready, attempts, today, activities } = useStudentData(summaries);
  const profile = useProfile();
  const rewards = useRewards();
  const settings = useSettings();
  const [tab, setTab] = useState<"leaderboard" | "analysis">("leaderboard");

  if (!ready || !profile || !rewards) return <p className="muted">Loading your Home…</p>;

  const hasAwards = rewards.badges.length > 0;
  const home = homeAction(activities, attempts);
  const done = activities.filter((a) => a.state === "review").length;
  const available = activities.filter((a) => a.state !== "unavailable").length;
  const week = weekStats(attempts, today);
  const insights = topicInsights(attempts, today);
  const action = nextAction(activities, attempts, today);
  const thisWeek = leaderboard.week || weekStart(today);

  const upcomingEvents = events.filter((e) => e.date >= today);
  const event = upcomingEvents[0];
  const result = results[0];
  const upcomingExams = exams.filter((e) => e.date >= today);

  return (
    <div className="home">
      {/* 1. Companion card: scene (avatar + pet) and greeting / message / one action */}
      <CompanionCard profile={profile} rewards={rewards} action={home} hidePet={!!settings?.hidePet} preparing={preparing} />
      <PendingCelebration profile={profile} />
      <AutoRefresh active={preparing} />
      {preparing && (
        <p className="notice small" role="status" style={{ marginTop: 10 }} data-testid="daily-preparing">
          Today&apos;s Aptitude and Current Affairs sets are being prepared — this updates on its own.
        </p>
      )}

      {/* 2. School banners (scroll down from the companion card to see them) */}
      <BannerCarousel banners={banners} />

      {/* 3. No awards yet: today's quizzes, one per row */}
      {!hasAwards && (
        <section className="section" aria-labelledby="quizzes-title" data-testid="quiz-rows">
          <div className="section-head">
            <h2 id="quizzes-title">Today&apos;s quizzes</h2>
            <span className="small muted">{done} of {available || 3} done</span>
          </div>
          <ul className="quiz-rows">
            {activities.map((a) => (
              <QuizRow key={a.kind} a={a} />
            ))}
          </ul>
        </section>
      )}

      {/* 3. Leaderboard | Analysis */}
      <section className="section card" aria-label="Leaderboard and analysis">
        <div className="seg-tabs" role="tablist" aria-label="Home views">
          <button role="tab" id="tab-leaderboard" aria-selected={tab === "leaderboard"} aria-controls="panel-leaderboard" onClick={() => setTab("leaderboard")} data-testid="tab-leaderboard">
            Leaderboard
          </button>
          <button role="tab" id="tab-analysis" aria-selected={tab === "analysis"} aria-controls="panel-analysis" onClick={() => setTab("analysis")} data-testid="tab-analysis">
            Analysis
          </button>
        </div>
        {tab === "leaderboard" ? (
          <div role="tabpanel" id="panel-leaderboard" aria-labelledby="tab-leaderboard" className="tab-panel">
            <div className="row-between small" style={{ marginBottom: 8 }}>
              <strong>Class {grade} · this week</strong>
              <span className="muted">{formatDay(thisWeek)} – {formatDay(addSix(thisWeek))}</span>
            </div>
            <Leaderboard entries={leaderboard.entries} grade={grade} />
          </div>
        ) : (
          <div role="tabpanel" id="panel-analysis" aria-labelledby="tab-analysis" className="tab-panel" data-testid="analysis">
            {attempts.length === 0 ? (
              <div className="empty empty--art" data-testid="analysis-empty">
                <PetArt id={profile.petId} expr="think" height={70} sizes="80px" />
                <strong>No results yet.</strong>
                <p className="small muted" style={{ margin: "4px 0 10px" }}>Your analysis appears after you submit your first daily quiz.</p>
                <Link href={action.href} className="btn btn-sm btn-primary">{action.cta}: {action.title.replace(/^(Start|Finish) today's /, "")}</Link>
              </div>
            ) : (
              <>
                <div className="grid-3">
                  <div className="stat">
                    <div className="stat-value" data-testid="daily-completion">{done}/{available || 3}</div>
                    <div className="stat-label">Today&apos;s quizzes</div>
                  </div>
                  <div className="stat">
                    <div className="stat-value" data-testid="weekly-accuracy">{week.accuracy === null ? "—" : pct(week.accuracy)}</div>
                    <div className="stat-label">Weekly accuracy</div>
                  </div>
                  <div className="stat">
                    <div className="stat-value" data-testid="stars">{stars(attempts)}</div>
                    <div className="stat-label">Stars · {streak(attempts, today)}-day streak</div>
                  </div>
                </div>
                {insights.state === "insufficient" ? (
                  <p className="small muted" data-testid="topics-insufficient">
                    Topic strengths appear after {insights.needed} submitted answers — you have {insights.answered}.
                  </p>
                ) : (
                  <div className="grid-2" style={{ marginTop: 12 }} data-testid="topics-ready">
                    <div>
                      <h3>Strong topics</h3>
                      {insights.strengths.length ? (
                        <ul className="list small">
                          {insights.strengths.map((s) => (
                            <li key={s.topic.id} className="row-between">
                              <span>{s.topic.label}</span>
                              <span className="chip chip-ok">{s.correct}/{s.total}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="small muted">None at 75%+ yet (needs {MIN_TOPIC_ANSWERS}+ answers).</p>
                      )}
                    </div>
                    <div>
                      <h3>Topics to practise</h3>
                      {insights.practise.length ? (
                        <ul className="list small" data-testid="practise-list">
                          {insights.practise.map((s) => {
                            const ch = chapterForTopic(s.topic.id);
                            return (
                              <li key={s.topic.id} className="row-between">
                                <span>
                                  {s.topic.label} {ch && <Link href={`/subjects/${ch.subjectId}/${ch.id}`} className="xs">Open chapter</Link>}
                                </span>
                                <span className="chip chip-bad">{s.correct}/{s.total}</span>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="small muted">Nothing below 60% in the last 14 days.</p>
                      )}
                    </div>
                  </div>
                )}
                <div className="next-box" data-testid="next-action">
                  <div className="eyebrow">Next action</div>
                  <strong>{action.title}</strong>
                  <p className="small" style={{ margin: "2px 0 8px" }} data-testid="next-reason">{action.reason}</p>
                  <Link href={action.href} className="btn btn-sm btn-primary" data-testid="next-cta">{action.cta}</Link>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* 4. Upcoming school events */}
      <section className="section update-card" aria-labelledby="events-title" data-testid="events-card">
        <h2 id="events-title" className="update-head">Upcoming school events</h2>
        {event ? (
          <div className="update-body">
            {event.banner === "science-fair" && <ScienceFairBanner />}
            <h3 style={{ marginTop: 10 }}>{event.title}</h3>
            <div className="meta-row small">
              <span><MiniIcon d={CAL} /> {formatDay(event.date, { weekday: "short", day: "numeric", month: "short" })}{event.time ? ` · ${event.time}` : ""}</span>
              <span><MiniIcon d={PIN} /> {event.venue}</span>
            </div>
            <div className="row-between" style={{ marginTop: 8 }}>
              <Link href={`/updates/events/${event.id}`} className="small" data-testid="event-details-link">View details</Link>
              {upcomingEvents.length > 1 && <Link href="/updates/events" className="xs">+{upcomingEvents.length - 1} more</Link>}
            </div>
          </div>
        ) : (
          <p className="update-body small muted">No upcoming events for your class.</p>
        )}
      </section>

      {/* 5. Latest results */}
      <section className="section update-card" aria-labelledby="results-title" data-testid="results-card">
        <h2 id="results-title" className="update-head">Latest results</h2>
        {result ? (
          <div className="update-body row">
            <span className="icon-tile" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                <path d="M6 3h9l4 4v14H6zM14 3v5h5M9 16l1.5-5 1.5 5M9.5 14.5h2M15 12v3M13.5 13.5h3" />
              </svg>
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong>{result.title}</strong>
              <div className="xs muted">Published {formatDay(result.publishedOn)} · only you can see your marks</div>
            </div>
            <Link href={`/updates/results/${result.id}`} className="btn btn-sm btn-soft" data-testid="view-results">View results</Link>
          </div>
        ) : (
          <p className="update-body small muted">No results published yet.</p>
        )}
      </section>

      {/* 6. Exam calendar */}
      <section className="section update-card" aria-labelledby="exams-title" data-testid="exams-card">
        <h2 id="exams-title" className="update-head">Exam calendar</h2>
        <div className="update-body">
          {upcomingExams.length ? (
            <ul className="exam-list">
              {upcomingExams.slice(0, 3).map((e) => (
                <li key={e.id} data-testid="exam-row">
                  <span className="exam-date"><MiniIcon d={CAL} /> {formatDay(e.date, { weekday: "short", day: "numeric", month: "short" })}</span>
                  <span className="exam-subject">
                    {e.subject}
                    <span className="xs muted">{e.time ?? "Time to be announced"}{e.note ? ` · ${e.note}` : ""}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted">No upcoming exams.</p>
          )}
          <Link href="/updates/calendar" className="btn btn-sm btn-soft" style={{ marginTop: 10 }} data-testid="view-calendar">View calendar</Link>
        </div>
      </section>
      <p className="demo-note">Sample school events, results and exam dates for the demo.</p>
    </div>
  );
}

const CAL = "M5 6h14v14H5zM5 10h14M9 4v4M15 4v4";
const PIN = "M12 21s-6-5.5-6-10a6 6 0 1 1 12 0c0 4.5-6 10-6 10zM12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z";
function MiniIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: "-3px" }}>
      <path d={d} />
    </svg>
  );
}

function addSix(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return localDate(new Date(y, m - 1, day + 6));
}
