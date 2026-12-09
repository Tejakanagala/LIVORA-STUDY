import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// scrypt password hashing (node:crypto, no native deps).
const N = 16384, R = 8, P = 1, KEYLEN = 32;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEYLEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const got = scryptSync(password, Buffer.from(salt, "base64url"), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/** Readable temporary password, e.g. "maple-42-river". */
export function tempPassword(): string {
  const words = ["maple", "river", "comet", "lotus", "falcon", "cedar", "orbit", "pebble", "sunny", "tiger", "violet", "meadow"];
  const b = randomBytes(3);
  return `${words[b[0] % words.length]}-${10 + (b[1] % 90)}-${words[b[2] % words.length]}`;
}
