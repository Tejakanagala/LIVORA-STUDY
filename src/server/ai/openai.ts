import "server-only";

// Minimal OpenAI client for the Responses API (no SDK). Environment variables:
//   OPENAI_API_KEY   your key from platform.openai.com
//   OPENAI_MODEL     optional: one model, or several separated by commas, tried in order
//                    (default: gpt-6.2-astra, then gpt-5.5)
//   OPENAI_BASE_URL  optional, for proxies / tests
//
// Same model fallback as Gemini: a model that doesn't exist / isn't available to
// this key is skipped until restart, one out of quota is skipped for 10 minutes,
// and the last model that worked is tried first.

import { toJsonSchema } from "./claude";
import { AiError, type AiCall, type AiResult } from "./types";

export const DEFAULT_OPENAI_MODELS = ["gpt-6.2-astra", "gpt-5.5"];

export function openaiModels(): string[] {
  const list = (process.env.OPENAI_MODEL || "").split(",").map((m) => m.trim()).filter(Boolean);
  return list.length ? [...new Set(list)] : DEFAULT_OPENAI_MODELS;
}

type Memo = { gone: Set<string>; quotaUntil: Map<string, number>; lastGood?: string };
const g = globalThis as unknown as { __livoraOpenAI?: Memo };
const memo: Memo = (g.__livoraOpenAI ??= { gone: new Set<string>(), quotaUntil: new Map<string, number>() });
const QUOTA_COOLDOWN_MS = 10 * 60_000;

export function openaiModelOrder(now = Date.now()): string[] {
  const all = openaiModels();
  const usable = all.filter((m) => !memo.gone.has(m) && (memo.quotaUntil.get(m) ?? 0) <= now);
  if (memo.lastGood && usable.includes(memo.lastGood)) usable.splice(usable.indexOf(memo.lastGood), 1), usable.unshift(memo.lastGood);
  return [...usable, ...all.filter((m) => !usable.includes(m) && !memo.gone.has(m))];
}
export const openaiModel = () => (memo.lastGood && openaiModels().includes(memo.lastGood) ? memo.lastGood : openaiModels()[0]);
export function resetOpenAIMemo() {
  memo.gone.clear();
  memo.quotaUntil.clear();
  memo.lastGood = undefined;
}

const MODEL_PROBLEM = /model_not_found|model .*(does not exist|not found|not supported|not available)|do(es)? not have access to (the )?model|deprecated|no longer available/i;

type OutputItem =
  | { type: "message"; content?: { type: string; text?: string; annotations?: { type: string; url?: string; title?: string }[] }[] }
  | { type: "web_search_call"; action?: { sources?: { url?: string; title?: string }[] } }
  | { type: string; [k: string]: unknown };

async function callModel(model: string, key: string, base: string, call: AiCall): Promise<AiResult> {
  const { system, prompt, schema, search } = call;
  // Structured Outputs need an object at the top level, so arrays are wrapped in { items: [...] }.
  const wrapped = !!schema && (schema as { type?: string }).type?.toUpperCase() === "ARRAY";
  const jsonSchema = schema ? (wrapped ? { type: "object", properties: { items: toJsonSchema(schema) }, required: ["items"] } : toJsonSchema(schema)) : undefined;
  const body = {
    model,
    instructions: system,
    input: prompt,
    // Newer reasoning models reject `temperature`, so it isn't sent.
    ...(jsonSchema ? { text: { format: { type: "json_schema", name: "answer", schema: jsonSchema, strict: false } } } : {}),
        ...(search ? { tools: [{ type: "web_search", ...(call.domains?.length ? { filters: { allowed_domains: call.domains } } : {}) }], include: ["web_search_call.action.sources"] } : {}),
  };

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${base}/v1/responses`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(Number(process.env.OPENAI_TIMEOUT_MS || 120_000)),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        let msg = detail.slice(0, 300);
        try {
          const e = JSON.parse(detail).error;
          msg = [e?.code, e?.message].filter(Boolean).join(": ");
        } catch {}
        throw new AiError(`OpenAI request failed (${res.status}, ${model}): ${msg || res.statusText}`, res.status);
      }
      const data = (await res.json()) as { status?: string; incomplete_details?: { reason?: string }; output?: OutputItem[]; error?: { message?: string } };
      if (data.error?.message) throw new AiError(`OpenAI error (${model}): ${data.error.message}`);
      const out = data.output ?? [];
      const parts = out.flatMap((o) => (o.type === "message" ? ((o as Extract<OutputItem, { type: "message" }>).content ?? []) : []));
      const text = parts.filter((p) => p.type === "output_text").map((p) => p.text ?? "").join("").trim();
      if (!text) throw new AiError(`OpenAI returned an empty answer (${data.status ?? "unknown"}${data.incomplete_details?.reason ? `: ${data.incomplete_details.reason}` : ""}).`);
      const cited = parts.flatMap((p) => p.annotations ?? []).filter((a) => a.type === "url_citation" && a.url).map((a) => ({ title: a.title ?? "", url: a.url! }));
      const consulted = out.flatMap((o) => (o.type === "web_search_call" ? ((o as Extract<OutputItem, { type: "web_search_call" }>).action?.sources ?? []) : [])).filter((s) => s.url).map((s) => ({ title: s.title ?? "", url: s.url! }));
      const seen = new Set<string>();
      const sources = [...cited, ...consulted].filter((s) => !seen.has(s.url) && seen.add(s.url));
      const final = wrapped ? JSON.stringify((JSON.parse(text) as { items?: unknown }).items ?? []) : text;
      return { text: final, sources, model };
    } catch (e) {
      lastErr = e;
      if (e instanceof AiError && e.status && e.status < 500) throw e;
      if (e instanceof SyntaxError) throw new AiError("The AI answer was not valid JSON.");
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw lastErr instanceof AiError ? lastErr : new AiError(`OpenAI request failed (${model}): ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`);
}

export async function openai(call: AiCall): Promise<AiResult> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new AiError("OpenAI is not configured. Set OPENAI_API_KEY.");
  const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com").replace(/\/$/, "").replace(/\/v1$/, "");
  const order = openaiModelOrder();
  if (!order.length) throw new AiError(`None of the OpenAI models are available to this key (${openaiModels().join(", ")}). Set OPENAI_MODEL to a model your account can use.`);
  const tried: string[] = [];
  let lastErr: unknown;
  for (const model of order) {
    try {
      const r = await callModel(model, key, base, call);
      memo.lastGood = model;
      memo.quotaUntil.delete(model);
      return r;
    } catch (e) {
      lastErr = e;
      tried.push(model);
      const status = e instanceof AiError ? e.status : undefined;
      const msg = e instanceof Error ? e.message : "";
      if (status === 404 || ((status === 400 || status === 403) && MODEL_PROBLEM.test(msg))) {
        memo.gone.add(model);
        console.warn(`[ai] ${model} is not available, trying the next model`);
        continue;
      }
      if (status === 429) {
        memo.quotaUntil.set(model, Date.now() + QUOTA_COOLDOWN_MS);
        console.warn(`[ai] ${model} is out of quota or rate-limited, trying the next model`);
        continue;
      }
      if (status === undefined || status >= 500) continue;
      throw e;
    }
  }
  const last = lastErr instanceof Error ? lastErr.message : String(lastErr);
  throw new AiError(tried.length > 1 ? `All OpenAI models failed (tried ${tried.join(", ")}). Last error: ${last}` : last, lastErr instanceof AiError ? lastErr.status : undefined);
}
