"use server";
import { avatarsFor } from "@/lib/characters";
import { MAX_BANNERS, MAX_BANNER_BYTES, sniffImage } from "@/server/banners";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { hashPassword, tempPassword } from "@/server/passwords";
import { ensureDailySets, regenerateDaily, type DailyKind } from "@/server/daily";
import type { ActionResult } from "@/components/ActionForm";

const avatarIdsFor = (g: "male" | "female") => avatarsFor(g).map((x) => x.id);

// Every action re-checks the admin session and only touches the admin's own school.
const ok = (message: string, secret?: string): ActionResult => ({ ok: true, message, secret });
const fail = (message: string): ActionResult => ({ ok: false, message });
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const LOGIN_RE = /^[A-Z0-9][A-Z0-9-]{2,19}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const grades = (fd: FormData) => [...new Set(fd.getAll("grades").map(Number).filter((g) => g >= 1 && g <= 12))].sort((a, b) => a - b);

async function admin() {
  return assertRole("admin");
}
async function ownUser(schoolId: string, id: string, role?: "teacher" | "student") {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const [u] = await sql`select id, role, login_id, name from app_users where id = ${id} and school_id = ${schoolId} ${role ? sql`and role = ${role}` : sql``}`;
  return u;
}

// ------------------------------------------------------------------ people
export async function createTeacher(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const name = str(fd, "name"), loginId = str(fd, "loginId").toUpperCase();
  if (name.length < 2) return fail("Enter the teacher's name.");
  if (!LOGIN_RE.test(loginId)) return fail("Staff ID: 3–20 letters, numbers or dashes, e.g. T-102.");
  const pw = tempPassword();
  const rows = await sql`insert into app_users (school_id, role, login_id, name, password_hash) values (${a.schoolId}, 'teacher', ${loginId}, ${name}, ${hashPassword(pw)}) on conflict (school_id, login_id) do nothing returning id`;
  if (!rows.length) return fail(`The ID ${loginId} is already used in this school.`);
  revalidatePath("/admin/teachers");
  return ok(`Teacher ${name} created. Staff ID ${loginId}, temporary password:`, pw);
}

export async function createStudent(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const name = str(fd, "name"), loginId = str(fd, "loginId").toUpperCase(), section = str(fd, "section").toUpperCase(), grade = Number(fd.get("grade"));
  const gender = str(fd, "gender");
  if (name.length < 2) return fail("Enter the student's name.");
  if (gender !== "male" && gender !== "female") return fail("Choose boy or girl — it decides which avatars the student can pick.");
  if (!LOGIN_RE.test(loginId)) return fail("Student ID: 3–20 letters, numbers or dashes, e.g. S7B-014.");
  if (!(grade >= 1 && grade <= 12)) return fail("Choose a class (1–12).");
  if (!/^[A-Z]{1,2}$/.test(section)) return fail("Section: one or two letters, e.g. A.");
  const pw = tempPassword();
  const rows = await sql`insert into app_users (school_id, role, login_id, name, password_hash, grade, section, gender) values (${a.schoolId}, 'student', ${loginId}, ${name}, ${hashPassword(pw)}, ${grade}, ${section}, ${gender}) on conflict (school_id, login_id) do nothing returning id`;
  if (!rows.length) return fail(`The ID ${loginId} is already used in this school.`);
  revalidatePath("/admin/students");
  return ok(`Student ${name} added to Class ${grade}-${section}. Student ID ${loginId}, temporary password:`, pw);
}

export async function updateStudentClass(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const u = await ownUser(a.schoolId, str(fd, "id"), "student");
  const grade = Number(fd.get("grade")), section = str(fd, "section").toUpperCase();
  if (!u) return fail("Student not found.");
  if (!(grade >= 1 && grade <= 12) || !/^[A-Z]{1,2}$/.test(section)) return fail("Check the class and section.");
  await sql`update app_users set grade = ${grade}, section = ${section}, updated_at = now() where id = ${u.id}`;
  revalidatePath("/admin/students");
  return ok(`Moved to Class ${grade}-${section}.`);
}

/** Change a student's gender (clears an avatar of the other gender so they pick again) or give back one avatar/pet change. */
export async function updateStudentCharacter(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const u = await ownUser(a.schoolId, str(fd, "id"), "student");
  if (!u) return fail("Student not found.");
  const what = str(fd, "what");
  if (what === "allow-change") {
    await sql`update app_users set avatar_changes = 0, pet_changes = 0, updated_at = now() where id = ${u.id}`;
    revalidatePath("/admin/students");
    return ok(`${u.name} can change their avatar and pet once more.`);
  }
  const gender = str(fd, "gender");
  if (gender !== "male" && gender !== "female") return fail("Choose boy or girl.");
  await sql`update app_users set gender = ${gender},
    avatar_id = case when avatar_id = any(${avatarIdsFor(gender === "male" ? "female" : "male")}) then null else avatar_id end,
    updated_at = now() where id = ${u.id}`;
  revalidatePath("/admin/students");
  return ok(`Saved. ${u.name} sees ${gender === "male" ? "boy" : "girl"} avatars.`);
}

