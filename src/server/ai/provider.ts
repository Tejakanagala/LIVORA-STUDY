import "server-only";
import { claude, claudeModel } from "./claude";
import { gemini, geminiModel, geminiModels } from "./gemini";
import { openai, openaiModel, openaiModels } from "./openai";
import type { AiCall, AiResult } from "./types";
export { AiError } from "./types";
export { parseJson } from "./gemini";

// Pick the AI provider:
//   AI_PROVIDER=openai | claude | gemini   (optional)
// Otherwise: whichever key is set (OpenAI, then Gemini, then Claude). No key → AI features off.
export type Provider = "openai" | "claude" | "gemini";

export function aiProvider(): Provider | null {
  const want = (process.env.AI_PROVIDER || "").toLowerCase();
  if (want === "openai" || want === "gpt" || want === "chatgpt") return process.env.OPENAI_API_KEY ? "openai" : null;
  if (want === "claude" || want === "anthropic") return process.env.ANTHROPIC_API_KEY ? "claude" : null;
  if (want === "gemini" || want === "google") return process.env.GEMINI_API_KEY ? "gemini" : null;
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "claude";
  return null;
}
export const aiConfigured = () => aiProvider() !== null;
export const aiModel = () => {
  const p = aiProvider();
  return p === "openai" ? openaiModel() : p === "claude" ? claudeModel() : geminiModel();
};
/** For the admin page: every model that may be used, in order. */
export const aiModelList = () => {
  const p = aiProvider();
  return p === "openai" ? openaiModels() : p === "claude" ? [claudeModel()] : geminiModels();
};
export const aiProviderLabel = () => {
  const p = aiProvider();
  return p ? { openai: "OpenAI (GPT)", claude: "Claude", gemini: "Gemini" }[p] : "none";
};

export function ai(call: AiCall): Promise<AiResult> {
  const p = aiProvider();
  return p === "openai" ? openai(call) : p === "claude" ? claude(call) : gemini(call);
}
