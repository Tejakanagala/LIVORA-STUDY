import type { Chapter, HomeworkTask, Option, OptionId, PracticeQuestion, Subject } from "../types";

// Unscored learning content for the Subjects tab. Chapter practice and the
// tour sample question are unscored, so their keys can ship to the browser.

const ids: OptionId[] = ["a", "b", "c", "d"];
const opts = (texts: [string, string, string, string]): Option[] =>
  texts.map((text, i) => ({ id: ids[i], text }));

export const SUBJECTS: Subject[] = [
  { id: "mathematics", name: "Mathematics", chapterIds: ["math-rational-numbers", "math-linear-equations", "math-comparing-quantities"] },
  { id: "science", name: "Science", chapterIds: ["sci-crop-production"] },
  { id: "english", name: "English", chapterIds: ["eng-letter-writing"] },
  { id: "social-studies", name: "Social Studies", chapterIds: [] },
  { id: "hindi", name: "Hindi", chapterIds: [] },
  { id: "computer-science", name: "Computer Science", chapterIds: [] },
];

export const CHAPTERS: Chapter[] = [
  {
    id: "math-rational-numbers",
    subjectId: "mathematics",
    title: "Rational Numbers",
    summary: "What rational numbers are, their properties, and how to place them on a number line.",
    available: true,
    topicIds: ["rational-numbers"],
    sections: [
      {
        id: "rn-1",
        title: "What is a rational number?",
        body: [
          "A rational number is any number that can be written as p/q, where p and q are integers and q is not 0.",
          "Every integer is rational: 5 = 5/1 and −3 = −3/1. Fractions such as 2/7 and −4/9 are rational too.",
        ],
      },
      {
        id: "rn-2",
        title: "Closure, commutativity and associativity",
        body: [
          "Adding, subtracting or multiplying two rational numbers always gives a rational number — they are closed under these operations.",
          "Division is the exception: dividing by 0 is not defined, so rational numbers are not closed under division.",
          "Addition and multiplication are commutative (order does not matter) and associative (grouping does not matter). Subtraction and division are neither.",
        ],
      },
      {
        id: "rn-3",
        title: "Identities and inverses",
        body: [
          "0 is the additive identity: a + 0 = a. 1 is the multiplicative identity: a × 1 = a.",
          "The additive inverse of a/b is −a/b, since they add to 0. The reciprocal of a/b (a ≠ 0) is b/a, since they multiply to 1.",
        ],
      },
      {
        id: "rn-4",
        title: "Rational numbers on the number line",
        body: [
          "To place a/b on a number line, split each unit into b equal parts and count a parts from 0 (to the left if negative).",
          "Between any two rational numbers there are infinitely many more. One easy way to find one is to take their average.",
        ],
      },
    ],
    practice: [
      {
        id: "rn-p1",
        prompt: "Which of these is NOT a rational number?",
        options: opts(["−4", "7/0", "0.5", "3/8"]),
        correctOptionId: "b",
        explanation: "A rational number needs a non-zero denominator. 7/0 is undefined.",
      },
      {
        id: "rn-p2",
        prompt: "Find a rational number between 1/3 and 1/2.",
        options: opts(["5/12", "1/4", "2/3", "1/6"]),
        correctOptionId: "a",
        explanation: "Their average is (1/3 + 1/2) ÷ 2 = (5/6) ÷ 2 = 5/12.",
      },
      {
        id: "rn-p3",
        prompt: "(−2/3) × (−3/2) = ?",
        options: opts(["−1", "0", "1", "4/9"]),
        correctOptionId: "c",
        explanation: "They are reciprocals, so their product is 1. Two negatives multiply to a positive.",
      },
    ],
  },
  {
    id: "math-comparing-quantities",
    subjectId: "mathematics",
    title: "Comparing Quantities",
    summary: "Percentages, increase and decrease, discounts and simple interest.",
    available: true,
    topicIds: ["comparing-quantities", "percentages", "ratio"],
    sections: [
      {
        id: "cq-1",
        title: "Ratios and percentages",
        body: [
          "A ratio compares two quantities of the same kind. 'Per cent' means out of 100, so 35% = 35/100.",
          "To turn a fraction into a percentage, multiply by 100: 3/5 = 60%.",
        ],
      },
      {
        id: "cq-2",
        title: "Increase, decrease and discount",
        body: [
          "Percentage change = (change ÷ original) × 100. Always divide by the original amount.",
          "A discount is taken off the marked price. If the discount is 15%, you pay 85% of the marked price.",
        ],
      },
      {
        id: "cq-3",
        title: "Simple interest",
        body: ["Simple interest = (P × R × T) ÷ 100, where P is the principal, R the yearly rate and T the time in years."],
      },
    ],
    practice: [
      {
        id: "cq-p1",
        prompt: "What is 40% of 250?",
        options: opts(["40", "100", "125", "150"]),
        correctOptionId: "b",
        explanation: "40/100 × 250 = 100.",
      },
      {
        id: "cq-p2",
        prompt: "A ₹500 jacket is sold at 10% off. What do you pay?",
        options: opts(["₹490", "₹400", "₹450", "₹50"]),
        correctOptionId: "c",
        explanation: "You pay 90% of ₹500 = ₹450.",
      },
      {
        id: "cq-p3",
        prompt: "Share ₹90 in the ratio 1 : 2. What is the larger share?",
        options: opts(["₹30", "₹45", "₹60", "₹80"]),
        correctOptionId: "c",
        explanation: "3 parts of ₹30 each; the larger share is 2 × ₹30 = ₹60.",
      },
    ],
  },
  {
    id: "math-linear-equations",
    subjectId: "mathematics",
    title: "Linear Equations in One Variable",
    summary: "Lesson notes coming in the next content release.",
    available: false,
    topicIds: [],
    sections: [],
    practice: [],
  },
  {
    id: "sci-crop-production",
    subjectId: "science",
    title: "Crop Production and Management",
    summary: "Lesson notes coming in the next content release.",
    available: false,
    topicIds: [],
    sections: [],
    practice: [],
  },
  {
    id: "eng-letter-writing",
    subjectId: "english",
    title: "Formal letter writing",
    summary: "Lesson notes coming in the next content release.",
    available: false,
    topicIds: [],
    sections: [],
    practice: [],
  },
];

