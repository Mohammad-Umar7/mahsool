import Anthropic from "@anthropic-ai/sdk";
import type { Model, ModelRequest, ModelTurn } from "../types";

const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/**
 * Models where the API can re-run a declined request on the fallback it
 * recommends. Others return the refusal, and the run reports it honestly.
 */
const SERVER_FALLBACK = new Set([
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
  "claude-fable-5-2",
  "claude-fable-5-1",
]);

/** A model served by the Claude API. Credentials come from the environment. */
export function createAnthropicModel(id: string): Model {
  const client = new Anthropic();

  return {
    id,
    async complete(request: ModelRequest): Promise<ModelTurn> {
      const fallback = SERVER_FALLBACK.has(id);
      const response = await client.beta.messages.create({
        model: id,
        max_tokens: request.maxTokens,
        // The prompt and the tool list never change between calls, so they are cached.
        system: [{ type: "text", text: request.system, cache_control: { type: "ephemeral" } }],
        tools: request.tools,
        messages: request.messages,
        // A summary of the reasoning is kept for the trace; the depth is set by effort.
        thinking: { type: "adaptive", display: "summarized" },
        output_config: { effort: request.effort },
        ...(fallback ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {}),
      });

      const details = response.stop_details;
      return {
        model: response.model,
        content: response.content,
        stopReason: response.stop_reason,
        refusal:
          response.stop_reason === "refusal"
            ? (details?.explanation ?? details?.category ?? "The model declined this request.")
            : null,
        inputTokens:
          response.usage.input_tokens +
          (response.usage.cache_read_input_tokens ?? 0) +
          (response.usage.cache_creation_input_tokens ?? 0),
        outputTokens: response.usage.output_tokens,
        cachedTokens: response.usage.cache_read_input_tokens ?? 0,
      };
    },
  };
}

/** Turn an API failure into one honest sentence for the trace. */
export function describeModelError(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return "The API key was rejected.";
  if (error instanceof Anthropic.PermissionDeniedError) return "This API key may not use the model.";
  if (error instanceof Anthropic.NotFoundError) return "The model name is not known to the API.";
  if (error instanceof Anthropic.RateLimitError) return "The model is rate limited right now.";
  if (error instanceof Anthropic.BadRequestError) return `The API refused the request: ${error.message}`;
  if (error instanceof Anthropic.APIConnectionError) return "Could not reach the model.";
  if (error instanceof Anthropic.APIError) return `The model API answered ${error.status ?? "an error"}.`;
  return error instanceof Error ? error.message : "Unknown error.";
}
