"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ACTIVITY_LABELS, APTITUDE_SLOTS, type OptionId, type PublicQuestion, type PublicQuizSet } from "@/content/types";
import { getChapter } from "@/content/grade8/curriculum";
import { formatDay } from "@/lib/dates";
import { petReact } from "@/lib/pet";
import type { SubmittedAttempt } from "@/lib/records";
import {
  SubmitError,
  getDraft,
  grantRewardsFor,
  markReviewed,
  saveDraft,
  submitAttempt,
  useAttempts,
  useProfile,
  useSettings,
  attemptKey,
} from "@/lib/storage/repos";
import { QuizIntroContent } from "./QuizIntro";
import { PetCompanion } from "./PetCompanion";
import { AvatarArt, PetArt } from "./Characters";
import { TIER_EXPRESSION, resultTier, tierMessage, type Expression } from "@/lib/characters";
import type { ActivityKind } from "@/content/types";

/** How the pet waits while the student works: puzzle for aptitude, reading for news, thinking otherwise. */
const restingFor = (kind: ActivityKind): Expression => (kind === "aptitude" ? "puzzle" : kind === "current-affairs" ? "read" : "think");

/** Progress strip with the gecko's own small spot beside the bar. */
function QuizStrip({ label, value, testId, resting }: { label: string; value: number; testId?: string; resting?: Expression }) {
  return (
    <div className="quiz-strip">
      <strong className="small quiz-strip-label" data-testid={testId} aria-live="polite">
        {label}
      </strong>
      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} aria-label="Progress">
        <span style={{ width: `${value * 100}%` }} />
      </div>
      <PetCompanion resting={resting} />
    </div>
  );
}

type Phase = "intro" | "answering" | "review";

function slotLabel(q: PublicQuestion, index: number) {
  if (!q.slot) return null;
  const s = APTITUDE_SLOTS.find((x) => x.slot === q.slot);
  const extra = q.sourceClass ? ` · from Class ${q.sourceClass}: ${q.curriculumTopic}` : "";
  return `Q${index + 1} ${s?.label ?? q.slot}${extra}`;
}

export function QuizRunner({ set }: { set: PublicQuizSet }) {
  const profile = useProfile();
  const attempts = useAttempts();
  if (!profile || attempts === undefined) return <p className="muted">Loading…</p>;
  const studentId = profile.studentId;
  const attempt = attempts[attemptKey(studentId, set.id, set.version)];
  if (attempt) return <ResultView set={set} attempt={attempt} />;
  return <Answering set={set} studentId={studentId} />;
}

