import "server-only";

// Minimal Gemini REST client (no SDK). Configure with environment variables:
//   GEMINI_API_KEY   your key from Google AI Studio   ← add this when you have it
//   GEMINI_MODEL     optional, defaults to gemini-2.5-flash
//   GEMINI_BASE_URL  optional, for proxies / tests
// Without a key, aiConfigured() is false and the app uses its non-AI fallbacks.

import { AiError, type AiCall, type AiResult } from "./types";
export { AiError };

export const geminiModel = () => process.env.GEMINI_MODEL || "gemini-2.5-flash";

export async function gemini({ system, prompt, schema, search, temperature = 0.7 }: AiCall): Promise<AiResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiError("Gemini is not configured. Set GEMINI_API_KEY.");
  const model = geminiModel();
  const base = (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, "");
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { temperature, ...(schema ? { responseMimeType: "application/json", responseSchema: schema } : {}) },
    ...(search ? { tools: [{ google_search: {} }] } : {}),
  };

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
        const err = new AiError(`Gemini request failed (${res.status}): ${msg || res.statusText}`, res.status);
        if (res.status === 429 || res.status >= 500) {
          lastErr = err;
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        throw err;
      }
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string; groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] } }[];
        promptFeedback?: { blockReason?: string };
      };
      const c = data.candidates?.[0];
      if (!c) throw new AiError(`Gemini returned no answer${data.promptFeedback?.blockReason ? ` (blocked: ${data.promptFeedback.blockReason})` : ""}.`);
      const text = (c.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
      if (!text) throw new AiError(`Gemini returned an empty answer (${c.finishReason ?? "unknown"}).`);
      const sources = (c.groundingMetadata?.groundingChunks ?? [])
        .map((g) => ({ title: g.web?.title ?? "", url: g.web?.uri ?? "" }))
        .filter((s) => s.url);
      return { text, sources, model };
    } catch (e) {
      lastErr = e;
      if (e instanceof AiError && e.status && e.status < 500 && e.status !== 429) throw e;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw lastErr instanceof AiError ? lastErr : new AiError(`Gemini request failed: ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`);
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
