import type { AptitudeIntro, AptitudeSlot, Option, OptionId, Question, QuizSet, Topic } from "@/content/types";

// Rule-following daily Aptitude sets built from templates. Used when no AI key
// is configured, or when an AI draft fails validation. Follows the same rules:
//   Q1 Foundation    previous-class maths fundamentals (Class grade−1)
//   Q2 Logical       patterns, sequences, relationships (little formula recall)
//   Q3 Analytical    deduction and problem-solving (little formula recall)
//   Q4 Quantitative  competitive-style numerical ability, scaled to the grade
//   Q5 Applied       real-life problems and data interpretation
// Subtopics rotate by date so consecutive days never repeat a slot's subtopic.

type Built = { subtopic: string; prompt: string; answer: string; wrong: string[]; explanation: string; tags: string[]; topic: Topic; curriculumTopic?: string };
type Gen = (r: Rng, g: number) => Built;

class Rng {
  private s: number;
  constructor(seed: string) {
    let h = 2166136261;
    for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    this.s = h >>> 0;
  }
  next() {
    this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0;
    return this.s / 2 ** 32;
  }
  int(a: number, b: number) {
    return a + Math.floor(this.next() * (b - a + 1));
  }
  pick<T>(xs: readonly T[]): T {
    return xs[Math.floor(this.next() * xs.length)];
  }
  shuffle<T>(xs: T[]): T[] {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}

const T = {
  foundation: { id: "apt-foundation", label: "Foundation maths" },
  logical: { id: "apt-logical", label: "Logical reasoning" },
  analytical: { id: "apt-analytical", label: "Analytical reasoning" },
  ratio: { id: "ratio", label: "Ratio and proportion", chapterId: "math-comparing-quantities" },
  percentages: { id: "percentages", label: "Percentages", chapterId: "math-comparing-quantities" },
  quant: { id: "apt-quantitative", label: "Quantitative aptitude" },
  data: { id: "data-interpretation", label: "Data interpretation" },
  applied: { id: "apt-applied", label: "Applied aptitude" },
} satisfies Record<string, Topic>;

/** Distinct numeric distractors near the answer. */
function near(answer: number, r: Rng, fmt: (n: number) => string = String, spread = [1, 2, 3, -1, -2, 10, -10, 5]): string[] {
  const out = new Set<string>();
  const a = fmt(answer);
  for (const d of r.shuffle(spread)) {
    const v = fmt(answer + d);
    if (v !== a && answer + d >= 0) out.add(v);
    if (out.size === 3) break;
  }
  let k = 4;
  while (out.size < 3) out.add(fmt(answer + k++));
  return [...out];
}
const rupee = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const NAMES = ["Asha", "Bilal", "Chitra", "Dev", "Esha", "Farhan", "Gita", "Harsh", "Isha", "Jay", "Kabir", "Lata", "Meera", "Nikhil", "Om", "Pari", "Rohan", "Sana", "Tara", "Vikram"];

// ------------------------------------------------------------------ Q1 Foundation (previous class)
const foundation: Record<string, Gen> = {
  integers: (r) => {
    const a = r.int(3, 9), b = r.int(2, 6), d = r.int(2, 5), c = d * r.int(2, 6);
    const ans = -a * b + c / d;
    return { subtopic: "integers", curriculumTopic: "Integers", prompt: `Evaluate: (−${a}) × ${b} + ${c} ÷ ${d}`, answer: String(ans).replace("-", "−"), wrong: near(ans, r, (n) => String(n).replace("-", "−"), [-2, 2, 2 * c / d, -(2 * c) / d, 6]), explanation: `(−${a}) × ${b} = −${a * b}; ${c} ÷ ${d} = ${c / d}. So −${a * b} + ${c / d} = ${String(ans).replace("-", "−")}.`, tags: ["foundation", "integers"], topic: T.foundation };
  },
  fractions: (r) => {
    const dens = r.shuffle([2, 3, 4, 5, 6]).slice(0, 2);
    const [b, d] = dens;
    const a = r.int(1, b - 1), c = r.int(1, d - 1);
    const num = a * d + c * b, den = b * d;
    const g = gcd(num, den);
    const ans = `${num / g}/${den / g}`;
    return { subtopic: "fractions", curriculumTopic: "Fractions", prompt: `Add: ${a}/${b} + ${c}/${d}`, answer: ans, wrong: uniq([`${a + c}/${b + d}`, `${a + c}/${den}`, `${num / g + 1}/${den / g}`, `${a * c}/${den}`], ans), explanation: `Use the common denominator ${den}: ${a * d}/${den} + ${c * b}/${den} = ${num}/${den}${g > 1 ? ` = ${ans}` : ""}.`, tags: ["foundation", "fractions"], topic: T.foundation };
  },
  decimals: (r) => {
    const x = r.int(11, 49) / 10, y = r.int(2, 9);
    const ans = Math.round(x * y * 10) / 10;
    const f = (n: number) => n.toFixed(1);
    return { subtopic: "decimals", curriculumTopic: "Decimals", prompt: `Multiply: ${x.toFixed(1)} × ${y}`, answer: f(ans), wrong: near(Math.round(ans * 10), r, (n) => (n / 10).toFixed(1), [1, -1, 9, -9, 90]), explanation: `${x.toFixed(1)} × ${y} = ${f(ans)} (multiply ${Math.round(x * 10)} × ${y} = ${Math.round(x * 10) * y}, then place one decimal digit).`, tags: ["foundation", "decimals"], topic: T.foundation };
  },
  "simple-equations": (r) => {
    const x = r.int(2, 12), a = r.int(2, 7), b = r.int(1, 15);
    return { subtopic: "simple-equations", curriculumTopic: "Simple equations", prompt: `Solve for x: ${a}x + ${b} = ${a * x + b}`, answer: String(x), wrong: near(x, r), explanation: `${a}x = ${a * x + b} − ${b} = ${a * x}, so x = ${a * x} ÷ ${a} = ${x}.`, tags: ["foundation", "equations"], topic: T.foundation };
  },
  "perimeter-area": (r) => {
    const l = r.int(6, 18), w = r.int(3, l - 1);
    return { subtopic: "perimeter-area", curriculumTopic: "Perimeter and area", prompt: `A rectangle is ${l} cm long and ${w} cm wide. What is its area?`, answer: `${l * w} cm²`, wrong: uniq([`${2 * (l + w)} cm²`, `${l + w} cm²`, `${l * w + l} cm²`, `${l * w - w} cm²`], `${l * w} cm²`), explanation: `Area = length × width = ${l} × ${w} = ${l * w} cm². (${2 * (l + w)} cm is the perimeter.)`, tags: ["foundation", "mensuration"], topic: T.foundation };
  },
  "hcf-lcm": (r) => {
    const h = r.pick([2, 3, 4, 5, 6]), p = r.pick([2, 3, 5]), q = r.pick([7, 11, 13].filter((x) => x !== p));
    const a = h * p, b = h * q;
    return { subtopic: "hcf-lcm", curriculumTopic: "Factors and multiples", prompt: `What is the HCF of ${a} and ${b}?`, answer: String(h), wrong: uniq([String(h * p), String(a * b / h), String(p), String(h + 1), String(q)], String(h)), explanation: `${a} = ${h} × ${p} and ${b} = ${h} × ${q}. The highest common factor is ${h}.`, tags: ["foundation", "factors"], topic: T.foundation };
  },
};

// ------------------------------------------------------------------ Q2 Logical reasoning
const logical: Record<string, Gen> = {
  "growing-differences": (r) => {
    const s = r.int(1, 6), d = r.int(2, 4), inc = r.int(1, 3);
    const seq = [s];
    for (let i = 0; i < 5; i++) seq.push(seq[i] + d + inc * i);
    const ans = seq[5];
    return { subtopic: "growing-differences", prompt: `Find the next number: ${seq.slice(0, 5).join(", ")}, ?`, answer: String(ans), wrong: near(ans, r, String, [inc, -inc, 2 * inc, -1, 1]), explanation: `The gaps are ${[0, 1, 2, 3].map((i) => d + inc * i).join(", ")} — each grows by ${inc}. The next gap is ${d + inc * 4}, so ${seq[4]} + ${d + inc * 4} = ${ans}.`, tags: ["logical", "series"], topic: T.logical };
  },
  "geometric-series": (r) => {
    const s = r.int(2, 5), k = r.pick([2, 3]);
    const seq = [s, s * k, s * k ** 2, s * k ** 3, s * k ** 4];
    return { subtopic: "geometric-series", prompt: `Find the next number: ${seq.slice(0, 4).join(", ")}, ?`, answer: String(seq[4]), wrong: uniq([String(seq[3] + (seq[3] - seq[2])), String(seq[4] + k), String(seq[4] - s), String(seq[3] * (k + 1))], String(seq[4])), explanation: `Each number is ${k} times the one before: ${seq[3]} × ${k} = ${seq[4]}.`, tags: ["logical", "series"], topic: T.logical };
  },
  "letter-series": (r) => {
    const k = r.int(2, 4), start = r.int(0, 25 - 5 * k);
    const L = (i: number) => String.fromCharCode(65 + i);
    const seq = [0, 1, 2, 3].map((i) => L(start + i * k));
    const ans = L(start + 4 * k);
    return { subtopic: "letter-series", prompt: `Find the next letter: ${seq.join(", ")}, ?`, answer: ans, wrong: uniq([L(start + 4 * k - 1), L(start + 4 * k + 1), L(start + 3 * k + 1), L(start + 4 * k + 2)], ans), explanation: `Each letter moves ${k} places forward in the alphabet: ${seq.join(" → ")} → ${ans}.`, tags: ["logical", "series"], topic: T.logical };
  },
  "odd-one-out": (r) => {
    const k = r.pick([3, 4, 6, 7]);
    const mults = r.shuffle([2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3).map((m) => m * k);
    let odd = k * r.int(3, 9) + r.int(1, k - 1);
    while (mults.includes(odd)) odd += k;
    return { subtopic: "odd-one-out", prompt: `Which number is the odd one out? ${r.shuffle([...mults, odd]).join(", ")}`, answer: String(odd), wrong: mults.map(String), explanation: `${mults.join(", ")} are all multiples of ${k}; ${odd} is not.`, tags: ["logical", "classification"], topic: T.logical };
  },
  "number-analogy": (r) => {
    const a = r.int(2, 6), b = r.int(7, 12);
    return { subtopic: "number-analogy", prompt: `${a} is to ${a * a} as ${b} is to ?`, answer: String(b * b), wrong: uniq([String(b * 2), String(b * a), String(b * b + 1), String(b * b - b)], String(b * b)), explanation: `${a} × ${a} = ${a * a}, so the pair is a number and its square: ${b} × ${b} = ${b * b}.`, tags: ["logical", "analogy"], topic: T.logical };
  },
};

// ------------------------------------------------------------------ Q3 Analytical reasoning
const analytical: Record<string, Gen> = {
  ordering: (r) => {
    const [a, b, c, d, e] = r.shuffle(NAMES).slice(0, 5);
    return { subtopic: "ordering", prompt: `Five friends stand in a queue. ${a} is first and ${e} is last. ${b} stands directly in front of ${c}. ${d} stands somewhere behind ${c}. Who is in the middle?`, answer: c, wrong: [b, d, a], explanation: `Places 2–4 hold ${b}, ${c} and ${d}. ${b} is directly ahead of ${c} and ${d} is behind ${c}, so the order is ${a}, ${b}, ${c}, ${d}, ${e}. ${c} is 3rd.`, tags: ["analytical", "ordering"], topic: T.analytical };
  },
  "matching-deduction": (r) => {
    const [p, q, s] = r.shuffle(NAMES).slice(0, 3);
    const [x, y, z] = r.shuffle(["Maths", "Art", "Science", "Music", "History"]).slice(0, 3);
    return { subtopic: "matching-deduction", prompt: `${p}, ${q} and ${s} each like a different subject: ${x}, ${y} or ${z}. ${p} likes neither ${x} nor ${y}. ${q} does not like ${x}. Who likes ${x}?`, answer: s, wrong: [p, q, "Cannot be determined"], explanation: `${p} must like ${z}. ${q} can't like ${x} or ${z}, so ${q} likes ${y}. That leaves ${x} for ${s}.`, tags: ["analytical", "deduction"], topic: T.analytical };
  },
  "age-comparison": (r) => {
    const [a, b, c, d] = r.shuffle(NAMES).slice(0, 4);
    return { subtopic: "age-comparison", prompt: `${a} is older than ${b}. ${c} is younger than ${b}. ${d} is older than ${a}. Who is the youngest?`, answer: c, wrong: [a, b, d], explanation: `From the clues: ${d} > ${a} > ${b} > ${c}. So ${c} is the youngest.`, tags: ["analytical", "comparison"], topic: T.analytical };
  },
  "direction-sense": (r) => {
    const n = r.int(3, 9), e = r.int(2, 8);
    return { subtopic: "direction-sense", prompt: `Riya walks ${n} km north, then ${e} km east, then ${n} km south. How far is she from where she started?`, answer: `${e} km`, wrong: uniq([`${2 * n + e} km`, `${n + e} km`, `${2 * n} km`, `${e + 1} km`], `${e} km`), explanation: `The ${n} km north and ${n} km south cancel out. Only the ${e} km east remains, so she is ${e} km from the start.`, tags: ["analytical", "directions"], topic: T.analytical };
  },
  "coding-decoding": (r) => {
    const k = r.int(1, 3);
    const words = r.shuffle(["CAT", "DOG", "SUN", "PEN", "BAG", "MAP", "TOY"]).slice(0, 2);
    const enc = (w: string) => w.split("").map((ch) => String.fromCharCode(((ch.charCodeAt(0) - 65 + k) % 26) + 65)).join("");
    const ans = enc(words[1]);
    return { subtopic: "coding-decoding", prompt: `In a code, ${words[0]} is written as ${enc(words[0])}. How is ${words[1]} written in the same code?`, answer: ans, wrong: uniq([words[1].split("").map((ch) => String.fromCharCode(((ch.charCodeAt(0) - 65 + k + 1) % 26) + 65)).join(""), words[1].split("").reverse().join(""), enc(words[1]).split("").reverse().join(""), words[1]], ans), explanation: `Each letter of ${words[0]} moves ${k} place${k > 1 ? "s" : ""} forward (${words[0]} → ${enc(words[0])}). Doing the same to ${words[1]} gives ${ans}.`, tags: ["analytical", "coding"], topic: T.analytical };
  },
};

// ------------------------------------------------------------------ Q4 Quantitative (scaled by grade)
const quantitative: Record<string, Gen> = {
  "ratio-sharing": (r, g) => {
    const a = r.int(2, 5), b = r.int(a + 1, 8), part = r.int(g >= 9 ? 60 : 20, g >= 9 ? 150 : 90);
    const total = (a + b) * part;
    return { subtopic: "ratio-sharing", prompt: `${rupee(total)} is shared between two friends in the ratio ${a} : ${b}. How much does the second friend get?`, answer: rupee(b * part), wrong: uniq([rupee(a * part), rupee(total / 2), rupee((b + 1) * part), rupee(b * part - part / 2)], rupee(b * part)), explanation: `Total parts = ${a + b}, so one part = ${rupee(total)} ÷ ${a + b} = ${rupee(part)}. The second friend gets ${b} × ${rupee(part)} = ${rupee(b * part)}.`, tags: ["quantitative", "ratio"], topic: T.ratio };
  },
  "percent-discount": (r, g) => {
    const price = r.int(4, g >= 9 ? 30 : 16) * 100, pct = r.pick([5, 10, 15, 20, 25]);
    const sp = price - (price * pct) / 100;
    return { subtopic: "percent-discount", prompt: `A bag is marked ${rupee(price)} and sold at a ${pct}% discount. What is the selling price?`, answer: rupee(sp), wrong: uniq([rupee((price * pct) / 100), rupee(price - pct), rupee(sp - 50), rupee(sp + 100)], rupee(sp)), explanation: `Discount = ${pct}% of ${rupee(price)} = ${rupee((price * pct) / 100)}. Selling price = ${rupee(price)} − ${rupee((price * pct) / 100)} = ${rupee(sp)}.`, tags: ["quantitative", "percentages"], topic: T.percentages };
  },
  "speed-distance-time": (r) => {
    const s = r.pick([30, 40, 45, 50, 60]), t = r.pick([2, 3, 4]);
    return { subtopic: "speed-distance-time", prompt: `A bus travels at ${s} km/h for ${t} hours. How far does it go?`, answer: `${s * t} km`, wrong: uniq([`${s + t} km`, `${s * (t + 1)} km`, `${s * t - 10} km`, `${s / t} km`], `${s * t} km`), explanation: `Distance = speed × time = ${s} × ${t} = ${s * t} km.`, tags: ["quantitative", "speed"], topic: T.quant };
  },
  "simple-interest": (r) => {
    const p = r.int(2, 9) * 1000, rate = r.pick([5, 8, 10, 12]), t = r.pick([2, 3]);
    const si = (p * rate * t) / 100;
    return { subtopic: "simple-interest", prompt: `What is the simple interest on ${rupee(p)} at ${rate}% per year for ${t} years?`, answer: rupee(si), wrong: uniq([rupee((p * rate) / 100), rupee(si + p), rupee(si * 2), rupee(si - 100)], rupee(si)), explanation: `SI = (P × R × T) ÷ 100 = (${p} × ${rate} × ${t}) ÷ 100 = ${rupee(si)}.`, tags: ["quantitative", "interest"], topic: T.quant };
  },
  average: (r) => {
    const n = 5, avg = r.int(30, 80), base = Array.from({ length: n - 1 }, () => avg + r.int(-12, 12));
    const last = avg * n - base.reduce((x, y) => x + y, 0);
    const xs = [...base, last];
    return { subtopic: "average", prompt: `The marks of five students are ${xs.join(", ")}. What is the average?`, answer: String(avg), wrong: near(avg, r, String, [1, 2, -1, -2, 5]), explanation: `Total = ${xs.join(" + ")} = ${avg * n}. Average = ${avg * n} ÷ ${n} = ${avg}.`, tags: ["quantitative", "average"], topic: T.quant };
  },
  "profit-loss": (r) => {
    const cp = r.int(2, 9) * 100, pct = r.pick([10, 20, 25]);
    const sp = cp + (cp * pct) / 100;
    return { subtopic: "profit-loss", prompt: `A shopkeeper buys a toy for ${rupee(cp)} and sells it for ${rupee(sp)}. What is the profit percentage?`, answer: `${pct}%`, wrong: uniq([`${(cp * pct) / 100}%`, `${pct + 5}%`, `${pct - 5}%`, `${Math.round(((sp - cp) / sp) * 100)}%`], `${pct}%`), explanation: `Profit = ${rupee(sp - cp)}. Profit % = (${sp - cp} ÷ ${cp}) × 100 = ${pct}%.`, tags: ["quantitative", "profit-loss"], topic: T.percentages };
  },
};

// ------------------------------------------------------------------ Q5 Applied / data
const applied: Record<string, Gen> = {
  "table-average": (r) => {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
    const avg = r.int(30, 70), vals = days.slice(0, 4).map(() => avg + r.int(-15, 15));
    vals.push(avg * 5 - vals.reduce((a, b) => a + b, 0));
    return { subtopic: "table-average", prompt: `A school canteen sold samosas this week — ${days.map((d, i) => `${d}: ${vals[i]}`).join(", ")}. What was the average sold per day?`, answer: String(avg), wrong: near(avg, r, String, [2, -2, 3, 5, -3]), explanation: `Total = ${vals.join(" + ")} = ${avg * 5}. Average = ${avg * 5} ÷ 5 = ${avg}.`, tags: ["applied", "data"], topic: T.data };
  },
  "survey-percentage": (r) => {
    const total = r.pick([20, 25, 40, 50]), pct = r.pick([20, 40, 60, 80].filter((x) => (total * x) % 100 === 0));
    const k = (total * pct) / 100;
    return { subtopic: "survey-percentage", prompt: `In a survey of ${total} students, ${k} come to school by bus. What percentage come by bus?`, answer: `${pct}%`, wrong: uniq([`${k}%`, `${pct + 10}%`, `${pct - 10}%`, `${100 - pct}%`], `${pct}%`), explanation: `${k} out of ${total} = ${k}/${total} = ${pct / 100} = ${pct}%.`, tags: ["applied", "data", "percentages"], topic: T.data };
  },
  "bill-total": (r) => {
    const a = r.int(2, 5), pa = r.pick([12, 15, 20, 25]), b = r.int(1, 4), pb = r.pick([30, 35, 40, 45]);
    const tot = a * pa + b * pb;
    return { subtopic: "bill-total", prompt: `Meera buys ${a} notebooks at ${rupee(pa)} each and ${b} pens at ${rupee(pb)} each. How much does she pay?`, answer: rupee(tot), wrong: uniq([rupee(pa + pb), rupee(a * pa), rupee(tot + pa), rupee(tot - pb)], rupee(tot)), explanation: `${a} × ${rupee(pa)} = ${rupee(a * pa)} and ${b} × ${rupee(pb)} = ${rupee(b * pb)}. Total = ${rupee(tot)}.`, tags: ["applied", "money"], topic: T.applied };
  },
  "time-schedule": (r) => {
    const h = r.int(8, 10), m = r.pick([0, 15, 30, 45]), dur = r.pick([45, 50, 75, 90]);
    const end = h * 60 + m + dur;
    const fmt = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")} AM`;
    return { subtopic: "time-schedule", prompt: `A science exam starts at ${fmt(h * 60 + m)} and lasts ${dur} minutes. When does it end?`, answer: fmt(end), wrong: uniq([fmt(end - 15), fmt(end + 15), fmt(h * 60 + m + dur / 2), fmt(end + 60)], fmt(end)), explanation: `${fmt(h * 60 + m)} + ${dur} minutes = ${fmt(end)}.`, tags: ["applied", "time"], topic: T.applied };
  },
  "best-buy": (r) => {
    const p1 = r.pick([40, 48, 60]), q1 = r.pick([2, 3, 4]), unit2 = Math.round(p1 / q1) + r.pick([2, 3, 5]);
    const q2 = r.pick([5, 6]), p2 = unit2 * q2;
    return { subtopic: "best-buy", prompt: `Pack A has ${q1} juice boxes for ${rupee(p1)}. Pack B has ${q2} boxes for ${rupee(p2)}. Which is cheaper per box?`, answer: "Pack A", wrong: ["Pack B", "Both cost the same", "Cannot be decided"], explanation: `Pack A: ${rupee(p1)} ÷ ${q1} = ${rupee(Math.round((p1 / q1) * 100) / 100)} a box. Pack B: ${rupee(p2)} ÷ ${q2} = ${rupee(unit2)} a box. Pack A is cheaper.`, tags: ["applied", "unit-rate"], topic: T.applied };
  },
};

export const SLOT_POOLS: Record<AptitudeSlot, Record<string, Gen>> = { foundation, logical, analytical, quantitative, applied };
const SLOTS: AptitudeSlot[] = ["foundation", "logical", "analytical", "quantitative", "applied"];
// Foundation topics suited to each previous class.
const FOUNDATION_BY_CLASS: Record<number, string[]> = {
  5: ["fractions", "decimals", "perimeter-area", "hcf-lcm"],
  6: ["fractions", "decimals", "perimeter-area", "hcf-lcm", "integers"],
  7: ["integers", "fractions", "decimals", "simple-equations", "perimeter-area"],
  8: ["integers", "fractions", "simple-equations", "perimeter-area", "hcf-lcm", "decimals"],
  9: ["integers", "simple-equations", "fractions", "perimeter-area", "hcf-lcm", "decimals"],
  10: ["simple-equations", "integers", "fractions", "perimeter-area", "hcf-lcm", "decimals"],
  11: ["simple-equations", "integers", "fractions", "perimeter-area", "hcf-lcm", "decimals"],
};

export function dayNumber(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Subtopic for a slot on a date: rotates daily, offset per slot and grade. */
export function subtopicFor(slot: AptitudeSlot, grade: number, date: string): string {
  const pool = slot === "foundation" ? FOUNDATION_BY_CLASS[Math.min(11, Math.max(5, grade - 1))] : Object.keys(SLOT_POOLS[slot]);
  return pool[(dayNumber(date) + grade + SLOTS.indexOf(slot)) % pool.length];
}

const LESSONS: Record<string, Omit<AptitudeIntro, "kind">> = {
  "ratio-sharing": { concept: "Sharing in a ratio", conceptText: ["To share an amount in the ratio a : b, split it into (a + b) equal parts. The first person gets a parts and the second gets b parts."], example: { problem: "Share ₹600 in the ratio 2 : 3.", steps: ["Total parts = 5", "One part = ₹600 ÷ 5 = ₹120", "Shares: 2 × ₹120 = ₹240 and 3 × ₹120 = ₹360"], answer: "₹240 and ₹360" } },
  "percent-discount": { concept: "Discounts", conceptText: ["A discount of x% means you pay (100 − x)% of the marked price. Work out the discount first, then subtract it."], example: { problem: "A book marked ₹250 has a 20% discount.", steps: ["Discount = 20% of ₹250 = ₹50", "Price = ₹250 − ₹50 = ₹200"], answer: "₹200" } },
  "speed-distance-time": { concept: "Speed, distance and time", conceptText: ["Distance = speed × time. If you know any two of the three, you can find the third: time = distance ÷ speed."], example: { problem: "A cyclist rides at 12 km/h for 2 hours.", steps: ["Distance = 12 × 2", "= 24 km"], answer: "24 km" } },
  "simple-interest": { concept: "Simple interest", conceptText: ["Simple interest = (Principal × Rate × Time) ÷ 100. The interest is the same every year."], example: { problem: "₹1,000 at 10% per year for 2 years.", steps: ["SI = (1000 × 10 × 2) ÷ 100", "= ₹200"], answer: "₹200" } },
  average: { concept: "Averages", conceptText: ["The average (mean) is the total divided by how many values there are. It is the 'fair share' each would get."], example: { problem: "Find the average of 4, 6 and 8.", steps: ["Total = 18", "Average = 18 ÷ 3 = 6"], answer: "6" } },
  "profit-loss": { concept: "Profit percentage", conceptText: ["Profit = selling price − cost price. Profit % = (profit ÷ cost price) × 100. Always divide by the cost price."], example: { problem: "Bought for ₹200, sold for ₹250.", steps: ["Profit = ₹50", "Profit % = 50 ÷ 200 × 100 = 25%"], answer: "25%" } },
};

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : Math.abs(a);
}
function uniq(cands: string[], answer: string): string[] {
  const out: string[] = [];
  for (const c of cands) if (c !== answer && !out.includes(c)) out.push(c);
  let k = 1;
  while (out.length < 3) {
    const extra = `${answer} (${k++})`;
    if (!out.includes(extra)) out.push(extra);
  }
  return out.slice(0, 3);
}

const LETTERS: OptionId[] = ["a", "b", "c", "d"];
function toQuestion(b: Built, slot: AptitudeSlot, idx: number, idPrefix: string, r: Rng, grade: number): Question {
  const texts = r.shuffle([b.answer, ...b.wrong.slice(0, 3)]);
  const options: Option[] = texts.map((text, i) => ({ id: LETTERS[i], text }));
  const correct = options.find((o) => o.text === b.answer)!.id;
  return {
    id: `${idPrefix}-q${idx + 1}`,
    slot,
    subtopic: b.subtopic,
    prompt: b.prompt,
    options,
    correctOptionId: correct,
    explanation: b.explanation,
    tags: ["aptitude", ...b.tags],
    topic: b.topic,
    ...(slot === "foundation" ? { sourceClass: grade - 1, curriculumTopic: b.curriculumTopic ?? b.subtopic } : {}),
  };
}

/** A complete, rule-following Aptitude set for one grade and date. */
export function templateAptitudeSet(grade: number, date: string): QuizSet {
  const id = `g${grade}-${date}-aptitude`;
  const r = new Rng(id);
  const questions = SLOTS.map((slot, i) => {
    const sub = subtopicFor(slot, grade, date);
    return toQuestion(SLOT_POOLS[slot][sub](r, grade), slot, i, id, r, grade);
  });
  const lesson = LESSONS[questions[3].subtopic!] ?? LESSONS.average;
  return {
    id,
    version: 1,
    grade,
    date,
    kind: "aptitude",
    title: `${lesson.concept} and reasoning`,
    status: "approved",
    intro: { kind: "aptitude", ...lesson },
    questions,
  };
}
