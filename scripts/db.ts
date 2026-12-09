/**
 * Database tasks for Livora Study (Supabase / Postgres).
 *   npm run db:migrate   apply supabase/migrations/*.sql in order (tracked)
 *   npm run db:seed      demo school, admin, teacher, students, subjects, content, updates
 *   npm run db:reset     drop all Livora tables, then migrate + seed (local/dev only)
 * Reads DATABASE_URL from the environment (or .env.local).
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { GRADE8_SETS } from "../src/content/grade8/days";
import { hashPassword } from "../src/server/passwords";

function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}
loadEnv();
const url = process.env.DATABASE_URL ?? "";
const local = /localhost|127\.0\.0\.1/.test(url);
const sql = postgres(url || "postgres://user@missing-database-url.invalid/none", { prepare: false, ssl: local || process.env.DATABASE_SSL === "disable" ? false : "require", onnotice: () => {} });

export async function migrate() {
  await sql`create table if not exists livora_migrations (name text primary key, applied_at timestamptz default now())`;
  const dir = path.join(process.cwd(), "supabase", "migrations");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    const done = await sql`select 1 from livora_migrations where name = ${f}`;
    if (done.length) continue;
    await sql.begin(async (tx) => {
      await tx.unsafe(readFileSync(path.join(dir, f), "utf8"));
      await tx`insert into livora_migrations (name) values (${f})`;
    });
    console.log("applied", f);
  }
  console.log("migrations up to date");
}

export async function seed() {
  const [school] = await sql`
    insert into schools (code, name) values ('LIV-DEMO', 'Livora Demo School')
    on conflict (code) do update set name = excluded.name returning id`;
  const sid = school.id as string;
  type Look = { gender?: "male" | "female"; avatar?: string; pet?: string };
  const user = async (role: string, login: string, name: string, password: string, grade: number | null = null, section: string | null = null, look: Look = {}) => {
    const [u] = await sql`
      insert into app_users (school_id, role, login_id, name, password_hash, grade, section, gender, avatar_id, pet_id)
      values (${sid}, ${role}, ${login}, ${name}, ${hashPassword(password)}, ${grade}, ${section}, ${look.gender ?? null}, ${look.avatar ?? null}, ${look.pet ?? null})
      on conflict (school_id, login_id) do update set name = excluded.name,
        gender = coalesce(app_users.gender, excluded.gender),
        avatar_id = coalesce(app_users.avatar_id, excluded.avatar_id),
        pet_id = coalesce(app_users.pet_id, excluded.pet_id)
      returning id`;
    return u.id as string;
  };
  await user("admin", "ADMIN-01", "Priya Rao (Admin)", "admin123");
  const teacher = await user("teacher", "T-101", "Ms. Kavya Iyer", "teach123");
  // Aarav is the "new student": his gender is set by the school, he picks an avatar and pet on first sign-in.
  await user("student", "S8A-001", "Aarav Mehta", "learn123", 8, "A", { gender: "male" });
  await user("student", "S8A-002", "Diya Nair", "learn123", 8, "A", { gender: "female", avatar: "avatar-05", pet: "owl" });
  // Classmates for the Class 8 leaderboard (they can sign in too, password learn123).
  const classmates: [string, string, string, Look][] = [
    ["S8A-003", "Kabir Shah", "A", { gender: "male", avatar: "avatar-04", pet: "red-panda" }],
    ["S8A-004", "Ananya Iyer", "A", { gender: "female", avatar: "avatar-07", pet: "bunny" }],
    ["S8A-005", "Sara Khan", "A", { gender: "female", avatar: "avatar-08", pet: "gecko" }],
    ["S8B-001", "Rohan Das", "B", { gender: "male", avatar: "avatar-02", pet: "turtle" }],
    ["S8B-002", "Meera Pillai", "B", { gender: "female", avatar: "avatar-06", pet: "owl" }],
    ["S8B-003", "Ishaan Gupta", "B", { gender: "male", avatar: "avatar-03", pet: "gecko" }],
  ];
  const mates: string[] = [];
  for (const [login, name, section, look] of classmates) mates.push(await user("student", login, name, "learn123", 8, section, look));
  // A Class 9 student: never appears on the Class 8 leaderboard.
  const g9 = await user("student", "S9A-001", "Vikram Rao", "learn123", 9, "A", { gender: "male", avatar: "avatar-01", pet: "turtle" });

  const subjects: [string, number[]][] = [
    ["Mathematics", [6, 7, 8, 9, 10]],
    ["Science", [6, 7, 8, 9, 10]],
    ["English", [6, 7, 8, 9, 10]],
    ["Social Studies", [6, 7, 8, 9, 10]],
  ];
  const ids: Record<string, string> = {};
  for (const [name, grades] of subjects) {
    const [s] = await sql`
      insert into subjects (school_id, name, grades) values (${sid}, ${name}, ${grades})
      on conflict (school_id, name) do update set grades = excluded.grades returning id`;
    ids[name] = s.id;
  }
  await sql`insert into teacher_assignments (teacher_id, subject_id, grade) values (${teacher}, ${ids.Mathematics}, 8), (${teacher}, ${ids.Science}, 8) on conflict do nothing`;

  // Existing reviewed Grade 8 content becomes the first published daily sets.
  for (const s of GRADE8_SETS) {
    await sql`
      insert into quiz_sets (id, version, school_id, grade, date, kind, title, intro, questions, status, source, meta)
      values (${s.id}, ${s.version}, null, ${s.grade}, ${s.date}, ${s.kind}, ${s.title}, ${sql.json(s.intro as never)}, ${sql.json(s.questions as never)}, 'published', 'seed', ${sql.json({ note: "Seeded demo content" })})
      on conflict (id) do nothing`;
  }

  // Sample school updates.
  const has = await sql`select 1 from notices where school_id = ${sid} limit 1`;
  if (!has.length) {
    await sql`insert into school_events (school_id, title, date, time, venue, summary, details, banner) values
      (${sid}, 'Annual Science Fair', '2026-12-18', '9:30 AM – 1:00 PM', 'School Auditorium', 'Projects from Classes 6–10, judging at 11 AM.', ${"Students from Classes 6 to 10 will present working models and posters.\nTeams of up to three can register with their class teacher by 14 December.\nJudging starts at 11 AM. Parents are welcome from 10 AM."}, 'science-fair'),
      (${sid}, 'Parent–Teacher Meeting', '2026-12-19', '10:00 AM – 12:30 PM', 'Classroom 8-A', 'Term 2 progress discussion with class teachers.', ${"Class teachers will share Term Test 2 feedback.\nPlease bring the student diary."}, null)`;
    await sql`insert into exams (school_id, grade, subject, date, time, note) values
      (${sid}, 8, 'Mathematics', '2026-12-14', '9:30 – 11:00 AM', null),
      (${sid}, 8, 'Science', '2026-12-17', '9:30 – 11:00 AM', 'Moved from Wed, 16 Dec'),
      (${sid}, 8, 'English', '2026-12-21', '9:30 – 11:00 AM', null),
      (${sid}, 8, 'Hindi', '2026-12-22', null, null),
      (${sid}, 8, 'Social Studies', '2026-12-23', '9:30 – 11:00 AM', null)`;
    await sql`insert into notices (school_id, kind, title, body, date, link_href, link_label, grades) values
      (${sid}, 'exam', 'Science exam moved to Thu, 17 Dec', ${"The Class 8 Science exam has moved from Wednesday 16 December to Thursday 17 December.\nTiming (9:30 – 11:00 AM) is unchanged."}, '2026-12-08', '/updates/calendar', 'View exam calendar', ${[8]}),
      (${sid}, 'result', 'Term Test 2 results are published', 'Your Term Test 2 marks are now available. Only you can see your own results.', '2026-12-05', '/updates/results/res-term-test-2', 'View results', ${[8]}),
      (${sid}, 'announcement', 'Science Fair registrations are open', ${"Register your team with your class teacher by 14 December.\nThe fair is on Friday 18 December in the School Auditorium."}, '2026-12-04', '/updates/events', 'Event details', null),
      (${sid}, 'announcement', 'Winter break: 24 Dec – 1 Jan', 'School will be closed from 24 December to 1 January. Classes resume on Monday 4 January.', '2026-12-02', null, null, null)`;
  }
  // Demo banners (only when the school has none).
  const hasBanner = await sql`select 1 from school_banners where school_id = ${sid} limit 1`;
  if (!hasBanner.length) {
    const asset = (f: string) => readFileSync(path.join(process.cwd(), "scripts", "seed-assets", f));
    await sql`insert into school_banners (school_id, title, link_href, grades, ends_on, sort, mime, image) values
      (${sid}, 'Annual Science Fair — Friday 18 December, School Auditorium. Register by 14 December.', '/updates/events', null, '2026-12-18', 0, 'image/jpeg', ${asset("banner-science-fair.jpg")}),
      (${sid}, 'Winter break from 24 December to 1 January. Classes resume Monday 4 January.', null, null, '2027-01-04', 1, 'image/jpeg', ${asset("banner-winter-break.jpg")})`;
  }

  // Demo leaderboard: this week's scores for the classmates (refreshed on every seed).
  await refreshDemoScores(sid, [...mates.map((id) => ({ id, grade: 8 })), { id: g9, grade: 9 }]);

  console.log("seeded demo school LIV-DEMO (admin ADMIN-01 / admin123, teacher T-101 / teach123, students S8A-001 & S8A-002 / learn123, plus classmates S8A-003…S8B-003)");
}

/** Replace the demo classmates' scores with scores for each day of the current week so far. */
export async function refreshDemoScores(sid: string, students: { id: string; grade: number }[]) {
  const tz = process.env.SCHOOL_TIMEZONE || "Asia/Kolkata";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
  const d0 = new Date(`${today}T00:00:00Z`);
  const monday = new Date(d0);
  monday.setUTCDate(d0.getUTCDate() - ((d0.getUTCDay() + 6) % 7));
  await sql`delete from quiz_scores where quiz_id like 'demo-%'`;
  for (const [i, s] of students.entries()) {
    for (let d = new Date(monday); d <= d0; d.setUTCDate(d.getUTCDate() + 1)) {
      const date = d.toISOString().slice(0, 10);
      for (const [k, kind] of ["aptitude", "current-affairs", "ncert"].entries()) {
        const n = (i * 7 + d.getUTCDate() * 3 + k * 5) % 11;
        if (n > 8) continue; // some days a set is skipped
        const score = 1 + (n % 5);
        await sql`insert into quiz_scores (student_id, quiz_id, version, school_id, grade, kind, quiz_date, score, total, submitted_at)
          values (${s.id}, ${`demo-${date}-${kind}`}, 1, ${sid}, ${s.grade}, ${kind}, ${date}, ${score}, 5, ${`${date}T17:00:00+05:30`})
          on conflict do nothing`;
      }
    }
  }
}

