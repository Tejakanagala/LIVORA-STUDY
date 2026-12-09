import { vi } from "vitest";
vi.mock("@/server/db", () => ({ sql: () => { throw new Error("db not available in unit tests"); } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("server-only", () => ({}));
