import type { Model } from "../types";
import { createAnthropicModel } from "./anthropic";

/**
 * Used unless MAHSOOL_MODEL names another current Claude model. Sonnet keeps a
 * voice note cheap enough for a farm that sends many a day.
 */
export const DEFAULT_MODEL = "claude-sonnet-5-5";

export function modelId(): string {
  return process.env.MAHSOOL_MODEL?.trim() || DEFAULT_MODEL;
}

/**
 * The agents are online only when the server has credentials for the model.
 * Without them every screen says "offline" and nothing pretends to think.
 */
export function agentsOnline(): boolean {
  return Boolean(
    process.env.ANTHROPIC_API_KEY?.trim() ||
      process.env.ANTHROPIC_AUTH_TOKEN?.trim() ||
      process.env.ANTHROPIC_PROFILE?.trim(),
  );
}

let cached: { id: string; model: Model } | null = null;

/** The live model, or null when the agents are offline. */
export function getModel(): Model | null {
  if (!agentsOnline()) return null;
  const id = modelId();
  if (!cached || cached.id !== id) cached = { id, model: createAnthropicModel(id) };
  return cached.model;
}