export async function reset() {
  if (!local && process.env.ALLOW_RESET !== "1") throw new Error("Refusing to reset a non-local database. Set ALLOW_RESET=1 if you really mean it.");
  await sql.unsafe(`drop table if exists quiz_scores, school_banners, exams, school_events, notices, quiz_sets, bank_questions, teacher_assignments, subjects, app_users, schools, livora_migrations cascade`);
  await migrate();
  await seed();
}

export const closeDb = () => sql.end({ timeout: 5 });

const isMain = /(^|[\\/])db\.ts$/.test(process.argv[1] ?? "");
if (isMain) {
  const cmd = process.argv[2];
  (async () => {
    if (!url) {
      console.error("DATABASE_URL is not set. Add it to .env.local, or use `npm run dev:local` for a built-in local database.");
      process.exitCode = 1;
      return;
    }
    try {
      if (cmd === "migrate") await migrate();
      else if (cmd === "seed") await seed();
      else if (cmd === "setup") { await migrate(); await seed(); }
      else if (cmd === "reset") await reset();
      else console.log("usage: tsx scripts/db.ts migrate|seed|setup|reset");
    } catch (e) {
      console.error(e instanceof Error ? e.message : e);
      process.exitCode = 1;
    } finally {
      await closeDb();
    }
  })();
}