export async function resetPassword(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const u = await ownUser(a.schoolId, str(fd, "id"));
  if (!u) return fail("User not found.");
  const pw = tempPassword();
  await sql`update app_users set password_hash = ${hashPassword(pw)}, updated_at = now() where id = ${u.id}`;
  return ok(`New temporary password for ${u.name}:`, pw);
}

export async function setActive(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const u = await ownUser(a.schoolId, str(fd, "id"));
  if (!u) return fail("User not found.");
  if (u.id === a.id) return fail("You can't turn off your own account.");
  const active = str(fd, "active") === "true";
  await sql`update app_users set active = ${active}, updated_at = now() where id = ${u.id}`;
  revalidatePath("/admin/teachers");
  revalidatePath("/admin/students");
  return ok(active ? `${u.name} can sign in again.` : `${u.name} can no longer sign in.`);
}

export async function saveAssignments(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const t = await ownUser(a.schoolId, str(fd, "id"), "teacher");
  if (!t) return fail("Teacher not found.");
  const pairs = fd.getAll("assign").map(String).map((v) => v.split("|")).filter(([s, g]) => /^[0-9a-f-]{36}$/i.test(s) && Number(g) >= 1);
  const subjects = await sql`select id, grades from subjects where school_id = ${a.schoolId}`;
  const valid = pairs.filter(([s, g]) => subjects.some((x) => x.id === s && (x.grades as number[]).includes(Number(g))));
  await sql.begin(async (tx) => {
    await tx`delete from teacher_assignments where teacher_id = ${t.id}`;
    for (const [s, g] of valid) await tx`insert into teacher_assignments (teacher_id, subject_id, grade) values (${t.id}, ${s}, ${Number(g)})`;
  });
  revalidatePath(`/admin/teachers/${t.id}`);
  revalidatePath("/admin/teachers");
  return ok(`${t.name} can now access ${valid.length} class subject${valid.length === 1 ? "" : "s"}.`);
}

// ------------------------------------------------------------------ subjects
export async function createSubject(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const name = str(fd, "name"), g = grades(fd);
  if (name.length < 2 || name.length > 40) return fail("Subject name: 2–40 characters.");
  if (!g.length) return fail("Tick at least one class.");
  const rows = await sql`insert into subjects (school_id, name, grades) values (${a.schoolId}, ${name}, ${g}) on conflict (school_id, name) do nothing returning id`;
  if (!rows.length) return fail(`${name} already exists.`);
  revalidatePath("/admin/subjects");
  return ok(`${name} added for Class ${g.join(", ")}.`);
}

export async function updateSubjectGrades(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const id = str(fd, "id"), g = grades(fd);
  if (!g.length) return fail("Tick at least one class.");
  const rows = await sql`update subjects set grades = ${g} where id = ${id} and school_id = ${a.schoolId} returning name`;
  if (!rows.length) return fail("Subject not found.");
  await sql`delete from teacher_assignments where subject_id = ${id} and not (grade = any(${g}))`;
  revalidatePath("/admin/subjects");
  return ok(`${rows[0].name}: Class ${g.join(", ")}.`);
}

export async function deleteSubject(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const id = str(fd, "id");
  const [use] = await sql`select (select count(*) from bank_questions where subject_id = ${id})::int as bank, (select count(*) from quiz_sets where subject_id = ${id})::int as quizzes`;
  if (use.bank || use.quizzes) return fail(`This subject has ${use.bank} bank questions and ${use.quizzes} quizzes. Remove them first.`);
  const rows = await sql`delete from subjects where id = ${id} and school_id = ${a.schoolId} returning name`;
  revalidatePath("/admin/subjects");
  return rows.length ? ok(`${rows[0].name} deleted.`) : fail("Subject not found.");
}

// ------------------------------------------------------------------ daily AI sets
export async function regenerateSet(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await admin();
  const grade = Number(fd.get("grade")), date = str(fd, "date"), kind = str(fd, "kind") as DailyKind;
  if (!(grade >= 1 && grade <= 12) || !DATE_RE.test(date) || !["aptitude", "current-affairs"].includes(kind)) return fail("Bad request.");
  await regenerateDaily(grade, date, kind);
  revalidatePath("/admin/daily");
  revalidatePath("/admin");
  const [r] = await sql`select status, source, version, meta from quiz_sets where school_id is null and grade = ${grade} and date = ${date} and kind = ${kind}`;
  return r?.status === "published" ? ok(`Class ${grade} ${kind} regenerated — now version ${r.version} (${r.source === "template" ? "rule-based generator" : "AI"}).`) : fail(`Class ${grade} ${kind}: ${r?.status ?? "missing"} — ${r?.meta?.error ?? r?.meta?.reason ?? ""}`);
}

