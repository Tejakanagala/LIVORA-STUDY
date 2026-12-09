import "server-only";

// Minimal Gemini REST client (no SDK). Configure with environment variables:
//   GEMINI_API_KEY   your key from Google AI Studio
//   GEMINI_MODEL     optional: one model, or several separated by commas, tried in order,
//                    e.g. "gemini-3.5-flash,gemini-3.5-flash-lite,gemini-2.5-flash"
//   GEMINI_BASE_URL  optional, for proxies / tests
// Without a key, aiConfigured() is false and the app uses its non-AI fallbacks.
//
// Model fallback: if Google says a model doesn't exist / isn't available to this
// account (404, or 400/403 naming the model) or is out of quota (429), the next
// model in the list is tried. The server remembers this: a retired model is
// skipped until restart, a model out of quota is skipped for 10 minutes, and the
// last model that worked is tried first.

import { AiError, type AiCall, type AiResult } from "./types";
export { AiError };

export const DEFAULT_GEMINI_MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash"];

export function geminiModels(): string[] {
  const list = (process.env.GEMINI_MODEL || "")
    .split(",")
    .map((m) => m.trim().replace(/^models\//, ""))
    .filter(Boolean);
  return list.length ? [...new Set(list)] : DEFAULT_GEMINI_MODELS;
}

const QUOTA_COOLDOWN_MS = 10 * 60_000;
type Memo = { gone: Set<string>; quotaUntil: Map<string, number>; lastGood?: string };
const g = globalThis as unknown as { __livoraGemini?: Memo };
const memo: Memo = (g.__livoraGemini ??= { gone: new Set<string>(), quotaUntil: new Map<string, number>() });

/** Models in the order they'll be tried right now (last working first; unavailable ones last). */
export function geminiModelOrder(now = Date.now()): string[] {
  const all = geminiModels();
  const usable = all.filter((m) => !memo.gone.has(m) && (memo.quotaUntil.get(m) ?? 0) <= now);
  if (memo.lastGood && usable.includes(memo.lastGood)) usable.splice(usable.indexOf(memo.lastGood), 1), usable.unshift(memo.lastGood);
  const resting = all.filter((m) => !usable.includes(m) && !memo.gone.has(m)); // out of quota: try last
  return [...usable, ...resting];
}

/** The model shown on the admin page: the one that last worked, else the first in the list. */
export const geminiModel = () => (memo.lastGood && geminiModels().includes(memo.lastGood) ? memo.lastGood : geminiModels()[0]);

/** Test hook. */
export function resetGeminiMemo() {
  memo.gone.clear();
  memo.quotaUntil.clear();
  memo.lastGood = undefined;
}

/** A short reason per model, so the admin sees why each one failed. */
function reasonFor(e: unknown): string {
  const status = e instanceof AiError ? e.status : undefined;
  if (status === 429) return "429 out of quota";
  if (status === 404) return "404 retired / not available";
  if (status === 403) return "403 key not allowed";
  if (status === 400) return "400 bad request";
  if (status && status >= 500) return `${status} Google server error`;
  return e instanceof Error ? e.message.slice(0, 80) : "error";
}

const MODEL_PROBLEM = /model|not (found|supported|available)|no longer available|deprecated|retired/i;

async function callModel(model: string, key: string, base: string, body: unknown): Promise<AiResult> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(Number(process.env.GEMINI_TIMEOUT_MS || 60_000)),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        const msg = (() => {
          try {
            return JSON.parse(detail).error?.message as string;
          } catch {
            return detail.slice(0, 200);
          }
        })();
        throw new AiError(`Gemini request failed (${res.status}, ${model}): ${msg || res.statusText}`, res.status);
      }
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string; groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] } }[];
        promptFeedback?: { blockReason?: string };
      };
      const c = data.candidates?.[0];
      if (!c) throw new AiError(`Gemini returned no answer${data.promptFeedback?.blockReason ? ` (blocked: ${data.promptFeedback.blockReason})` : ""}.`);
      const text = (c.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim();
      if (!text) throw new AiError(`Gemini returned an empty answer (${c.finishReason ?? "unknown"}).`);
      const sources = (c.groundingMetadata?.groundingChunks ?? [])
        .map((x) => ({ title: x.web?.title ?? "", url: x.web?.uri ?? "" }))
        .filter((x) => x.url);
      return { text, sources, model };
    } catch (e) {
      lastErr = e;
      // Only server errors and network/timeouts are worth a second try on the same model.
      if (e instanceof AiError && e.status && e.status < 500) throw e;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw lastErr instanceof AiError ? lastErr : new AiError(`Gemini request failed (${model}): ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`);
}

export async function gemini({ system, prompt, schema, search, temperature = 0.7 }: AiCall): Promise<AiResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiError("Gemini is not configured. Set GEMINI_API_KEY.");
  const base = (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, "");
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { temperature, ...(schema ? { responseMimeType: "application/json", responseSchema: schema } : {}) },
    ...(search ? { tools: [{ google_search: {} }] } : {}),
  };

  const order = geminiModelOrder();
  if (!order.length) throw new AiError(`None of the Gemini models are available to this key (${geminiModels().join(", ")}). Set GEMINI_MODEL to a model listed in Google AI Studio.`);
  const tried: string[] = [];
  let lastErr: unknown;
  for (const model of order) {
    try {
      const r = await callModel(model, key, base, body);
      memo.lastGood = model;
      memo.quotaUntil.delete(model);
      return r;
    } catch (e) {
      lastErr = e;
            tried.push(`${model} → ${reasonFor(e)}`);
      const status = e instanceof AiError ? e.status : undefined;
      const msg = e instanceof Error ? e.message : "";
      if (status === 404 || ((status === 400 || status === 403) && MODEL_PROBLEM.test(msg.replace(/^Gemini request failed \([^)]*\): /, "")))) {
        memo.gone.add(model); // retired / not offered to this account: skip until restart
        console.warn(`[ai] ${model} is not available, trying the next model`);
        continue;
      }
      if (status === 429) {
        memo.quotaUntil.set(model, Date.now() + QUOTA_COOLDOWN_MS);
        console.warn(`[ai] ${model} is out of quota, trying the next model`);
        continue;
      }
      if (status === undefined || status >= 500) continue; // network trouble or Google outage: another model may answer
      throw e; // a problem with our request itself (e.g. bad schema): another model won't help
    }
  }
  const last = lastErr instanceof Error ? lastErr.message : String(lastErr);
    throw new AiError(tried.length > 1 ? `All Gemini models failed: ${tried.join("; ")}. Last error: ${last}` : last, lastErr instanceof AiError ? lastErr.status : undefined);
}

/** Parse JSON from a model answer, tolerating ```json fences. */
export function parseJson<T>(text: string): T {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.search(/[[{]/);
    const end = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1)) as T;
    throw new AiError("The AI answer was not valid JSON.");
  }
}
