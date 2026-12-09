// Character artwork. Eight students (four boys, four girls) and five pets, each
// drawn in twelve expressions: /public/characters/expr/<expression>/<id>.webp.
// A student picks a gender, then an avatar of that gender, and a pet.

import { EXPR_SIZES } from "./expression-sizes";

export type Gender = "male" | "female";

export type Expression =
  | "cheer" // waving / clapping hello
  | "encourage" // thumbs up, looking ahead
  | "read" // reading with glasses (current affairs)
  | "trophy" // holding a gold cup (top results)
  | "proud" // calm smile, hand on heart (profile, leaderboard)
  | "smile" // friendly side look
  | "puzzle" // puzzle piece (aptitude)
  | "news" // reading the paper (notices, updates)
  | "support" // book / thumbs up (keep going)
  | "think" // hand on chin (loading, analysis)
  | "award" // star trophy, fist up (badges on Home)
  | "celebrate"; // both fists, big cheer (new badge)

export const EXPRESSIONS: Expression[] = ["cheer", "encourage", "read", "trophy", "proud", "smile", "puzzle", "news", "support", "think", "award", "celebrate"];

export interface Character {
  id: string;
  name: string;
  alt: string;
  gender?: Gender; // avatars only
}

export interface Art {
  id: string;
  src: string;
  width: number;
  height: number;
  alt: string;
}

export const AVATARS: Character[] = [
  { id: "avatar-01", gender: "male", name: "Lavender Hoodie", alt: "Illustrated boy with curly hair and glasses in a lavender hoodie" },
  { id: "avatar-02", gender: "male", name: "Striped Polo", alt: "Illustrated boy with curly hair in a striped polo shirt" },
  { id: "avatar-03", gender: "male", name: "Sweater Vest", alt: "Illustrated boy with glasses in a lavender sweater vest" },
  { id: "avatar-04", gender: "male", name: "Varsity Jacket", alt: "Illustrated boy in a navy varsity jacket" },
  { id: "avatar-05", gender: "female", name: "Hoodie & Scrunchie", alt: "Illustrated girl with curly hair, a scrunchie and a lavender hoodie" },
  { id: "avatar-06", gender: "female", name: "Sailor Collar", alt: "Illustrated girl with a long braid and glasses in a sailor-collar top" },
  { id: "avatar-07", gender: "female", name: "Cable-Knit Vest", alt: "Illustrated girl with long curly hair in a cable-knit vest" },
  { id: "avatar-08", gender: "female", name: "Track Jacket", alt: "Illustrated girl with glasses in a track jacket" },
];

export const PETS: Character[] = [
  { id: "gecko", name: "Gecko", alt: "Green gecko study buddy wearing a cape with a book clasp" },
  { id: "owl", name: "Owl", alt: "Purple owl study buddy wearing a cape with a book clasp" },
  { id: "red-panda", name: "Red Panda", alt: "Red panda study buddy wearing a scarf with a book clasp" },
  { id: "bunny", name: "Bunny", alt: "Cream bunny study buddy wearing a pink scarf with a book clasp" },
  { id: "turtle", name: "Turtle", alt: "Teal turtle study buddy wearing a scarf with a book clasp" },
];

export const DEFAULT_PET_ID = "gecko";
export const defaultAvatarFor = (g?: Gender | null) => (g === "female" ? "avatar-05" : "avatar-01");
export const avatarsFor = (g?: Gender | null) => (g ? AVATARS.filter((a) => a.gender === g) : AVATARS);
export const isAvatarId = (id: unknown): id is string => AVATARS.some((a) => a.id === id);
export const isPetId = (id: unknown): id is string => PETS.some((p) => p.id === id);
export const getAvatar = (id?: string | null) => AVATARS.find((x) => x.id === id) ?? AVATARS[0];
export const getPet = (id?: string | null) => PETS.find((x) => x.id === id) ?? PETS[0];

function art(c: Character, expr: Expression): Art {
  const [width, height] = EXPR_SIZES[`${expr}/${c.id}`] ?? [360, 420];
  return { id: c.id, src: `/characters/expr/${expr}/${c.id}.webp`, width, height, alt: c.alt };
}
export const avatarArt = (id: string | null | undefined, expr: Expression = "proud") => art(getAvatar(id), expr);
export const petArt = (id: string | null | undefined, expr: Expression = "proud") => art(getPet(id), expr);

/** Result tiers: above 90% → trophy, above 50% up to 90% → thumbs up, 50% and below → supportive. */
export type ResultTier = "top" | "good" | "keep-going";
export function resultTier(score: number, total: number): ResultTier {
  const p = total ? (score / total) * 100 : 0;
  return p > 90 ? "top" : p > 50 ? "good" : "keep-going";
}
export const TIER_EXPRESSION: Record<ResultTier, { avatar: Expression; pet: Expression }> = {
  top: { avatar: "trophy", pet: "trophy" },
  good: { avatar: "encourage", pet: "encourage" },
  "keep-going": { avatar: "support", pet: "support" },
};
const TIER_MESSAGES: Record<ResultTier, string[]> = {
  top: ["Outstanding! You've nailed this one.", "Top score energy — brilliant work!", "Champion effort! Keep setting the bar high."],
  good: ["Great work — you're well on your way!", "Nice going! A little more practice and you'll hit the top.", "Good job! Review the ones you missed and you'll ace the next one."],
  "keep-going": ["Every expert started here. Review the answers and try again tomorrow.", "Don't give up — each mistake is something new you've learned.", "Good effort! Read the explanations and you'll do better next time."],
};
/** A stable message for a given result (same quiz → same message). */
export function tierMessage(tier: ResultTier, seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const list = TIER_MESSAGES[tier];
  return list[h % list.length];
}
