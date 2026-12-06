import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { Db } from "@/lib/db/client";
import type { AgentKey, Approval, ApprovalKind, Farm, StepKind } from "@/lib/db/schema";
import type { Locale } from "@/lib/i18n";
import type { ApprovalAction } from "./approvals";

/** The same sentence in both languages. Everything a person reads is stored this way. */
export type Bilingual = { en: string; ar: string };

export type Effort = "low" | "medium" | "high";

/* -------------------------------------------------------------------------- */
/* The model, behind a narrow door                                             */
/* -------------------------------------------------------------------------- */

export type ModelRequest = {
  /** Frozen per agent, so it can be cached. Nothing that changes per request goes here. */
  system: string;
  messages: Anthropic.Beta.BetaMessageParam[];
  tools: Anthropic.Beta.BetaTool[];
  effort: Effort;
  maxTokens: number;
};

export type ModelTurn = {
  /** The model that actually answered. */
  model: string;
  content: Anthropic.Beta.BetaContentBlock[];
  stopReason: Anthropic.Beta.BetaStopReason | null;
  /** Set when the model declined the request. */
  refusal: string | null;
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
};

/**
 * One turn of a model. The real implementation calls the Claude API. Tests use
 * a scripted one, so the loop, the tools and the guardrails can be checked
 * without a network call.
 */
export interface Model {
  readonly id: string;
  complete(request: ModelRequest): Promise<ModelTurn>;
}

/* -------------------------------------------------------------------------- */
/* Guardrails                                                                  */
/* -------------------------------------------------------------------------- */

export type GuardVerdict = {
  outcome: "allow" | "needs_approval" | "block";
  rule: string;
  reason: Bilingual;
};

/* -------------------------------------------------------------------------- */
/* Tools                                                                       */
/* -------------------------------------------------------------------------- */

/** Who the agent is working for in this run. A visitor is never trusted to change anything. */
export type Audience = "farmer" | "visitor" | "system";

/** Something for the screen and not for the model: a basket or a visit the visitor can accept with one tap. */
export type UiCard =
  | {
      type: "basket";
      reason: string;
      items: Array<{ productId: string; nameEn: string; nameAr: string; qty: number; priceFils: number }>;
    }
  | { type: "visit"; day: string; slot: "morning" | "afternoon" | "sunset"; partySize: number };

export type DelegateResult = {
  runId: string;
  status: string;
  reply: string;
  notes: Bilingual[];
  approvals: string[];
  cards: UiCard[];
};

export type ToolContext = {
  db: Db;
  farm: Farm;
  runId: string;
  agent: AgentKey;
  audience: Audience;
  locale: Locale;
  now: Date;
  isEval: boolean;
  /** Write a guardrail decision into the trace, whatever it decided. */
  guard(verdict: GuardVerdict): Promise<GuardVerdict>;
  /** Stop and ask the farmer. The change in `action` is applied only after a yes. */
  ask(request: { kind: ApprovalKind; question: Bilingual; action: ApprovalAction }): Promise<Approval>;
  /** Hand a narrower task to another agent. Only the orchestrator has this. */
  delegate?: (to: AgentKey, brief: string) => Promise<DelegateResult>;
  cards: UiCard[];
  /** Approvals this run asked the farmer for. */
  approvals: string[];
};

export type ToolResult = {
  ok: boolean;
  /** What the model reads back. Never a phone number, an email or an address. */
  data: Record<string, unknown>;
  /** One line that is safe to show in the public agent room. */
  note?: Bilingual;
};

export type AnyTool = {
  name: string;
  description: string;
  input: z.ZodType;
  /** "write" tools change something; a visitor's run can never call them. */
  effect: "read" | "write";
  run(input: unknown, ctx: ToolContext): Promise<ToolResult>;
};

/** Define a tool with its input type inferred from the schema. */
export function defineTool<S extends z.ZodType>(tool: {
  name: string;
  description: string;
  input: S;
  effect: "read" | "write";
  run(input: z.infer<S>, ctx: ToolContext): Promise<ToolResult>;
}): AnyTool {
  return tool as unknown as AnyTool;
}

/** The JSON Schema the API is given for a tool's input. */
export function toolSchema(tool: AnyTool): Anthropic.Beta.BetaTool {
  const { $schema: _dialect, ...schema } = z.toJSONSchema(tool.input) as Record<string, unknown>;
  return {
    name: tool.name,
    description: tool.description,
    input_schema: { ...schema, type: "object" },
  };
}

/* -------------------------------------------------------------------------- */
/* Agents and runs                                                             */
/* -------------------------------------------------------------------------- */

export type AgentSpec = {
  key: AgentKey;
  name: Bilingual;
  /** One line on what this agent is for, shown in the agent room. */
  role: Bilingual;
  system: string;
  tools: AnyTool[];
  effort: Effort;
  maxSteps: number;
};

export type TraceStep = {
  kind: StepKind;
  name?: string;
  text?: string;
  data?: Record<string, unknown>;
  ok?: boolean;
  ms?: number;
};

/** What a watcher is told while a run is in progress. Contains no free text. */
export type LiveStep = {
  runId: string;
  agent: AgentKey;
  idx: number;
  kind: StepKind;
  name: string | null;
  ok: boolean;
  note: Bilingual | null;
  /** For a guardrail step: what the rule decided. */
  outcome: GuardVerdict["outcome"] | null;
};

export type RunStatus = "completed" | "waiting_approval" | "failed" | "stopped";

export type RunResult = {
  runId: string;
  status: RunStatus;
  /** What the agent says back, in the language it was spoken to. */
  reply: string;
  notes: Bilingual[];
  approvals: string[];
  cards: UiCard[];
  toolCalls: Array<{ name: string; ok: boolean }>;
  error?: string;
};
