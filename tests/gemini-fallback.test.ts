import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gemini, geminiModelOrder, geminiModels, resetGeminiMemo, DEFAULT_GEMINI_MODELS } from "@/server/ai/gemini";

const ok = (text: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
const err = (status: number, message: string) => new Response(JSON.stringify({ error: { message } }), { status });
const modelOf = (url: string) => decodeURIComponent(url.match(/models\/([^:]+):/)![1]);

describe("Gemini model fallback", () => {
  const calls: string[] = [];
  beforeEach(() => {
    resetGeminiMemo();
    calls.length = 0;
    process.env.GEMINI_API_KEY = "k";
    process.env.GEMINI_BASE_URL = "http://fake";
    process.env.GEMINI_MODEL = "old-model, busy-model ,good-model";
  });
  afterEach(() => vi.unstubAllGlobals());

  it("reads a comma-separated list, with a sensible default", () => {
    expect(geminiModels()).toEqual(["old-model", "busy-model", "good-model"]);
    process.env.GEMINI_MODEL = "";
    expect(geminiModels()).toEqual(DEFAULT_GEMINI_MODELS);
  });

  it("skips a retired model (404) and an out-of-quota model (429), uses the next, and remembers", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      const m = modelOf(url);
      calls.push(m);
      if (m === "old-model") return err(404, "This model models/old-model is no longer available to new users.");
      if (m === "busy-model") return err(429, "You exceeded your current quota");
      return ok("hello");
    });
    const r = await gemini({ system: "s", prompt: "p" });
    expect(r).toMatchObject({ text: "hello", model: "good-model" });
    expect(calls).toEqual(["old-model", "busy-model", "good-model"]);
    // Next call goes straight to the model that worked.
    calls.length = 0;
    await gemini({ system: "s", prompt: "p" });
    expect(calls).toEqual(["good-model"]);
    expect(geminiModelOrder()).toEqual(["good-model", "busy-model"]); // old-model dropped; busy-model rests until its cooldown ends
    expect(geminiModelOrder(Date.now() + 11 * 60_000)).toEqual(["good-model", "busy-model"]);
  });

  it("says which models it tried when all fail", async () => {
    vi.stubGlobal("fetch", async () => err(429, "You exceeded your current quota"));
    await expect(gemini({ system: "s", prompt: "p" })).rejects.toThrow(/old-model → 429 out of quota; busy-model → 429 out of quota; good-model → 429 out of quota/);
  });

  it("does not hop models for a mistake in the request itself", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(modelOf(url));
      return err(400, "Invalid JSON payload received. Unknown name \"foo\"");
    });
    await expect(gemini({ system: "s", prompt: "p" })).rejects.toThrow(/400/);
    expect(calls).toEqual(["old-model"]);
  });
});
