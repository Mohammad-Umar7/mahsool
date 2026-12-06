import type Anthropic from "@anthropic-ai/sdk";
import type { Model, ModelRequest, ModelTurn } from "../types";

/**
 * A model that follows a script. It exists for tests only: it lets the run
 * loop, the tools and the guardrails be checked without a network call.
 * It is never used to answer a person.
 */
export type ScriptedMove =
  | { say: string }
  | { call: Array<{ name: string; input: unknown }>; say?: string }
  | { refuse: string };

export type Script = ScriptedMove[] | ((request: ModelRequest, turn: number) => ScriptedMove);

export type ScriptedModel = Model & { requests: ModelRequest[] };

export function createScriptedModel(script: Script): ScriptedModel {
  const requests: ModelRequest[] = [];
  let turn = 0;
  let calls = 0;

  return {
    id: "scripted-test-model",
    requests,
    async complete(request: ModelRequest): Promise<ModelTurn> {
      // Keep a copy: the loop goes on appending to the same array.
      requests.push({ ...request, messages: [...request.messages] });
      const move = typeof script === "function" ? script(request, turn) : script[turn];
      turn += 1;
      if (!move) throw new Error(`The script has no move for turn ${turn}.`);

      const base = { model: "scripted-test-model", inputTokens: 10, outputTokens: 5, cachedTokens: 0 };
      if ("refuse" in move) return { ...base, content: [], stopReason: "refusal", refusal: move.refuse };

      const content: Anthropic.Beta.BetaContentBlock[] = [];
      if (move.say) content.push({ type: "text", text: move.say, citations: null });
      if ("call" in move) {
        for (const call of move.call) {
          calls += 1;
          content.push({ type: "tool_use", id: `toolu_test_${calls}`, name: call.name, input: call.input });
        }
        return { ...base, content, stopReason: "tool_use", refusal: null };
      }
      return { ...base, content, stopReason: "end_turn", refusal: null };
    },
  };
}

/** The tool results the loop sent back in a request, by tool-use id. */
export function toolResultsIn(request: ModelRequest): Anthropic.Beta.BetaToolResultBlockParam[] {
  const out: Anthropic.Beta.BetaToolResultBlockParam[] = [];
  for (const message of request.messages) {
    if (message.role !== "user" || typeof message.content === "string") continue;
    for (const block of message.content) if (block.type === "tool_result") out.push(block);
  }
  return out;
}
