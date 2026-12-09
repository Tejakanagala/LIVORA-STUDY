import "server-only";
import { APTITUDE_SLOTS, type AptitudeSlot, type CurrentAffairsIntro, type Option, type OptionId, type Question, type QuizSet, type Topic } from "@/content/types";
import { subtopicFor } from "@/lib/aptitude-templates";
import { questionProblems, validateAptitude, validateQuestions } from "@/lib/validation";
import { ai, parseJson, AiError } from "./provider";
import { gradeLevelProblems, gradeLimits, isPibSource, isPibUrl } from "@/lib/grade-level";

// Everything the AI writes is validated against the same rules as reviewed
// content before it is saved or shown. Anything that fails is rejected.

const LETTERS: OptionId[] = ["a", "b", "c", "d"];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "general";

const AI_QUESTION = {
  type: "OBJECT",
  properties: {
    prompt: { type: "STRING" },
    options: { type: "ARRAY", items: { type: "STRING" } },
    correctIndex: { type: "INTEGER", description: "0-3, index of the single correct option" },
    explanation: { type: "STRING", description: "One or two short sentences, under 300 characters" },
    tags: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["prompt", "options", "correctIndex", "explanation", "tags"],
};

interface AiQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  tags: string[];
  topic?: string;
  subtopic?: string;
  curriculumTopic?: string;
}

/** Shuffle options (models tend to put the key first) and map to our shape. */
function toQuestion(q: AiQuestion, id: string, topic: Topic, extra: Partial<Question> = {}): Question {
  const opts = (q.options ?? []).map((t) => String(t).trim());
  const correctText = opts[q.correctIndex];
  const order = [...opts].sort(() => Math.random() - 0.5);
  const options: Option[] = order.slice(0, 4).map((text, i) => ({ id: LETTERS[i], text }));
  const correct = options.find((o) => o.text === correctText)?.id ?? ("z" as OptionId);
  return {
    id,
    prompt: String(q.prompt ?? "").trim(),
    options,
    correctOptionId: correct,
    explanation: String(q.explanation ?? "").trim(),
    tags: (q.tags ?? []).map((t) => String(t).toLowerCase().trim()).filter(Boolean).slice(0, 6),
    topic,
    ...extra,
  };
}

// ------------------------------------------------------------------ question bank (teachers)

export interface BankDraft {
  topic: string;
  prompt: string;
  options: Option[];
  correctOptionId: OptionId;
  explanation: string;
  tags: string[];
}

export async function generateBankQuestions(opts: { grade: number; subject: string; topic: string; count: number; difficulty: string; avoid: string[] }): Promise<{ drafts: BankDraft[]; rejected: number; model: string }> {
  const { grade, subject, topic, count, difficulty, avoid } = opts;
  const r = await ai({
    system:
      "You write multiple-choice questions for Indian school students following the NCERT/CBSE curriculum. Every question has exactly four distinct options and exactly one correct answer, a short explanation and 2–4 lowercase topic tags. Use age-appropriate, unambiguous language. Never include the answer in the question.",
    prompt: `Write ${count} ${difficulty} questions for Class ${grade} ${subject} on the topic "${topic}".
Vary the question types (concept, application, reasoning). Keep each explanation under 300 characters.
${avoid.length ? `Do not repeat these existing questions:\n${avoid.slice(0, 30).map((p) => `- ${p}`).join("\n")}` : ""}`,
    schema: { type: "ARRAY", items: AI_QUESTION },
    temperature: 0.8,
  });
  const raw = parseJson<AiQuestion[]>(r.text);
  if (!Array.isArray(raw)) throw new AiError("The AI answer was not a list of questions.");
  const seen = new Set(avoid.map((p) => p.trim().toLowerCase()));
  const drafts: BankDraft[] = [];
  let rejected = 0;
  for (const [i, q] of raw.entries()) {
    const shaped = toQuestion(q, `draft-${i}`, { id: slug(topic), label: topic });
    const key = shaped.prompt.toLowerCase();
    if (questionProblems(shaped).length || seen.has(key)) {
      rejected++;
      continue;
    }
    seen.add(key);
    drafts.push({ topic, prompt: shaped.prompt, options: shaped.options, correctOptionId: shaped.correctOptionId, explanation: shaped.explanation, tags: shaped.tags });
    if (drafts.length >= count) break;
  }
  return { drafts, rejected, model: r.model };
}

