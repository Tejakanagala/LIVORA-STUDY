import { describe, expect, it } from "vitest";
import { AVATARS, EXPRESSIONS, PETS, TIER_EXPRESSION, avatarArt, avatarsFor, petArt, resultTier, tierMessage } from "@/lib/characters";
import { EXPR_SIZES } from "@/lib/expression-sizes";
import { alias } from "@/server/leaderboard";
import { setupProblem } from "@/server/setup-errors";
import { existsSync } from "node:fs";
import path from "node:path";

describe("characters", () => {
  it("has every expression for every avatar and pet, on disk and in the size map", () => {
    for (const e of EXPRESSIONS)
      for (const c of [...AVATARS, ...PETS]) {
        expect(EXPR_SIZES[`${e}/${c.id}`], `${e}/${c.id}`).toBeDefined();
        expect(existsSync(path.join("public", "characters", "expr", e, `${c.id}.webp`))).toBe(true);
      }
    expect(avatarArt("avatar-03", "puzzle").src).toBe("/characters/expr/puzzle/avatar-03.webp");
    expect(petArt("owl", "read").src).toBe("/characters/expr/read/owl.webp");
  });

  it("boys only see boy avatars and girls only see girl avatars", () => {
    expect(avatarsFor("male").map((a) => a.id)).toEqual(["avatar-01", "avatar-02", "avatar-03", "avatar-04"]);
    expect(avatarsFor("female").map((a) => a.id)).toEqual(["avatar-05", "avatar-06", "avatar-07", "avatar-08"]);
  });

  it("result tiers: above 90% trophy, above 50% to 90% thumbs up, 50% and below supportive", () => {
    expect(resultTier(5, 5)).toBe("top");
    expect(resultTier(19, 20)).toBe("top"); // 95%
    expect(resultTier(9, 10)).toBe("good"); // exactly 90%
    expect(resultTier(3, 5)).toBe("good"); // 60%
    expect(resultTier(51, 100)).toBe("good");
    expect(resultTier(50, 100)).toBe("keep-going"); // exactly 50%
    expect(resultTier(0, 5)).toBe("keep-going");
    expect(TIER_EXPRESSION.top.avatar).toBe("trophy");
    expect(TIER_EXPRESSION.good.avatar).toBe("encourage");
    expect(TIER_EXPRESSION["keep-going"].avatar).toBe("support");
    expect(tierMessage("good", "q1")).toBe(tierMessage("good", "q1")); // stable per quiz
  });
});

describe("leaderboard alias", () => {
  it("shows first name and last initial only", () => {
    expect(alias("Aarav Mehta")).toBe("Aarav M.");
    expect(alias("Sara")).toBe("Sara");
    expect(alias("  Meera  K  Pillai ")).toBe("Meera P.");
  });
});

describe("setup errors", () => {
  it("explains Supabase's tenant/user error even though it arrives as ENOTFOUND", () => {
    process.env.DATABASE_URL = "postgresql://postgres.abc:pw@aws-0-ap-south-1.pooler.supabase.com:6543/postgres";
    const msg = setupProblem({ code: "ENOTFOUND", message: "(ENOTFOUND) tenant/user postgres.abc not found" });
    expect(msg).toMatch(/copy the whole string/i);
    expect(setupProblem({ message: "Tenant or user not found" })).toMatch(/pooler/);
  });
});
