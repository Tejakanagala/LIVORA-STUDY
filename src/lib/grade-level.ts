// Checks that a Current Affairs lesson is written for the student's class and
// not above it. Used after the AI writes the passage and questions; if a check
// fails, the AI is asked once to simplify, and the set is never published while
// it still fails.
//
// The reading level uses the Flesch–Kincaid grade formula, which estimates the
// school year a text suits. Names (capitalised words) and numbers are left out,
// because official names like "Ministry of Electronics and Information
// Technology" are long but students still have to read them.

/** Rough syllable count for an English word (good enough for a reading-level estimate). */
export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const trimmed = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

const sentencesOf = (text: string) =>
  text
    .replace(/\b(e\.g|i\.e|etc|Dr|Mr|Mrs|Ms|St|No|vs)\./gi, "$1")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => /[a-z]/i.test(s));

const wordsOf = (sentence: string) => sentence.split(/\s+/).map((w) => w.replace(/^[^\w]+|[^\w]+$/g, "")).filter(Boolean);

/** A plain word: not a name (capitalised, except a sentence's first word), not a number or acronym. */
function isPlainWord(w: string, firstInSentence: boolean) {
  if (/\d/.test(w)) return false;
  if (/^[A-Z]{2,}$/.test(w)) return false; // acronyms like ISRO, PIB
  if (!firstInSentence && /^[A-Z]/.test(w)) return false; // names
  return /^[a-z][a-z'-]*$/i.test(w);
}

export interface ReadingStats {
  sentences: number;
  words: number;
  avgSentenceWords: number;
  longestSentenceWords: number;
  /** Flesch–Kincaid grade, names and numbers left out. */
  readingGrade: number;
  /** Share of plain words with 4 or more syllables (e.g. "infrastructure"). */
  hardWordShare: number;
  hardWords: string[];
}

export function readingStats(text: string): ReadingStats {
  const sents = sentencesOf(text);
  let words = 0, plain = 0, syl = 0, longest = 0;
  const hard: string[] = [];
  for (const s of sents) {
    const ws = wordsOf(s);
    words += ws.length;
    longest = Math.max(longest, ws.length);
    ws.forEach((w, i) => {
      if (!isPlainWord(w, i === 0)) return;
      plain++;
      const n = syllables(w);
      syl += n;
      if (n >= 4) hard.push(w.toLowerCase());
    });
  }
  const sentences = Math.max(1, sents.length);
  const avg = words / sentences;
  const readingGrade = plain ? 0.39 * avg + 11.8 * (syl / plain) - 15.59 : 0;
  return {
    sentences: sents.length,
    words,
    avgSentenceWords: Math.round(avg * 10) / 10,
    longestSentenceWords: longest,
    readingGrade: Math.round(readingGrade * 10) / 10,
    hardWordShare: plain ? hard.length / plain : 0,
    hardWords: [...new Set(hard)],
  };
}

/** Limits per class. Class 6 → reading grade ≤ 7, sentences ≤ 16 words on average, etc. */
export function gradeLimits(grade: number) {
  return {
    maxReadingGrade: grade + 1, // one year of slack: the formula is an estimate
    maxAvgSentenceWords: 10 + grade, // Class 6: 16 · Class 10: 20
    maxSentenceWords: 18 + 2 * grade, // Class 6: 30 · Class 10: 38
    maxHardWordShare: grade <= 7 ? 0.05 : grade <= 9 ? 0.08 : 0.1,
  };
}

/** Topics a school news lesson must not be about, whatever the source. */
const UNSUITABLE = /\b(murder(ed|s)?|rap(e|ed|ist)|sexual|terroris[mt]s?|suicide|bomb(ing|ed|s)?|massacre|kill(ed|ing|s)?|drugs? (trade|trafficking|peddl\w*)|narcotic\w*|lynch\w*|gang ?rape|beheaded|corpse|gore|pornograph\w*|alcohol|liquor|gambling|casino)\b/i;

export interface GradeIssue {
  field: "passage" | "questions";
  message: string;
}

/**
 * Check a lesson passage and its questions for a class.
 * Returns plain-language problems (empty when it's fine for that class).
 */
export function gradeLevelProblems(grade: number, passage: string[], questionTexts: string[]): GradeIssue[] {
  const L = gradeLimits(grade);
  const out: GradeIssue[] = [];
  const p = readingStats(passage.join(" "));
  if (p.readingGrade > L.maxReadingGrade)
    out.push({ field: "passage", message: `the passage reads at about Class ${Math.ceil(p.readingGrade)} level; it must be Class ${grade} or easier (shorter sentences, simpler words)` });
  if (p.avgSentenceWords > L.maxAvgSentenceWords)
    out.push({ field: "passage", message: `sentences average ${p.avgSentenceWords} words; keep them to ${L.maxAvgSentenceWords} or fewer for Class ${grade}` });
  if (p.longestSentenceWords > L.maxSentenceWords)
    out.push({ field: "passage", message: `one sentence has ${p.longestSentenceWords} words; split sentences longer than ${L.maxSentenceWords} words` });
  if (p.hardWordShare > L.maxHardWordShare)
    out.push({ field: "passage", message: `too many difficult words for Class ${grade} (${p.hardWords.slice(0, 6).join(", ")}); use simpler words or explain them` });

  const q = readingStats(questionTexts.map((t) => (/[.!?]$/.test(t.trim()) ? t : `${t.trim()}.`)).join(" "));
  if (q.readingGrade > L.maxReadingGrade + 1)
    out.push({ field: "questions", message: `the questions read at about Class ${Math.ceil(q.readingGrade)} level; word them for Class ${grade}` });
  if (q.longestSentenceWords > L.maxSentenceWords)
    out.push({ field: "questions", message: `a question has ${q.longestSentenceWords} words; keep each question short` });

  const all = [...passage, ...questionTexts].join(" ");
  const bad = all.match(UNSUITABLE);
  if (bad) out.push({ field: "passage", message: `the story includes an unsuitable topic for school students ("${bad[0]}")` });
  return out;
}

/** True when a URL is an official Press Information Bureau page. */
export function isPibUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "pib.gov.in" || host.endsWith(".pib.gov.in") || host === "pib.nic.in" || host.endsWith(".pib.nic.in");
  } catch {
    return false;
  }
}

/** A search source counts as PIB if its link is on PIB, or (Gemini gives redirect links) its title names the PIB site. */
export function isPibSource(s: { url: string; title?: string }): boolean {
  return isPibUrl(s.url) || /^(www\.)?pib\.(gov|nic)\.in$/i.test((s.title ?? "").trim());
}