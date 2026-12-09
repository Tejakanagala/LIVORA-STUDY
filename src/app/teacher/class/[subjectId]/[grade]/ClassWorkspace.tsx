"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import type { Option, OptionId } from "@/content/types";
import type { BankDraft } from "@/server/ai/generate";
import { BANK_LIMIT } from "@/lib/bank";
import { aiDraftQuestions, deleteQuestion, deleteQuiz, publishQuiz, saveQuestions } from "../../../actions";

export interface BankRow {
  id: string;
  topic: string;
  prompt: string;
  options: Option[];
  correctOptionId: OptionId;
  explanation: string;
  tags: string[];
  source: "ai" | "manual";
  usedCount: number;
}
export interface QuizRow {
  id: string;
  date: string;
  title: string;
  topics: string[];
  count: number;
}
type Msg = { ok: boolean; message: string } | null;
const LETTERS: OptionId[] = ["a", "b", "c", "d"];

function Notice({ msg, testId }: { msg: Msg; testId?: string }) {
  if (!msg) return null;
  return (
    <div className={`notice small ${msg.ok ? "notice-ok" : "notice-bad"}`} role={msg.ok ? "status" : "alert"} style={{ marginTop: 10 }} data-testid={testId}>
      {msg.message}
    </div>
  );
}

function QuestionView({ q, children, selectable, selected, onToggle, testId }: { q: Pick<BankRow, "prompt" | "options" | "correctOptionId" | "explanation" | "tags">; children?: React.ReactNode; selectable?: boolean; selected?: boolean; onToggle?: () => void; testId?: string }) {
  const body = (
    <>
      <strong>{q.prompt}</strong>
      <ol type="A">
        {q.options.map((o) => (
          <li key={o.id} className={o.id === q.correctOptionId ? "correct" : ""}>
            {o.text}
            {o.id === q.correctOptionId ? " ✓" : ""}
          </li>
        ))}
      </ol>
      <div className="xs muted" style={{ marginTop: 4 }}>
        {q.explanation} {q.tags.length > 0 && <>· tags: {q.tags.join(", ")}</>}
      </div>
    </>
  );
  if (selectable)
    return (
      <label className={`bank-q selectable ${selected ? "selected" : ""}`} data-testid={testId} style={{ display: "block" }}>
        <input type="checkbox" checked={!!selected} onChange={onToggle} style={{ marginRight: 8 }} aria-label={`Select: ${q.prompt}`} />
        {body}
        {children}
      </label>
    );
  return (
    <div className="bank-q" data-testid={testId}>
      {body}
      {children}
    </div>
  );
}

