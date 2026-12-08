import { createOpenAI } from "@ai-sdk/openai";

// Provider-neutral OpenAI-compatible adapter. No provider is selected by default.
// The .invalid endpoint prevents accidental paid or external calls until configured.
const apiKey = process.env.LLM_API_KEY ?? "provider-not-configured";
const baseURL = process.env.LLM_BASE_URL ?? "https://provider-not-configured.invalid/v1";
const modelId = process.env.LLM_MODEL_ID ?? "provider-not-configured";
const configuredContextWindow = Number(process.env.LLM_CONTEXT_WINDOW_TOKENS);

export const llmContextWindowTokens =
  Number.isSafeInteger(configuredContextWindow) && configuredContextWindow >= 1_024
    ? configuredContextWindow
    : 32_000;

const provider = createOpenAI({
  name: "freedom-llm",
  baseURL,
  apiKey,
});

// The selected provider must expose an OpenAI-compatible Chat Completions endpoint.
export const llmModel = provider.chat(modelId);
