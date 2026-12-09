import "server-only";
import { AiError, type AiCall, type AiResult } from "./types";

// Minimal Anthropic Messages API client (no SDK).
//   ANTHROPIC_API_KEY   from console.anthropic.com (separate from a claude.ai subscription)
//   ANTHROPIC_MODEL     optional, defaults to claude-sonnet-5-5 (claude-haiku-5-5 is cheaper/faster)
//   ANTHROPIC_BASE_URL  optional, for proxies / tests
// JSON output uses a forced tool call whose input_schema is the requested schema.
// Grounded calls use the server-side web search tool; result URLs become sources.

export const claudeModel = () => process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

/** Convert our Gemini-style (OpenAPI subset, uppercase types) schema to JSON Schema. */
export function toJsonSchema(s: unknown): unknown {
  if (Array.isArray(s)) return s.map(toJsonSchema);
  if (!s || typeof s !== "object") return s;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(s as Record<string, unknown>)) {
    if (k === "type" && typeof v === "string") out.type = v.toLowerCase();
    else if (k === "properties" && v && typeof v === "object")
      out.properties = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([pk, pv]) => [pk, toJsonSchema(pv)]));
    else if (k === "items") out.items = toJsonSchema(v);
    else out[k] = v;
  }
  return out;
}

type Block =
  | { type: "text"; text: string; citations?: { url?: string; title?: string }[] }
  | { type: "tool_use"; name: string; input: unknown }
  | { type: "web_search_tool_result"; content: { url?: string; title?: string }[] | { type: string; error_code?: string } }
  | { type: string; [k: string]: unknown };

export async function claude({ system, prompt, schema, search, domains, temperature = 0.7 }: AiCall): Promise<AiResult> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new AiError("Claude is not configured. Set ANTHROPIC_API_KEY.");
  const model = claudeModel();
  const base = (process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/$/, "");

  // Top-level arrays aren't allowed as tool input, so wrap them in { items: [...] }.
  const wrapped = !!schema && (schema as { type?: string }).type?.toUpperCase() === "ARRAY";
  const inputSchema = schema ? (wrapped ? { type: "object", properties: { items: toJsonSchema(schema) }, required: ["items"] } : toJsonSchema(schema)) : undefined;
  const tools = [
    ...(inputSchema ? [{ name: "submit", description: "Submit the answer in the required structure.", input_schema: inputSchema }] : []),
       ...(search ? [{ type: "web_search_20250305", name: "web_search", max_uses: 5, ...(domains?.length ? { allowed_domains: domains } : {}) }] : []),
  ];

  const messages: { role: "user" | "assistant"; content: unknown }[] = [{ role: "user", content: prompt }];
  const blocks: Block[] = [];
  for (let turn = 0; turn < 3; turn++) {
    const body = {
      model,
      max_tokens: 4096,
      system,
      temperature,
      messages,
      ...(tools.length ? { tools } : {}),
      ...(inputSchema && !search ? { tool_choice: { type: "tool", name: "submit" } } : {}),
    };
    const data = await post(`${base}/v1/messages`, key, body);
    const content = (data.content ?? []) as Block[];
    blocks.push(...content);
    // Long server-side tool runs can pause; continue the same turn.
    if (data.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content });
      continue;
    }
    break;
  }

  const sources = new Map<string, string>();
  for (const b of blocks) {
    if (b.type === "web_search_tool_result" && Array.isArray(b.content))
      for (const r of b.content as { url?: string; title?: string }[]) if (r.url) sources.set(r.url, r.title ?? "");
    if (b.type === "text") for (const c of (b as { citations?: { url?: string; title?: string }[] }).citations ?? []) if (c.url) sources.set(c.url, c.title ?? "");
  }
  const tool = blocks.find((b) => b.type === "tool_use") as { input: unknown } | undefined;
  const text = tool
    ? JSON.stringify(wrapped ? (tool.input as { items?: unknown }).items ?? [] : tool.input)
    : blocks.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("").trim();
  if (!text) throw new AiError("Claude returned an empty answer.");
  return { text, sources: [...sources].map(([url, title]) => ({ url, title })), model };
}

async function post(url: string, key: string, body: unknown): Promise<{ content?: unknown[]; stop_reason?: string }> {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(Number(process.env.AI_TIMEOUT_MS || 90_000)),
      });
      if (res.ok) return (await res.json()) as { content?: unknown[]; stop_reason?: string };
      const detail = await res.text().catch(() => "");
      let message = detail.slice(0, 200);
      try {
        message = JSON.parse(detail).error?.message ?? message;
      } catch {
        /* keep raw */
      }
      const err = new AiError(`Claude request failed (${res.status}): ${message}`, res.status);
      if (res.status === 429 || res.status === 529 || res.status >= 500) {
        last = err;
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      throw err;
    } catch (e) {
      if (e instanceof AiError && e.status && e.status < 500 && e.status !== 429) throw e;
      last = e;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw last instanceof AiError ? last : new AiError(`Claude request failed: ${last instanceof Error ? last.message : String(last)}`);
}