export const HOMEWORK: HomeworkTask[] = [
  {
    id: "hw-rational-1",
    subjectId: "mathematics",
    chapterId: "math-rational-numbers",
    title: "Rational numbers — worksheet 1",
    instructions:
      "Solve questions 1–5 from the worksheet in your notebook. Type your final answers below, one per line, then submit.",
    assignedOn: "2026-12-07",
    dueDate: "2026-12-10",
    teacher: "Ms. Iyer",
  },
  {
    id: "hw-crops-note",
    subjectId: "science",
    chapterId: "sci-crop-production",
    title: "Short note: kharif and rabi crops",
    instructions: "Write 5–6 sentences comparing kharif and rabi crops, with two examples of each.",
    assignedOn: "2026-12-01",
    dueDate: "2026-12-05",
    teacher: "Mr. Khan",
  },
  {
    id: "hw-letter",
    subjectId: "english",
    chapterId: "eng-letter-writing",
    title: "Letter to the principal",
    instructions: "Write a formal letter requesting a science club in school.",
    assignedOn: "2026-11-25",
    dueDate: "2026-12-02",
    teacher: "Mrs. D'Souza",
    seededStatus: "reviewed",
    seededFeedback: "Clear format and polite tone. Add a subject line next time.",
    seededGrade: "A−",
  },
];

/** Unscored sample question shown in the onboarding tour. */
export const TOUR_SAMPLE: PracticeQuestion = {
  id: "tour-sample",
  prompt: "Try one: what comes next? 3, 6, 9, 12, ?",
  options: opts(["13", "15", "16", "18"]),
  correctOptionId: "b",
  explanation: "Each number goes up by 3, so 12 + 3 = 15. This sample is not scored.",
};

export const getChapter = (id: string) => CHAPTERS.find((c) => c.id === id);
export const getSubject = (id: string) => SUBJECTS.find((s) => s.id === id);
export const chapterForTopic = (topicId: string) => CHAPTERS.find((c) => c.available && c.topicIds.includes(topicId));