// ------------------------------------------------------------------ daily Aptitude (Q1–Q5 rules)

const APT_RULES = `Daily question structure (exactly 5 questions, in this order):
Q1 Foundation — previous-class mathematics fundamentals
Q2 Logical reasoning — patterns, sequences and relationships
Q3 Analytical reasoning — deduction and problem-solving
Q4 Quantitative aptitude — competitive numerical ability
Q5 Applied aptitude — real-life problems and data interpretation
Rules:
- Q1 must test previous-class concepts (Class {PREV}), not the current class's full syllabus.
- Q2 and Q3 assess reasoning and must not depend heavily on memorised formulas.
- Q4 and Q5 gradually introduce competitive-exam question styles while staying appropriate for a Class {GRADE} student.
- Use exactly the subtopic given for each slot today (subtopics rotate daily to prevent repetition).
- Each question has four distinct options, one correct answer, a short explanation (under 300 characters) and 2–4 lowercase topic tags.
- Use Indian contexts (₹, Indian names) where natural.`;

export async function generateAptitudeAi(grade: number, date: string, previous?: QuizSet): Promise<{ set: QuizSet; model: string }> {
  const id = `g${grade}-${date}-aptitude`;
  const subs = Object.fromEntries(APTITUDE_SLOTS.map((s) => [s.slot, subtopicFor(s.slot, grade, date)])) as Record<AptitudeSlot, string>;
  const yesterday = previous ? previous.questions.map((q, i) => `Q${i + 1}: ${q.subtopic}`).join(", ") : "none";
  const schema = {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" },
      concept: { type: "STRING", description: "Name of today's concept (from Q4)" },
      lesson: { type: "STRING", description: "A short lesson paragraph of 60–100 words teaching the concept" },
      example: {
        type: "OBJECT",
        properties: { problem: { type: "STRING" }, steps: { type: "ARRAY", items: { type: "STRING" } }, answer: { type: "STRING" } },
        required: ["problem", "steps", "answer"],
      },
      foundationTopic: { type: "STRING", description: `The Class ${grade - 1} curriculum topic Q1 tests` },
      questions: { type: "ARRAY", items: AI_QUESTION },
    },
    required: ["title", "concept", "lesson", "example", "foundationTopic", "questions"],
  };
  let feedback = "";
  let lastIssues: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await ai({
      system: "You write daily aptitude practice for Indian school students. You follow the given structure and rules exactly.",
      prompt: `${APT_RULES.replace("{PREV}", String(grade - 1)).replace("{GRADE}", String(grade))}

Class: ${grade}. Date: ${date}.
Today's subtopics: Q1 ${subs.foundation}, Q2 ${subs.logical}, Q3 ${subs.analytical}, Q4 ${subs.quantitative}, Q5 ${subs.applied}.
Yesterday's subtopics (do not repeat): ${yesterday}.
Also write a short lesson paragraph and one worked example that teach the Q4 concept, so students learn before they answer.${feedback}`,
      schema,
      temperature: 0.7,
    });
    const out = parseJson<{ title: string; concept: string; lesson: string; example: { problem: string; steps: string[]; answer: string }; foundationTopic: string; questions: AiQuestion[] }>(r.text);
    const topics: Record<AptitudeSlot, Topic> = {
      foundation: { id: "apt-foundation", label: "Foundation maths" },
      logical: { id: "apt-logical", label: "Logical reasoning" },
      analytical: { id: "apt-analytical", label: "Analytical reasoning" },
      quantitative: { id: "apt-quantitative", label: "Quantitative aptitude" },
      applied: { id: "apt-applied", label: "Applied aptitude" },
    };
    const questions = (out.questions ?? []).slice(0, 5).map((q, i) => {
      const slot = APTITUDE_SLOTS[i]?.slot ?? "applied";
      return toQuestion(q, `${id}-q${i + 1}`, topics[slot], {
        slot,
        subtopic: subs[slot],
        ...(slot === "foundation" ? { sourceClass: grade - 1, curriculumTopic: out.foundationTopic || subs.foundation } : {}),
      });
    });
    const set: QuizSet = {
      id, version: 1, grade, date, kind: "aptitude", status: "approved",
      title: out.title?.trim() || `${out.concept} and reasoning`,
      intro: { kind: "aptitude", concept: out.concept?.trim() || "Today's concept", conceptText: [out.lesson?.trim()].filter(Boolean) as string[], example: { problem: out.example?.problem ?? "", steps: out.example?.steps ?? [], answer: out.example?.answer ?? "" } },
      questions,
    };
    const issues = validateAptitude(set, previous).map((x) => `${x.questionId ?? "set"}: ${x.message}`);
    if (!set.intro.kind || !(set.intro as { conceptText: string[] }).conceptText.length) issues.push("lesson paragraph missing");
    if (!issues.length) return { set, model: r.model };
    lastIssues = issues;
    feedback = `\n\nYour previous attempt broke these rules — fix them:\n${issues.map((x) => `- ${x}`).join("\n")}`;
  }
  throw new AiError(`AI Aptitude set failed validation: ${lastIssues.join("; ")}`);
}

