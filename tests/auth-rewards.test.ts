import { describe, expect, it } from "vitest";
import { createSessionValue, readSessionValue } from "@/lib/auth";
import { hashPassword, tempPassword, verifyPassword } from "@/server/passwords";
import { newBadgesFor } from "@/lib/rewards";
import type { SubmittedAttempt } from "@/lib/records";

describe("session cookie", () => {
  it("round-trips a signed user id and rejects tampering or expiry", () => {
    const id = "6f1d2c3b-1111-4222-8333-944455556666";
    const v = createSessionValue(id);
    expect(readSessionValue(v)).toBe(id);
    const [payload, sig] = v.split(".");
    const forged = Buffer.from(JSON.stringify({ uid: "6f1d2c3b-0000-4222-8333-944455556666", exp: Date.now() + 1e6 })).toString("base64url");
    expect(readSessionValue(`${forged}.${sig}`)).toBeNull();
    expect(readSessionValue(`${payload}.${sig[0] === "x" ? "y" : "x"}${sig.slice(1)}`)).toBeNull(); // always a different first character
    expect(readSessionValue(createSessionValue(id, Date.now() - 31 * 86_400_000))).toBeNull();
    expect(readSessionValue(undefined)).toBeNull();
  });
});

describe("passwords", () => {
  it("hashes with a salt and verifies", () => {
    const h = hashPassword("learn123");
    expect(h).toMatch(/^scrypt\$/);
    expect(hashPassword("learn123")).not.toBe(h);
    expect(verifyPassword("learn123", h)).toBe(true);
    expect(verifyPassword("Learn123", h)).toBe(false);
    expect(tempPassword()).toMatch(/^[a-z]+-\d{2}-[a-z]+$/);
  });
});

describe("badges", () => {
  const base = { studentId: "s", version: 1, date: "2026-12-08", items: [], gradedAt: "", submittedAt: "" };
  it("needs a review, and grants each badge once", () => {
    const a = { ...base, quizId: "q", kind: "aptitude", score: 5, total: 5 } as SubmittedAttempt;
    expect(newBadgesFor(a, [])).toEqual([]);
    const r = { ...a, reviewedAt: "now" };
    expect(newBadgesFor(r, []).map((b) => b.id)).toEqual(["badge-first-aptitude", "badge-perfect-five"]);
    expect(newBadgesFor(r, ["badge-first-aptitude", "badge-perfect-five"])).toEqual([]);
    expect(newBadgesFor({ ...r, score: 0 }, []).map((b) => b.id)).toEqual(["badge-first-aptitude"]); // regardless of score
  });
});

