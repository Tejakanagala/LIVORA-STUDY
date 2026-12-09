export class AiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

export interface AiCall {
  system: string;
  prompt: string;
  /** Gemini-style (OpenAPI subset) response schema; turns on structured JSON output. */
  schema?: object;
  /** Ground the answer with web search (used for current affairs). */
  search?: boolean;
    /** Only search these sites, e.g. ["pib.gov.in"] (OpenAI and Claude; Gemini can't filter, so results are checked afterwards). */
  domains?: string[];
  temperature?: number;
}

export interface AiResult {
  text: string;
  sources: { title: string; url: string }[];
  model: string;
}