// ------------------------------------------------------------------ daily Current Affairs (PIB only, two calls)
// Call 1 searches ONLY the Press Information Bureau (pib.gov.in), the Government
// of India's official news releases. Call 2 turns those facts into a lesson for
// the student's class. Checks before anything is published:
//   • at least one source is a PIB page (otherwise nothing is published)
//   • the story is from the last 14 days
//   • the passage and questions are written for this class or easier
//     (reading level, sentence length, difficult words, unsuitable topics);
//     if not, the AI gets one more try with the problems listed

export const PIB_DOMAINS = ["pib.gov.in"];

export async function generateCurrentAffairsAi(grade: number, date: string, recentHeadlines: string[]): Promise<{ set: QuizSet; model: string; sources: { title: string; url: string }[] }> {
  const id = `g${grade}-${date}-current-affairs`;
  const found = await ai({
    system: "You are a careful news researcher for school students. Use ONLY press releases from the Press Information Bureau of India (pib.gov.in). Report only facts stated in those releases.",
    prompt: `Search pib.gov.in (Press Information Bureau, Government of India) for one press release from the 7 days before ${date} that suits Indian school students in Class ${grade}: science, space, environment, health, education, sports, culture, technology or a national achievement. Choose a positive, easy-to-explain story. Avoid crime, violence, defence operations and party politics.
${recentHeadlines.length ? `Do not choose any of these recent stories: ${recentHeadlines.join("; ")}.` : ""}
Reply in plain text with:
HEADLINE: ...
EVENT_DATE: YYYY-MM-DD
PUBLISHER: Press Information Bureau (name of the ministry)
PIB_URL: the pib.gov.in link of the press release
FACTS:
- 6 to 8 short factual points from that release`,
    search: true,
    domains: PIB_DOMAINS,
    temperature: 0.3,
  });
  const listed = found.text.match(/PIB_URL:\s*(\S+)/)?.[1];
  const pibSources = [...(listed && isPibUrl(listed) ? [{ title: "Press Information Bureau", url: listed }] : []), ...found.sources.filter(isPibSource)];
  if (!found.sources.length) throw new AiError("No sources came back from web search, so the story can't be verified.");
  if (!pibSources.length || !found.sources.some(isPibSource))
    throw new AiError(`The story didn't come from PIB (sources: ${found.sources.map((x) => x.title || x.url).slice(0, 3).join(", ")}). Only pib.gov.in releases are used.`);
  const eventDate = found.text.match(/EVENT_DATE:\s*(\d{4}-\d{2}-\d{2})/)?.[1];
  if (!eventDate) throw new AiError("The news research did not include an event date.");
  const age = (Date.parse(date) - Date.parse(eventDate)) / 86_400_000;
  if (!(age >= -1 && age <= 14)) throw new AiError(`The story's date (${eventDate}) is not recent enough for ${date}.`);
  const ministry = found.text.match(/PUBLISHER:\s*(.+)/)?.[1]?.trim();

  const L = gradeLimits(grade);
  let feedback = "";
  let lastIssues: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const shaped = await ai({
      system: "You write short reading lessons and quizzes for Indian school students. Use ONLY the facts given. Do not add any fact that is not in them. Write simply for the class you are given — never above it.",
      prompt: `Facts (from verified sources):
${found.text}

Write for a Class ${grade} student (age about ${grade + 5}):
- headline (max 12 words)
- passage: 2 or 3 short paragraphs, 110–170 words in total, using only the facts above
- reading level: Class ${grade} or easier. Sentences of about ${L.maxAvgSentenceWords - 4} words, none longer than ${L.maxSentenceWords - 6}. Use everyday words; if you must use a hard word or an official scheme name, explain it in simple words.
- exactly 5 multiple-choice questions answerable from the passage alone, each a short simple sentence with four distinct options, one correct answer, a short explanation (under 300 characters) and 2–3 lowercase tags${feedback}`,
      schema: {
        type: "OBJECT",
        properties: { headline: { type: "STRING" }, passage: { type: "ARRAY", items: { type: "STRING" } }, questions: { type: "ARRAY", items: AI_QUESTION } },
        required: ["headline", "passage", "questions"],
      },
      temperature: 0.4,
    });
    const out = parseJson<{ headline: string; passage: string[]; questions: AiQuestion[] }>(shaped.text);
    const intro: CurrentAffairsIntro = {
      kind: "current-affairs",
      headline: out.headline?.trim() || "Today's news",
      eventDate,
      source: { name: ministry && /PIB|Press Information Bureau/i.test(ministry) ? ministry : `Press Information Bureau${ministry ? ` (${ministry})` : ""}`, url: pibSources[0].url },
      passage: (out.passage ?? []).map((p) => p.trim()).filter(Boolean),
    };
    const questions = (out.questions ?? []).slice(0, 5).map((q, i) =>
      toQuestion(q, `${id}-q${i + 1}`, i % 2 ? { id: "ca-comprehension", label: "Reading for detail" } : { id: "ca-news", label: "Current affairs" }, {}),
    );
    const set: QuizSet = { id, version: 1, grade, date, kind: "current-affairs", status: "approved", title: intro.headline, intro, questions };
    const issues = validateQuestions(set).map((x) => x.message);
    const words = intro.passage.join(" ").split(/\s+/).length;
    if (words < 60) issues.push("passage too short");
    const textsToCheck = [intro.headline, ...questions.flatMap((q) => [q.prompt, ...q.options.map((o) => o.text)])];
    issues.push(...gradeLevelProblems(grade, intro.passage, textsToCheck).map((x) => `${x.field}: ${x.message}`));
    if (!issues.length) return { set, model: shaped.model, sources: pibSources };
    lastIssues = issues;
    feedback = `\n\nYour previous attempt was not right for Class ${grade} — fix these problems:\n${issues.map((x) => `- ${x}`).join("\n")}`;
  }
  throw new AiError(`AI Current Affairs set failed validation for Class ${grade}: ${lastIssues.join("; ")}`);
}