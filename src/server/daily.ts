import "server-only";
import { after } from "next/server";
import { sql } from "./db";
import { aiConfigured, aiModel } from "./ai/provider";
import { generateAptitudeAi, generateCurrentAffairsAi } from "./ai/generate";
import { templateAptitudeSet } from "@/lib/aptitude-templates";
import type { QuizSet } from "@/content/types";
import { demoCurrentAffairs } from "@/content/demo-current-affairs"; // TEMPORARY DEMO BANK

// Fully automatic daily sets: for every grade, each day gets
//   • Aptitude — Q1–Q5 rule structure with a short lesson. AI (Gemini or Claude) when a key is
//     set; otherwise (or if the AI draft fails validation) the rule-following
//     template generator.
//   • Current Affairs — a grounded news lesson + 5 questions from the AI with web search
//     Google Search. Never invented: with no key or no verifiable sources it is
//     marked "unavailable" for that day.
// Generation is claimed with a row insert so concurrent requests never double-generate.

export type DailyKind = "aptitude" | "current-affairs";
const STALE_MS = 10 * 60_000;

export function todayIn(tz = process.env.SCHOOL_TIMEZONE || "Asia/Kolkata", d = new Date()) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const prevDay = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

const inflight = new Map<string, Promise<void>>();

/** Make sure today's Aptitude and Current Affairs exist for a grade (no-op if already done). */
export async function ensureDailySets(grade: number, date = todayIn()) {
  for (const kind of ["aptitude", "current-affairs"] as DailyKind[]) await ensureOne(grade, date, kind);
}

/** Fire-and-forget after the response, so pages never wait on the AI. */
export function ensureDailySetsSoon(grade: number) {
  if (!grade || process.env.DAILY_AUTOGEN === "0") return;
  try {
    after(() => ensureDailySets(grade).catch((e) => console.error("[daily]", e)));
  } catch {
    void ensureDailySets(grade).catch((e) => console.error("[daily]", e));
  }
}

/** True while today's sets for a grade are missing or still being generated. */
export async function dailyPreparing(grade: number, date = todayIn()) {
  const rows = await sql`select kind, status from quiz_sets where school_id is null and grade = ${grade} and date = ${date} and kind in ('aptitude','current-affairs')`;
  return rows.length < 2 || rows.some((r) => r.status === "generating");
}

async function ensureOne(grade: number, date: string, kind: DailyKind, force = false): Promise<void> {
  const key = `${grade}|${date}|${kind}`;
  const running = inflight.get(key);
  if (running) return running;
  const job = (async () => {
    const id = `g${grade}-${date}-${kind}`;
    const claimed = await sql`
      insert into quiz_sets (id, version, school_id, grade, date, kind, title, status, source)
      values (${id}, 1, null, ${grade}, ${date}, ${kind}, '', 'generating', 'ai')
      on conflict do nothing returning id`;
    if (!claimed.length) {
      // Take over only when forced (admin regenerate) or a previous run went stale.
      // The condition is evaluated in the database, so two requests can't both win.
      const took = force
        ? await sql`update quiz_sets set status = 'generating', updated_at = now() where id = ${id} and (status <> 'generating' or updated_at < now() - make_interval(secs => ${STALE_MS / 1000})) returning id`
        : await sql`update quiz_sets set status = 'generating', updated_at = now() where id = ${id} and status = 'generating' and updated_at < now() - make_interval(secs => ${STALE_MS / 1000}) returning id`;
      if (!took.length) return;
    }
    await generateInto(id, grade, date, kind);
  })().finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

async function loadSet(id: string): Promise<QuizSet | undefined> {
  const [r] = await sql`select * from quiz_sets where id = ${id} and status = 'published'`;
  if (!r) return undefined;
  return { id: r.id, version: r.version, grade: r.grade, date: String(r.date).slice(0, 10), kind: r.kind, title: r.title, intro: r.intro, questions: r.questions, status: "approved" };
}

async function generateInto(id: string, grade: number, date: string, kind: DailyKind) {
  const started = Date.now();
  const save = async (set: QuizSet | null, status: "published" | "unavailable" | "failed", source: "ai" | "template"|"seed", meta: Record<string, unknown>) => {
    await sql`
      update quiz_sets set
        version = case when status = 'generating' and questions <> '[]'::jsonb then version + 1 else version end,
        title = ${set?.title ?? ""}, intro = ${set ? sql.json(set.intro as never) : null},
        questions = ${sql.json((set?.questions ?? []) as never)}, status = ${status}, source = ${source},
        meta = ${sql.json({ ...meta, ms: Date.now() - started, at: new Date().toISOString() } as never)}, updated_at = now()
      where id = ${id}`;
  };

  if (kind === "aptitude") {
    const previous = await loadSet(`g${grade}-${prevDay(date)}-aptitude`);
    if (aiConfigured()) {
      try {
        const { set, model } = await generateAptitudeAi(grade, date, previous);
        return save(set, "published", "ai", { model, validated: true });
      } catch (e) {
        const set = templateAptitudeSet(grade, date);
        return save(set, "published", "template", { model: aiModel(), aiError: e instanceof Error ? e.message : String(e), fallback: "template" });
      }
    }
    return save(templateAptitudeSet(grade, date), "published", "template", { note: "No AI key — rule-based template generator used" });
  }

  // Current Affairs
    // ---- TEMPORARY DEMO BANK: prepared PIB lessons instead of AI (CA_DEMO_BANK=on). To remove: delete this block,
  // ---- the import of demoCurrentAffairs above, and src/content/demo-current-affairs.ts.
  if (process.env.CA_DEMO_BANK === "on") {
    const used = await sql`select title from quiz_sets where kind = 'current-affairs' and grade = ${grade} and school_id is null and title <> '' and id <> ${id} and date >= ${date}::date - 6 order by date desc`;
    const [current] = await sql`select title, meta from quiz_sets where id = ${id}`;
    const shownToday: string[] = current?.meta?.demoShown ?? []; // every lesson this set has shown today, oldest first
    const demo = demoCurrentAffairs(grade, date, [...[...shownToday].reverse(), ...used.map((r) => r.title)], current?.title || null);
    if (demo) {
      const intro = demo.intro as { source: { name: string; url: string } };
      return save(demo, "published", "seed", { demoBank: true, validated: true, demoShown: [...shownToday, demo.title].slice(-10), sources: [{ title: intro.source.name, url: intro.source.url }] });
    }
  }
  // ---- end TEMPORARY DEMO BANK
  if (!aiConfigured()) return save(null, "unavailable", "ai", { reason: "Current Affairs needs an AI key (Gemini or Claude, with web search) so news is real and sourced." });
  try {
    const recent = await sql`select title from quiz_sets where kind = 'current-affairs' and grade = ${grade} and status = 'published' and date >= ${prevDay(prevDay(prevDay(date)))}::date order by date desc limit 5`;
    const { set, model, sources } = await generateCurrentAffairsAi(grade, date, recent.map((r) => r.title));
    return save(set, "published", "ai", { model, sources, validated: true });
  } catch (e) {
    return save(null, "failed", "ai", { model: aiModel(), error: e instanceof Error ? e.message : String(e) });
  }
}

/** Admin: generate again (new version). Students who already submitted keep their results. */
export async function regenerateDaily(grade: number, date: string, kind: DailyKind) {
  await ensureOne(grade, date, kind, true);
}

/** Grades that have active students (used by the scheduled job). */
export async function activeGrades(): Promise<number[]> {
  const rows = await sql`select distinct grade from app_users where role = 'student' and active and grade is not null order by grade`;
  return rows.map((r) => r.grade as number);
}
