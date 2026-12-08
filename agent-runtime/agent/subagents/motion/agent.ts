import { defineAgent } from "eve";
import { llmModel, llmContextWindowTokens } from "../../provider";

export default defineAgent({
  description: "Designs and implements smooth, performant motion for FreeDom: orbit rotation, drag, inertia, snapping, transitions, card interactions, scroll scenes, and accessible reduced-motion behavior.",
  model: llmModel,
  modelContextWindowTokens: llmContextWindowTokens,
});