import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/server/db";
import type { SessionStudent, StudentCharacter } from "@/content/school/types";

/** After the first pick, a student may change avatar (and pet) this many times. */
export const MAX_CHARACTER_CHANGES = 1;

// Signed, httpOnly session cookie holding only the user's id. Every request
// re-reads the user from the database, so deactivating an account or changing
// a teacher's assignments takes effect immediately.
export const SESSION_COOKIE = "livora_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s && process.env.NODE_ENV === "production" && process.env.LIVORA_DEMO !== "1")
    throw new Error("AUTH_SECRET must be set in production");
  return s || "livora-demo-secret-change-me";
}
const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export type Role = "admin" | "teacher" | "student";
export interface SessionUser {
  id: string;
  role: Role;
  schoolId: string;
  schoolCode: string;
  schoolName: string;
  loginId: string;
  name: string;
  firstName: string;
  grade: number | null;
  section: string | null;
  character: StudentCharacter;
}

export function createSessionValue(userId: string, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: now + MAX_AGE * 1000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** Verify the cookie's signature and expiry; returns the user id or null. */
export function readSessionValue(value: string | undefined): string | null {
  if (!value) return null;
  const [payload, sig] = value.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { uid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { uid: string; exp: number };
    if (typeof uid !== "string" || typeof exp !== "number" || exp < Date.now()) return null;
    return uid;
  } catch {
    return null;
  }
}

const firstName = (name: string) => name.replace(/^(Mr|Mrs|Ms|Dr)\.?\s+/i, "").split(/\s+/)[0] || name;

export const loadUser = cache(async (id: string): Promise<SessionUser | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await sql`
    select u.id, u.role, u.login_id, u.name, u.grade, u.section, u.active, u.gender, u.avatar_id, u.pet_id, u.avatar_changes, u.pet_changes, s.id as school_id, s.code, s.name as school_name
    from app_users u join schools s on s.id = u.school_id where u.id = ${id}`;
  const r = rows[0];
  if (!r || !r.active) return null;
  return {
    id: r.id, role: r.role, schoolId: r.school_id, schoolCode: r.code, schoolName: r.school_name,
    loginId: r.login_id, name: r.name, firstName: firstName(r.name), grade: r.grade, section: r.section,
    character: {
      gender: r.gender ?? null, avatarId: r.avatar_id ?? null, petId: r.pet_id ?? null,
      avatarChangesLeft: Math.max(0, MAX_CHARACTER_CHANGES - r.avatar_changes), petChangesLeft: Math.max(0, MAX_CHARACTER_CHANGES - r.pet_changes),
    },
  };
});

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const uid = readSessionValue(store.get(SESSION_COOKIE)?.value);
  return uid ? loadUser(uid) : null;
});

export function toStudent(u: SessionUser): SessionStudent {
  return {
    studentId: u.loginId,
    name: u.name,
    firstName: u.firstName,
    schoolCode: u.schoolCode,
    schoolName: u.schoolName,
    grade: u.grade ?? 0,
    section: u.section ?? "",
    classId: `${u.schoolCode}:${u.grade}-${u.section}`,
    character: u.character,
  };
}

/** The signed-in student, or null (teachers and admins are not students). */
export async function getSession(): Promise<SessionStudent | null> {
  const u = await getSessionUser();
  return u && u.role === "student" ? toStudent(u) : null;
}

export const homeFor = (role: Role) => (role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/home");

/** Page/layout guard: the signed-in user with this role, or a redirect. */
export async function requireRole(role: Role): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) redirect("/login");
  if (u.role !== role) redirect(homeFor(u.role));
  return u;
}

/** Server-action guard: throws instead of redirecting. */
export async function assertRole(role: Role): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u || u.role !== role) throw new Error("Not allowed");
  return u;
}

export const sessionCookieOptions = (https: boolean) => ({
  secure: https,
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE,
});