// ------------------------------------------------------------------ answering
function Answering({ set, studentId }: { set: PublicQuizSet; studentId: string }) {
  const [loaded, setLoaded] = useState(false);
  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, OptionId>>({});
  const [restoredAt, setRestoredAt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Restore a saved draft for this exact quiz version.
  useEffect(() => {
    const d = getDraft(set.id);
    if (d && d.version === set.version) {
      setAnswers(d.answers);
      setIndex(Math.min(d.index, set.questions.length - 1));
      setPhase(d.phase);
      if (Object.keys(d.answers).length || d.phase !== "intro") setRestoredAt(d.updatedAt);
    }
    setLoaded(true);
  }, [set.id, set.version, set.questions.length]);

  // Autosave the draft on every change.
  useEffect(() => {
    if (!loaded) return;
    saveDraft({ quizId: set.id, version: set.version, answers, index, phase });
  }, [loaded, answers, index, phase, set.id, set.version]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [index, phase]);

  if (!loaded) return <p className="muted">Loading…</p>;

  const total = set.questions.length;
  const q = set.questions[index];
  const answeredCount = Object.keys(answers).length;
  const unanswered = set.questions.filter((x) => !answers[x.id]).length;

  const choose = (optionId: OptionId) => {
    const count = Object.keys(answers).length + (answers[q.id] ? 0 : 1);
    setAnswers((a) => ({ ...a, [q.id]: optionId }));
    // Scored quiz: neutral progress cue only — no right/wrong signal before submission.
    petReact("neutral", `Saved · ${count}/${total}`);
  };

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await submitAttempt(studentId, { id: set.id, version: set.version }, answers);
      // The result screen plays the gecko's reaction once it mounts.
    } catch (e) {
      setError(e instanceof SubmitError ? e.message : "Something went wrong.");
      setSubmitting(false);
    }
  };

  const header = (
    <div className="row-between wrap" style={{ marginBottom: 12 }}>
      <div>
        <div className="xs muted">
          {ACTIVITY_LABELS[set.kind]} · {formatDay(set.date, { weekday: "short", day: "numeric", month: "short" })}
        </div>
        <h1 style={{ marginBottom: 0 }}>{set.title}</h1>
      </div>
      <Link href="/learn" className="btn btn-ghost btn-sm">
        Save and exit
      </Link>
    </div>
  );

  return (
    <div data-testid="quiz" data-phase={phase}>
      {header}
      {restoredAt && (
        <div className="notice" role="status" style={{ marginBottom: 12 }} data-testid="draft-restored">
          Draft restored — {answeredCount} of {total} answered. Last saved {new Date(restoredAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}.
        </div>
      )}

      {/* One strip instance across phases so the gecko keeps its place. */}
      <QuizStrip
        label={phase === "intro" ? "Read first" : phase === "answering" ? `Q${index + 1} of ${total}` : `${answeredCount} of ${total} answered`}
        value={phase === "intro" ? 0 : phase === "answering" ? (index + 1) / total : answeredCount / total}
        testId={phase === "answering" ? "q-progress" : undefined}
        resting={restingFor(set.kind)}
      />

      {phase === "intro" && (
        <div className="card">
          <QuizIntroContent intro={set.intro} />
          <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => setPhase("answering")} data-testid="start-questions">
            {answeredCount ? "Continue questions" : `Start ${total} questions`}
          </button>
        </div>
      )}

      {phase === "answering" && (
        <div className="card">
          <details style={{ marginBottom: 12 }}>
            <summary className="small" style={{ cursor: "pointer", color: "var(--accent)" }}>
              {set.kind === "current-affairs" ? "Show passage" : set.kind === "aptitude" ? "Show concept and example" : "Show chapter recap"}
            </summary>
            <div style={{ marginTop: 8 }}>
              <QuizIntroContent intro={set.intro} />
            </div>
          </details>
          {slotLabel(q, index) && <div className="q-meta">{slotLabel(q, index)}</div>}
          <h2 className="q-prompt" tabIndex={-1} ref={headingRef} id={`q-${q.id}`} style={{ fontFamily: "var(--sans)" }}>
            {q.prompt}
          </h2>
          <div className="options" role="radiogroup" aria-labelledby={`q-${q.id}`}>
            {q.options.map((o) => (
              <button key={o.id} role="radio" aria-checked={answers[q.id] === o.id} className="option" onClick={() => choose(o.id)}>
                <span className="letter">{o.id.toUpperCase()}</span>
                <span>{o.text}</span>
              </button>
            ))}
          </div>
          <div className="quiz-nav">
            <button className="btn" onClick={() => (index === 0 ? setPhase("intro") : setIndex(index - 1))}>
              Previous
            </button>
            {index < total - 1 ? (
              <button className="btn btn-primary" onClick={() => setIndex(index + 1)} data-testid="next-question">
                Next
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => setPhase("review")} data-testid="review-answers">
                Review answers
              </button>
            )}
          </div>
          <div className="dots" style={{ marginTop: 14 }} aria-label="Jump to question">
            {set.questions.map((x, i) => (
              <button
                key={x.id}
                className={`dot ${answers[x.id] ? "answered" : ""} ${i === index ? "current" : ""}`}
                onClick={() => setIndex(i)}
                aria-label={`Question ${i + 1}${answers[x.id] ? ", answered" : ""}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === "review" && (
        <div className="card" data-testid="review">
          <h2 tabIndex={-1} ref={headingRef}>
            Review your answers
          </h2>
          <p className="small muted">Check your selections. You can change any answer before you submit. Scores and explanations appear after submission.</p>
          <ol className="list" style={{ paddingLeft: 0 }}>
            {set.questions.map((x, i) => {
              const sel = x.options.find((o) => o.id === answers[x.id]);
              return (
                <li key={x.id} className="row-between">
                  <div style={{ minWidth: 0 }}>
                    <div className="small">
                      <strong>Q{i + 1}.</strong> {x.prompt}
                    </div>
                    <div className="small" style={{ marginTop: 2 }}>
                      {sel ? (
                        <span>
                          Your answer: <strong>{sel.id.toUpperCase()}. {sel.text}</strong>
                        </span>
                      ) : (
                        <span className="chip chip-warn">Not answered</span>
                      )}
                    </div>
                  </div>
                  <button
                    className="btn btn-sm"
                    onClick={() => {
                      setIndex(i);
                      setPhase("answering");
                    }}
                  >
                    Change
                  </button>
                </li>
              );
            })}
          </ol>
          {unanswered > 0 && (
            <div className="notice notice-warn" style={{ marginTop: 12 }}>
              {unanswered} question{unanswered > 1 ? "s are" : " is"} unanswered and will be marked incorrect.
            </div>
          )}
          {error && (
            <div className="notice notice-bad" role="alert" style={{ marginTop: 12 }} data-testid="submit-error">
              {error} Your answers are saved as a draft — try again.
            </div>
          )}
          <div className="quiz-nav">
            <button className="btn" onClick={() => setPhase("answering")} disabled={submitting}>
              Back to questions
            </button>
            <button className="btn btn-primary" onClick={submit} disabled={submitting} aria-busy={submitting} data-testid="submit">
              {submitting ? "Submitting…" : error ? "Try again" : "Submit answers"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ results
function ResultView({ set, attempt }: { set: PublicQuizSet; attempt: SubmittedAttempt }) {
  const router = useRouter();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const missed = attempt.items.filter((i) => !i.correct).length;
  const profile = useProfile();
  const settings = useSettings();
  const tier = resultTier(attempt.score, attempt.total);
  const pctScore = attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0;
  const chapterId = set.intro.kind === "ncert" ? set.intro.chapterId : undefined;
  const chapter = chapterId ? getChapter(chapterId) : undefined;

  // A fresh submission gets a neutral cue only; the pet reacts as each answer is reviewed.
  useEffect(() => {
    if (Date.now() - Date.parse(attempt.submittedAt) < 10_000) petReact("neutral", "Results are in");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Reviewing one answer: one happy hop if correct, one gentle tilt if missed. */
  const review = (questionId: string, correct: boolean) => {
    const opening = !open[questionId];
    setOpen((o) => ({ ...o, [questionId]: opening }));
    if (opening) petReact(correct ? "hop" : "tilt", correct ? "Nice one!" : "Let's see why");
  };

  const finish = () => {
    const reviewed = markReviewed(attempt.studentId, attempt.quizId, attempt.version) ?? attempt;
    const granted = grantRewardsFor(reviewed);
    router.push(granted.length ? "/rewards" : "/home");
  };

  return (
    <div data-testid="result">
      <div className="xs muted">
        {ACTIVITY_LABELS[set.kind]} · {formatDay(set.date, { weekday: "short", day: "numeric", month: "short" })} · submitted{" "}
        {new Date(attempt.submittedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
      </div>
      <h1>{set.title}</h1>
      <QuizStrip label={`Score ${attempt.score} of ${attempt.total}`} value={attempt.score / attempt.total} resting={TIER_EXPRESSION[tier].pet} />
      <div className={`card result-hero tier-${tier}`} data-testid="result-hero" data-tier={tier}>
        <div className="result-hero-art" aria-hidden="true">
          {profile && <AvatarArt id={profile.avatarId} expr={TIER_EXPRESSION[tier].avatar} height={130} enter sizes="120px" />}
          {profile && !settings?.hidePet && <PetArt id={profile.petId} expr={TIER_EXPRESSION[tier].pet} height={72} hop sizes="80px" />}
        </div>
        <div className="result-hero-text">
          <div className="stat-value">
            <span data-testid="score">{attempt.score} / {attempt.total}</span> <span className="result-pct" data-testid="score-pct">{pctScore}%</span>
          </div>
          <div className="stat-label">
            {attempt.score === attempt.total ? "All correct" : `${attempt.score} correct · ${missed} to review`}
          </div>
          <p className="result-msg" data-testid="result-message">{tierMessage(tier, attempt.quizId)}</p>
          <span className="chip chip-accent">Scored · version {attempt.version}</span>
        </div>
      </div>

      <div className="section">
        {attempt.items.map((item, i) => {
          const q = set.questions.find((x) => x.id === item.questionId);
          if (!q) return null;
          const sel = q.options.find((o) => o.id === item.selectedOptionId);
          const right = q.options.find((o) => o.id === item.correctOptionId);
          const isOpen = !!open[item.questionId];
          return (
            <div key={item.questionId} className={`result-item ${item.correct ? "ok" : "miss"}`} data-testid={`result-${i + 1}`} data-correct={item.correct}>
              <div className="row-between" style={{ alignItems: "flex-start" }}>
                <div className="small">
                  <strong>Q{i + 1}.</strong> {q.prompt}
                </div>
                {item.correct ? <span className="chip chip-ok">✓ Correct</span> : <span className="chip chip-bad">✗ {sel ? "Incorrect" : "Not answered"}</span>}
              </div>
              <div className="small" style={{ marginTop: 6 }}>
                Your answer: <strong>{sel ? `${sel.id.toUpperCase()}. ${sel.text}` : "—"}</strong>
              </div>
              <button
                type="button"
                className="btn btn-sm review-btn"
                aria-expanded={isOpen}
                aria-controls={`review-${item.questionId}`}
                onClick={() => review(item.questionId, item.correct)}
                data-testid={`review-answer-${i + 1}`}
              >
                {isOpen ? "Hide review" : "Review answer"}
              </button>
              {isOpen && (
                <div id={`review-${item.questionId}`} data-testid={`review-${i + 1}`}>
                  <p className={`feedback ${item.correct ? "ok" : "miss"}`} data-testid={`feedback-${i + 1}`}>
                    {item.correct
                      ? `Correct! ${right ? `${right.id.toUpperCase()}. ${right.text} is the right answer.` : ""}`
                      : `${sel ? "Not quite." : "Not answered."} The correct answer is ${right ? `${right.id.toUpperCase()}. ${right.text}` : "shown above"}.`}
                  </p>
                  <div className="explain" data-testid={`explanation-${i + 1}`}>
                    {item.explanation}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {chapter && (
        <div className="notice" style={{ marginTop: 14 }}>
          Revise <Link href={`/subjects/${chapter.subjectId}/${chapter.id}`}>{chapter.title}</Link> in Subjects — notes and practice for this chapter.
        </div>
      )}

      <div className="quiz-nav">
        <Link href="/home" className="btn">
          Back to Home
        </Link>
        <button className="btn btn-primary" onClick={finish} data-testid="finish-review">
          {attempt.reviewedAt ? "Done" : "Finish review"}
        </button>
      </div>
    </div>
  );
}
