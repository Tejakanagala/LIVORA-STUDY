import { describe, expect, it } from "vitest";
import { toJsonSchema } from "@/server/ai/claude";

describe("Claude schema conversion", () => {
  it("lowercases OpenAPI-style types recursively and keeps required/description", () => {
    const s = { type: "OBJECT", properties: { q: { type: "ARRAY", items: { type: "STRING" } }, n: { type: "INTEGER", description: "d" } }, required: ["q"] };
    expect(toJsonSchema(s)).toEqual({ type: "object", properties: { q: { type: "array", items: { type: "string" } }, n: { type: "integer", description: "d" } }, required: ["q"] });
  });
});
