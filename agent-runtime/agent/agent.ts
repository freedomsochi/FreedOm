import { defineAgent } from "eve";
import { llmModel, llmContextWindowTokens } from "./provider";

export default defineAgent({
  model: llmModel,
  modelContextWindowTokens: llmContextWindowTokens,
  // The coordinator delegates to the five declared specialists, not to a recursive copy of itself.
  tool: false,
});