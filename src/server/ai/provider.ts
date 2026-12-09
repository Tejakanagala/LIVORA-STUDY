import "server-only";
import { claude, claudeModel } from "./claude";
import { gemini, geminiModel } from "./gemini";
import type { AiCall, AiResult } from "./types";
export { AiError } from "./types";
export { parseJson } from "./gemini";

// Pick the AI provider:
//   AI_PROVIDER=claude | gemini   (optional)
// Otherwise: whichever key is set (Gemini first if both are). No key → AI features off.
export type Provider = "claude" | "gemini";

export function aiProvider(): Provider | null {
  const want = (process.env.AI_PROVIDER || "").toLowerCase();
  if (want === "claude" || want === "anthropic") return process.env.ANTHROPIC_API_KEY ? "claude" : null;
  if (want === "gemini" || want === "google") return process.env.GEMINI_API_KEY ? "gemini" : null;
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "claude";
  return null;
}
export const aiConfigured = () => aiProvider() !== null;
export const aiModel = () => (aiProvider() === "claude" ? claudeModel() : geminiModel());
export const aiProviderLabel = () => (aiProvider() === "claude" ? "Claude" : aiProvider() === "gemini" ? "Gemini" : "none");

export function ai(call: AiCall): Promise<AiResult> {
  return aiProvider() === "claude" ? claude(call) : gemini(call);
}