export async function generateGrade(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await admin();
  const grade = Number(fd.get("grade")), date = str(fd, "date");
  if (!(grade >= 1 && grade <= 12) || !DATE_RE.test(date)) return fail("Bad request.");
  await ensureDailySets(grade, date);
  revalidatePath("/admin/daily");
  revalidatePath("/admin");
  return ok(`Class ${grade} sets for ${date} are ready.`);
}

// ------------------------------------------------------------------ school updates
export async function createNotice(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const title = str(fd, "title"), body = str(fd, "body"), kind = str(fd, "kind"), date = str(fd, "date"), g = grades(fd);
  if (!title || !body || !DATE_RE.test(date) || !["announcement", "exam", "result"].includes(kind)) return fail("Fill in the type, date, title and message.");
  const href = str(fd, "linkHref");
  if (href && !href.startsWith("/")) return fail("Links must be app paths starting with /, e.g. /updates/calendar.");
  await sql`insert into notices (school_id, kind, title, body, date, link_href, link_label, grades) values (${a.schoolId}, ${kind}, ${title}, ${body}, ${date}, ${href || null}, ${str(fd, "linkLabel") || null}, ${g.length ? g : null})`;
  revalidatePath("/admin/updates");
  return ok("Notice published. Students see it under the bell.");
}
export async function createEvent(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const title = str(fd, "title"), date = str(fd, "date"), venue = str(fd, "venue"), g = grades(fd);
  if (!title || !venue || !DATE_RE.test(date)) return fail("Fill in the title, date and venue.");
  await sql`insert into school_events (school_id, title, date, time, venue, summary, details, banner, grades) values (${a.schoolId}, ${title}, ${date}, ${str(fd, "time") || null}, ${venue}, ${str(fd, "summary")}, ${str(fd, "details")}, ${str(fd, "banner") === "science-fair" ? "science-fair" : null}, ${g.length ? g : null})`;
  revalidatePath("/admin/updates");
  return ok("Event added.");
}
export async function createExam(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const subject = str(fd, "subject"), date = str(fd, "date"), grade = Number(fd.get("grade"));
  if (!subject || !DATE_RE.test(date) || !(grade >= 1 && grade <= 12)) return fail("Fill in the class, subject and date.");
  await sql`insert into exams (school_id, grade, subject, date, time, note) values (${a.schoolId}, ${grade}, ${subject}, ${date}, ${str(fd, "time") || null}, ${str(fd, "note") || null})`;
  revalidatePath("/admin/updates");
  return ok("Exam added to the calendar.");
}
export async function deleteUpdate(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const id = str(fd, "id"), table = str(fd, "table");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Bad request.");
  const rows =
    table === "notices" ? await sql`delete from notices where id = ${id} and school_id = ${a.schoolId} returning id`
    : table === "events" ? await sql`delete from school_events where id = ${id} and school_id = ${a.schoolId} returning id`
    : table === "exams" ? await sql`delete from exams where id = ${id} and school_id = ${a.schoolId} returning id`
    : [];
  revalidatePath("/admin/updates");
  return rows.length ? ok("Deleted.") : fail("Not found.");
}

// ---------------------------------------------------------------- school banners
export async function uploadBanner(fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const title = str(fd, "title"), href = str(fd, "linkHref"), endsOn = str(fd, "endsOn"), g = grades(fd);
  const file = fd.get("image");
  if (!title) return fail("Give the banner a short title (students' screen readers read it out).");
  if (!(file instanceof File) || file.size === 0) return fail("Choose an image.");
  if (file.size > MAX_BANNER_BYTES) return fail("That image is too large even after shrinking. Try a smaller picture.");
  if (href && !href.startsWith("/")) return fail("Links must be app paths starting with /, e.g. /updates/events.");
  if (endsOn && !DATE_RE.test(endsOn)) return fail("Check the end date.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) return fail("Use a JPG, PNG or WebP image.");
  const [{ n }] = await sql`select count(*)::int as n from school_banners where school_id = ${a.schoolId}`;
  if (n >= MAX_BANNERS) return fail(`You can have up to ${MAX_BANNERS} banners. Delete an old one first.`);
  await sql`insert into school_banners (school_id, title, link_href, grades, ends_on, mime, image)
    values (${a.schoolId}, ${title}, ${href || null}, ${g.length ? g : null}, ${endsOn || null}, ${mime}, ${Buffer.from(bytes)})`;
  revalidatePath("/admin/banners");
  revalidatePath("/home");
  return ok("Banner published. Students see it on Home.");
}

export async function deleteBanner(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const a = await admin();
  const id = str(fd, "id");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Banner not found.");
  await sql`delete from school_banners where id = ${id} and school_id = ${a.schoolId}`;
  revalidatePath("/admin/banners");
  revalidatePath("/home");
  return ok("Banner removed.");
}
