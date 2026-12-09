import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openai, openaiModels, resetOpenAIMemo, DEFAULT_OPENAI_MODELS } from "@/server/ai/openai";

const msg = (text: string, extra: object[] = [], annotations: object[] = []) =>
  new Response(JSON.stringify({ status: "completed", output: [...extra, { type: "message", content: [{ type: "output_text", text, annotations }] }] }), { status: 200 });
const err = (status: number, code: string, message: string) => new Response(JSON.stringify({ error: { code, message } }), { status });

describe("OpenAI client", () => {
  const bodies: Record<string, unknown>[] = [];
  beforeEach(() => {
    resetOpenAIMemo();
    bodies.length = 0;
    process.env.OPENAI_API_KEY = "k";
    process.env.OPENAI_BASE_URL = "http://fake/v1";
    process.env.OPENAI_MODEL = "gone-model, good-model";
  });
  afterEach(() => vi.unstubAllGlobals());

  it("defaults to a model list", () => {
    process.env.OPENAI_MODEL = "";
    expect(openaiModels()).toEqual(DEFAULT_OPENAI_MODELS);
  });

  it("uses the Responses API, skips a missing model, never sends temperature", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      urls.push(url);
      const b = JSON.parse(String(init.body));
      bodies.push(b);
      expect((init.headers as Record<string, string>).authorization).toBe("Bearer k");
      if (b.model === "gone-model") return err(404, "model_not_found", "The model `gone-model` does not exist or you do not have access to it.");
      return msg("hi");
    });
    const r = await openai({ system: "be nice", prompt: "hello", temperature: 0.5 });
    expect(r).toMatchObject({ text: "hi", model: "good-model" });
    expect(urls[0]).toBe("http://fake/v1/responses");
    expect(bodies[1]).toMatchObject({ model: "good-model", instructions: "be nice", input: "hello" });
    expect("temperature" in bodies[1]).toBe(false);
  });

  it("wraps array schemas in { items } and unwraps the answer", async () => {
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return msg(JSON.stringify({ items: [{ a: 1 }, { a: 2 }] }));
    });
    process.env.OPENAI_MODEL = "good-model";
    const r = await openai({ system: "s", prompt: "p", schema: { type: "ARRAY", items: { type: "OBJECT", properties: { a: { type: "INTEGER" } } } } });
    expect(JSON.parse(r.text)).toEqual([{ a: 1 }, { a: 2 }]);
    const fmt = (bodies[0].text as { format: { type: string; schema: { type: string; properties: { items: { type: string } } } } }).format;
    expect(fmt.type).toBe("json_schema");
    expect(fmt.schema.type).toBe("object");
    expect(fmt.schema.properties.items.type).toBe("array");
  });

  it("collects web sources from citations and the search call", async () => {
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      const b = JSON.parse(String(init.body));
      expect(b.tools).toEqual([{ type: "web_search" }]);
      return msg("facts", [{ type: "web_search_call", action: { sources: [{ url: "https://b.example" }, { url: "https://a.example" }] } }], [{ type: "url_citation", url: "https://a.example", title: "A" }]);
    });
    process.env.OPENAI_MODEL = "good-model";
    const r = await openai({ system: "s", prompt: "p", search: true });
    expect(r.sources).toEqual([{ title: "A", url: "https://a.example" }, { title: "", url: "https://b.example" }]);
  });

  it("explains a bad key without trying other models", async () => {
    let n = 0;
    vi.stubGlobal("fetch", async () => (n++, err(401, "invalid_api_key", "Incorrect API key provided")));
    await expect(openai({ system: "s", prompt: "p" })).rejects.toThrow(/401.*invalid_api_key/);
    expect(n).toBe(1);
  });
});