export function ClassWorkspace({
  subjectId,
  subjectName,
  grade,
  today,
  aiReady,
  topicSuggestions,
  bank,
  quizzes,
}: {
  subjectId: string;
  subjectName: string;
  grade: number;
  today: string;
  aiReady: boolean;
  topicSuggestions: string[];
  bank: BankRow[];
  quizzes: QuizRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"bank" | "quiz" | "published">("bank");
  const [pending, start] = useTransition();
  const remaining = BANK_LIMIT - bank.length;
  const topics = useMemo(() => [...new Set(bank.map((b) => b.topic))].sort((a, b) => a.localeCompare(b)), [bank]);
  const allTopics = [...new Set([...topics, ...topicSuggestions])].sort((a, b) => a.localeCompare(b));

  // ---- AI drafts
  const [aiTopic, setAiTopic] = useState("");
  const [aiCount, setAiCount] = useState(5);
  const [aiLevel, setAiLevel] = useState("mixed");
  const [drafts, setDrafts] = useState<BankDraft[]>([]);
  const [keep, setKeep] = useState<boolean[]>([]);
  const [aiMsg, setAiMsg] = useState<Msg>(null);

  // ---- manual question
  const blank = { topic: "", prompt: "", options: ["", "", "", ""], correct: "a" as OptionId, explanation: "", tags: "" };
  const [m, setM] = useState(blank);
  const [manualMsg, setManualMsg] = useState<Msg>(null);

  // ---- bank delete / quiz builder
  const [bankMsg, setBankMsg] = useState<Msg>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  const [picked, setPicked] = useState<string[]>([]);
  const [qDate, setQDate] = useState(today);
  const [qTitle, setQTitle] = useState("");
  const [qNote, setQNote] = useState("");
  const [quizMsg, setQuizMsg] = useState<Msg>(null);
  const [confirmQuiz, setConfirmQuiz] = useState<string | null>(null);

  const run = <T extends { ok: boolean; message: string }>(fn: () => Promise<T>, set: (m: Msg) => void, then?: (r: T) => void) =>
    start(async () => {
      try {
        const r = await fn();
        set({ ok: r.ok, message: r.message });
        if (r.ok) {
          then?.(r);
          router.refresh();
        }
      } catch (e) {
        set({ ok: false, message: e instanceof Error ? e.message : "Something went wrong." });
      }
    });

  const grouped = topics.map((t) => ({ topic: t, items: bank.filter((b) => b.topic === t) }));
  const pool = filter === "all" ? bank : bank.filter((b) => b.topic === filter);

  return (
    <div>
      <div className="tabs-row" role="tablist" aria-label="Class workspace">
        {(
          [
            ["bank", `Question bank (${bank.length}/${BANK_LIMIT})`],
            ["quiz", "Create a quiz"],
            ["published", `Published quizzes (${quizzes.length})`],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} data-testid={`ws-tab-${id}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === "bank" && (
        <div>
          <div className="meter small" style={{ marginBottom: 12 }} data-testid="bank-meter">
            <span className="bar"><span style={{ width: `${(bank.length / BANK_LIMIT) * 100}%` }} /></span>
            {bank.length} of {BANK_LIMIT} questions · {remaining} free
          </div>
          <div className="split">
            {/* AI generation */}
            <section className="card" aria-labelledby="ai-title">
              <h2 id="ai-title">Generate with AI</h2>
              {!aiReady ? (
                <p className="small muted" data-testid="ai-not-ready">AI isn&apos;t set up yet (the school&apos;s AI key hasn&apos;t been added). Write questions by hand for now.</p>
              ) : (
                <div className="stack-form">
                  <label>
                    Topic
                    <input list="topic-list" value={aiTopic} onChange={(e) => setAiTopic(e.target.value)} placeholder="e.g. Linear equations" data-testid="ai-topic" />
                  </label>
                  <datalist id="topic-list">{allTopics.map((t) => <option key={t} value={t} />)}</datalist>
                  <div className="form-grid">
                    <label>
                      How many
                      <select value={aiCount} onChange={(e) => setAiCount(Number(e.target.value))}>
                        {[1, 2, 3, 4, 5, 6, 8, 10].filter((n) => n <= Math.max(1, remaining)).map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </label>
                    <label>
                      Difficulty
                      <select value={aiLevel} onChange={(e) => setAiLevel(e.target.value)}>
                        <option value="mixed">Mixed</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
                      </select>
                    </label>
                  </div>
                  <button
                    className="btn btn-primary"
                    disabled={pending || remaining <= 0 || aiTopic.trim().length < 2}
                    data-testid="ai-generate"
                    onClick={() =>
                      run(() => aiDraftQuestions({ subjectId, grade, topic: aiTopic, count: aiCount, difficulty: aiLevel }), setAiMsg, (r) => {
                        if ("drafts" in r) {
                          setDrafts(r.drafts);
                          setKeep(r.drafts.map(() => true));
                        }
                      })
                    }
                  >
                    {pending ? "Working…" : "Generate drafts"}
                  </button>
                </div>
              )}
              <Notice msg={aiMsg} testId="ai-msg" />
              {drafts.length > 0 && (
                <div style={{ marginTop: 12 }} data-testid="ai-drafts">
                  <p className="small"><strong>Review before saving.</strong> Untick anything you don&apos;t want.</p>
                  {drafts.map((d, i) => (
                    <QuestionView key={i} q={d} selectable selected={keep[i]} onToggle={() => setKeep((k) => k.map((v, j) => (j === i ? !v : v)))} testId={`draft-${i}`} />
                  ))}
                  <div className="row" style={{ marginTop: 10 }}>
                    <button
                      className="btn btn-primary"
                      disabled={pending || !keep.some(Boolean)}
                      data-testid="save-drafts"
                      onClick={() =>
                        run(() => saveQuestions({ subjectId, grade, source: "ai", questions: drafts.filter((_, i) => keep[i]) }), setAiMsg, () => {
                          setDrafts([]);
                          setKeep([]);
                        })
                      }
                    >
                      Add {keep.filter(Boolean).length} to bank
                    </button>
                    <button className="btn" onClick={() => setDrafts([])}>Discard</button>
                  </div>
                </div>
              )}
            </section>

            {/* Manual question */}
            <section className="card" aria-labelledby="manual-title">
              <h2 id="manual-title">Write a question</h2>
              <form
                className="stack-form"
                data-testid="manual-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const q: BankDraft = {
                    topic: m.topic,
                    prompt: m.prompt,
                    options: m.options.map((text, i) => ({ id: LETTERS[i], text })),
                    correctOptionId: m.correct,
                    explanation: m.explanation,
                    tags: m.tags.split(",").map((x) => x.trim()).filter(Boolean),
                  };
                  run(() => saveQuestions({ subjectId, grade, source: "manual", questions: [q] }), setManualMsg, () => setM({ ...blank, topic: m.topic }));
                }}
              >
                <label>Topic<input list="topic-list" required value={m.topic} onChange={(e) => setM({ ...m, topic: e.target.value })} name="topic" /></label>
                <label>Question<textarea required value={m.prompt} onChange={(e) => setM({ ...m, prompt: e.target.value })} name="prompt" /></label>
                <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 6 }}>
                  <legend className="small" style={{ fontWeight: 600, marginBottom: 4 }}>Options — choose the correct one</legend>
                  {m.options.map((o, i) => (
                    <div key={i} className="row" style={{ gap: 8 }}>
                      <input type="radio" name="correct" checked={m.correct === LETTERS[i]} onChange={() => setM({ ...m, correct: LETTERS[i] })} aria-label={`Option ${LETTERS[i].toUpperCase()} is correct`} />
                      <input className="input" required value={o} placeholder={`Option ${LETTERS[i].toUpperCase()}`} onChange={(e) => setM({ ...m, options: m.options.map((x, j) => (j === i ? e.target.value : x)) })} name={`option-${LETTERS[i]}`} />
                    </div>
                  ))}
                </fieldset>
                <label>Short explanation<input required value={m.explanation} onChange={(e) => setM({ ...m, explanation: e.target.value })} name="explanation" maxLength={320} /></label>
                <label>Tags (comma separated)<input required value={m.tags} onChange={(e) => setM({ ...m, tags: e.target.value })} name="tags" placeholder="e.g. equations, word problems" /></label>
                <button className="btn btn-primary" disabled={pending || remaining <= 0} data-testid="manual-save">Add to bank</button>
              </form>
              <Notice msg={manualMsg} testId="manual-msg" />
            </section>
          </div>

          <section className="section" aria-labelledby="bank-title">
            <h2 id="bank-title">Bank by topic</h2>
            <Notice msg={bankMsg} />
            {grouped.length === 0 && <p className="card small muted">The bank is empty. Generate or write questions above.</p>}
            {grouped.map((g) => (
              <div key={g.topic} className="topic-group" data-testid={`topic-${g.topic}`}>
                <h3>{g.topic} <span className="chip">{g.items.length}</span></h3>
                {g.items.map((q) => (
                  <QuestionView key={q.id} q={q} testId={`bank-${q.id}`}>
                    <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                      <span className="chip">{q.source === "ai" ? "AI" : "Manual"}</span>
                      {q.usedCount > 0 ? <span className="chip chip-accent">Used in {q.usedCount} quiz{q.usedCount > 1 ? "zes" : ""}</span> : <span className="chip">Not used yet</span>}
                      {confirmDel === q.id ? (
                        <>
                          <button className="btn btn-sm btn-danger" disabled={pending} onClick={() => run(() => deleteQuestion({ id: q.id }), setBankMsg, () => setConfirmDel(null))} data-testid="confirm-delete-question">Confirm delete</button>
                          <button className="btn btn-sm" onClick={() => setConfirmDel(null)}>Cancel</button>
                        </>
                      ) : (
                        <button className="btn btn-sm" onClick={() => setConfirmDel(q.id)} data-testid="delete-question">Delete</button>
                      )}
                    </div>
                  </QuestionView>
                ))}
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === "quiz" && (
        <section aria-labelledby="quiz-title">
          <h2 id="quiz-title">Create a daily 5-question quiz</h2>
          <div className="card stack-form">
            <div className="form-grid">
              <label>Date<input type="date" value={qDate} min={today} onChange={(e) => setQDate(e.target.value)} data-testid="quiz-date" /></label>
              <label>Pick from topic
                <select value={filter} onChange={(e) => setFilter(e.target.value)} data-testid="quiz-topic-filter">
                  <option value="all">All topics</option>
                  {topics.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
            </div>
            <label>Title (optional)<input value={qTitle} onChange={(e) => setQTitle(e.target.value)} placeholder={`${subjectName}: …`} /></label>
            <label>Note for students (optional)<input value={qNote} onChange={(e) => setQNote(e.target.value)} maxLength={200} /></label>
            <div className="row-between wrap">
              <strong data-testid="picked-count">{picked.length} of 5 selected</strong>
              <div className="row" style={{ gap: 6 }}>
                {picked.length > 0 && <button className="btn btn-sm" onClick={() => setPicked([])}>Clear</button>}
                <button
                  className="btn btn-primary"
                  disabled={pending || picked.length !== 5}
                  data-testid="publish-quiz"
                  onClick={() =>
                    run(() => publishQuiz({ subjectId, grade, date: qDate, title: qTitle, note: qNote, questionIds: picked }), setQuizMsg, () => {
                      setPicked([]);
                      setQTitle("");
                      setQNote("");
                    })
                  }
                >
                  Publish quiz
                </button>
              </div>
            </div>
            <Notice msg={quizMsg} testId="quiz-msg" />
          </div>
          <div className="section" data-testid="quiz-pool">
            {bank.length < 5 && <p className="card small muted">Add at least 5 questions to the bank first.</p>}
            {pool.map((q) => {
              const on = picked.includes(q.id);
              return (
                <QuestionView
                  key={q.id}
                  q={q}
                  selectable
                  selected={on}
                  testId={`pick-${q.id}`}
                  onToggle={() => setPicked((p) => (on ? p.filter((x) => x !== q.id) : p.length >= 5 ? p : [...p, q.id]))}
                >
                  <div className="xs muted" style={{ marginTop: 4 }}>{q.topic}{q.usedCount ? ` · used ${q.usedCount}×` : ""}</div>
                </QuestionView>
              );
            })}
          </div>
        </section>
      )}

      {tab === "published" && (
        <section>
          <Notice msg={quizMsg} />
          {quizzes.length === 0 ? (
            <p className="card small muted">No quizzes yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="table" data-testid="quiz-list">
                <thead><tr><th scope="col">Date</th><th scope="col">Quiz</th><th scope="col">Topics</th><th scope="col"></th></tr></thead>
                <tbody>
                  {quizzes.map((q) => (
                    <tr key={q.id} data-testid={`quiz-${q.date}`}>
                      <td className="small">{q.date}</td>
                      <td><strong>{q.title}</strong><div className="xs muted">{q.count} questions</div></td>
                      <td className="small">{q.topics.join(", ")}</td>
                      <td>
                        {confirmQuiz === q.id ? (
                          <div className="row" style={{ gap: 6 }}>
                            <button className="btn btn-sm btn-danger" disabled={pending} onClick={() => run(() => deleteQuiz({ id: q.id }), setQuizMsg, () => setConfirmQuiz(null))}>Confirm</button>
                            <button className="btn btn-sm" onClick={() => setConfirmQuiz(null)}>Cancel</button>
                          </div>
                        ) : (
                          <button className="btn btn-sm" onClick={() => setConfirmQuiz(q.id)}>Delete</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
