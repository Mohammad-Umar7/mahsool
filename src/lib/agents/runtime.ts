import type Anthropic from "@anthropic-ai/sdk";
import { and, eq, gte, isNull, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { agentRuns, type AgentKey, type Farm } from "@/lib/db/schema";
import type { Locale } from "@/lib/i18n";
import { requestApproval } from "./approvals";
import { guardAudience, guardRunBudget } from "./guardrails";
import { describeModelError } from "./model/anthropic";
import { finishRun, startRun, Trace } from "./trace";
import {
  toolSchema,
  type AgentSpec,
  type Audience,
  type Bilingual,
  type DelegateResult,
  type LiveStep,
  type Model,
  type RunResult,
  type RunStatus,
  type ToolContext,
  type ToolResult,
  type UiCard,
} from "./types";

export type RunOptions = {
  db: Db;
  farm: Farm;
  model: Model;
  agent: AgentSpec;
  audience: Audience;
  locale: Locale;
  /** What the agent is asked to do now, with the current state of the farm above it. */
  task: string;
  /** Earlier turns of the same conversation, as plain text. */
  history?: Anthropic.Beta.BetaMessageParam[];
  eventId?: string | null;
  parentRunId?: string | null;
  isEval?: boolean;
  now?: Date;
  onStep?: (step: LiveStep) => void;
  /** Lets the orchestrator hand work to another agent. */
  delegate?: (to: AgentKey, brief: string, parentRunId: string) => Promise<DelegateResult>;
};

const SORRY: Record<"stopped" | "failed" | "refused" | "busy", Bilingual> = {
  stopped: {
    en: "I stopped before finishing, to be safe. Nothing else was changed. Please tell me again in smaller steps.",
    ar: "توقفت قبل أن أنتهي احتياطاً، ولم أغيّر شيئاً آخر. أخبرني مرة أخرى بخطوات أصغر.",
  },
  failed: {
    en: "I could not reach the model just now, so I did nothing. Your message is saved.",
    ar: "لم أستطع الوصول إلى النموذج الآن، فلم أفعل شيئاً. رسالتك محفوظة.",
  },
  refused: {
    en: "I can't help with that request.",
    ar: "لا أستطيع المساعدة في هذا الطلب.",
  },
  busy: {
    en: "Too many requests this hour. Please try again shortly.",
    ar: "طلبات كثيرة هذه الساعة. حاول بعد قليل.",
  },
};

/**
 * Run one agent until it has nothing more to do: ask the model, run the tools
 * it calls (each behind its guardrails), hand the results back, repeat. Every
 * step is written to the trace as it happens.
 */
export async function runAgent(options: RunOptions): Promise<RunResult> {
  const { db, farm, model, agent, audience, locale } = options;
  const now = options.now ?? new Date();
  const runId = await startRun(db, {
    agent: agent.key,
    farmId: farm.id,
    model: model.id,
    eventId: options.eventId,
    parentRunId: options.parentRunId,
    isEval: options.isEval,
  });
  const trace = new Trace(db, runId, agent.key, options.onStep);

  const notes: Bilingual[] = [];
  const toolCalls: RunResult["toolCalls"] = [];
  const cards: UiCard[] = [];
  const approvals: string[] = [];
  let inputTokens = 0;
  let outputTokens = 0;
  let servedBy = model.id;

  const end = async (status: RunStatus, reply: string, error?: string): Promise<RunResult> => {
    await finishRun(db, runId, {
      status,
      summary: summarise(status, notes),
      inputTokens,
      outputTokens,
      stepCount: trace.count,
      model: servedBy,
      error,
    });
    return { runId, status, reply, notes, approvals, cards, toolCalls, error };
  };

  const ctx: ToolContext = {
    db,
    farm,
    runId,
    agent: agent.key,
    audience,
    locale,
    now,
    isEval: options.isEval ?? false,
    cards,
    approvals,
    async guard(verdict) {
      await trace.add({
        kind: "guardrail",
        name: verdict.rule,
        ok: verdict.outcome !== "block",
        data: { outcome: verdict.outcome, note: verdict.reason },
      });
      return verdict;
    },
    async ask(request) {
      const approval = await requestApproval(db, { farmId: farm.id, runId, agent: agent.key, ...request });
      if (!approvals.includes(approval.id)) approvals.push(approval.id);
      await trace.add({
        kind: "approval",
        name: request.kind,
        data: {
          approvalId: approval.id,
          note: { en: `Asked the farmer: ${request.question.en}`, ar: `سُئل المزارع: ${request.question.ar}` },
        },
      });
      return approval;
    },
    delegate: options.delegate
      ? async (to, brief) => {
          await trace.add({
            kind: "handoff",
            name: to,
            text: brief,
            data: { note: { en: `Handed to ${to}.`, ar: `أُحيل إلى ${to}.` } },
          });
          const result = await options.delegate!(to, brief, runId);
          for (const id of result.approvals) if (!approvals.includes(id)) approvals.push(id);
          cards.push(...result.cards);
          notes.push(...result.notes);
          return result;
        }
      : undefined,
  };

  await trace.add({ kind: "input", name: audience, text: options.task });

  // A cap on how often one farm can start the agents, checked where a person or an event starts a run.
  if (!options.parentRunId && !options.isEval) {
    const verdict = guardRunBudget(await runsLastHour(db, farm.id, now));
    if (verdict.outcome === "block") {
      await ctx.guard(verdict);
      return end("stopped", SORRY.busy[locale], "run budget");
    }
  }

  const tools = agent.tools.map(toolSchema);
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    ...(options.history ?? []),
    { role: "user", content: options.task },
  ];
  let lastText = "";

  for (let step = 0; step < agent.maxSteps; step += 1) {
    let turn;
    try {
      turn = await model.complete({ system: agent.system, messages, tools, effort: agent.effort, maxTokens: 16000 });
    } catch (error) {
      const reason = describeModelError(error);
      // The trace gets one plain sentence; the server log keeps the cause for whoever runs the server.
      console.error(`[mahsool] model call failed (${agent.key}): ${reason}`, error);
      await trace.add({ kind: "error", name: "model", ok: false, text: reason });
      return end("failed", SORRY.failed[locale], reason);
    }
    inputTokens += turn.inputTokens;
    outputTokens += turn.outputTokens;
    servedBy = turn.model;

    if (turn.stopReason === "refusal") {
      await trace.add({ kind: "error", name: "refusal", ok: false, text: turn.refusal ?? "declined" });
      return end("failed", SORRY.refused[locale], "refusal");
    }

    const said: string[] = [];
    const calls: Anthropic.Beta.BetaToolUseBlock[] = [];
    for (const block of turn.content) {
      if (block.type === "thinking" && block.thinking.trim()) {
        await trace.add({ kind: "thinking", text: block.thinking });
      } else if (block.type === "text" && block.text.trim()) {
        said.push(block.text.trim());
        await trace.add({ kind: "say", text: block.text.trim() });
      } else if (block.type === "tool_use") {
        calls.push(block);
      }
    }
    if (said.length > 0) lastText = said.join("\n\n");

    // The whole turn goes back unchanged, thinking included: the model needs it on the next call.
    messages.push({ role: "assistant", content: turn.content });

    if (turn.stopReason === "pause_turn") continue;
    if (calls.length === 0) {
      return end(approvals.length > 0 ? "waiting_approval" : "completed", lastText);
    }
    if (turn.stopReason === "max_tokens") {
      // A tool call cut off mid-way must not run on half an input.
      await trace.add({ kind: "error", name: "max_tokens", ok: false, text: "The reply was cut off inside a tool call." });
      return end("failed", SORRY.stopped[locale], "max_tokens");
    }

    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const call of calls) {
      const result = await runTool(agent, call, ctx, trace);
      toolCalls.push({ name: call.name, ok: result.ok });
      if (result.note) notes.push(result.note);
      results.push({
        type: "tool_result",
        tool_use_id: call.id,
        content: JSON.stringify({ ok: result.ok, ...result.data }),
        is_error: !result.ok,
      });
    }
    // Every result of this turn goes back in one message.
    messages.push({ role: "user", content: results });
  }

  await trace.add({ kind: "error", name: "step_limit", ok: false, text: `Stopped after ${agent.maxSteps} steps.` });
  return end("stopped", lastText || SORRY.stopped[locale], "step limit");
}

async function runTool(
  agent: AgentSpec,
  call: Anthropic.Beta.BetaToolUseBlock,
  ctx: ToolContext,
  trace: Trace,
): Promise<ToolResult> {
  const tool = agent.tools.find((candidate) => candidate.name === call.name);
  if (!tool) {
    await trace.add({ kind: "tool_call", name: call.name, ok: false, data: { input: call.input as never } });
    return { ok: false, data: { error: `There is no tool called ${call.name}.` } };
  }

  const audience = guardAudience(ctx.audience, tool.effect);
  if (audience.outcome === "block") {
    await ctx.guard(audience);
    return { ok: false, data: { error: audience.reason.en } };
  }

  const parsed = tool.input.safeParse(call.input);
  await trace.add({ kind: "tool_call", name: tool.name, ok: parsed.success, data: { input: call.input as never } });
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { ok: false, data: { error: "The input does not match the tool's schema.", problems } };
  }

  const started = Date.now();
  let result: ToolResult;
  try {
    result = await tool.run(parsed.data, ctx);
  } catch (error) {
    result = { ok: false, data: { error: error instanceof Error ? error.message : "The tool failed." } };
  }
  await trace.add({
    kind: "tool_result",
    name: tool.name,
    ok: result.ok,
    ms: Date.now() - started,
    data: { result: result.data, ...(result.note ? { note: result.note } : {}) },
  });
  return result;
}

async function runsLastHour(db: Db, farmId: string, now: Date): Promise<number> {
  const since = new Date(now.getTime() - 60 * 60 * 1000);
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(agentRuns)
    .where(
      and(
        eq(agentRuns.farmId, farmId),
        eq(agentRuns.isEval, false),
        isNull(agentRuns.parentRunId),
        gte(agentRuns.startedAt, since),
      ),
    );
  // The run that is asking has already been written down.
  return Math.max(0, (row?.count ?? 0) - 1);
}

function summarise(status: RunStatus, notes: Bilingual[]): Bilingual {
  const unique = notes.filter((note, index) => notes.findIndex((other) => other.en === note.en) === index).slice(0, 3);
  if (unique.length > 0) {
    return { en: unique.map((note) => note.en).join(" · "), ar: unique.map((note) => note.ar).join(" · ") };
  }
  if (status === "failed") return { en: "Stopped on an error. Nothing was changed.", ar: "توقف بسبب خطأ ولم يتغير شيء." };
  if (status === "stopped") return { en: "Stopped early, to be safe.", ar: "توقف مبكراً احتياطاً." };
  return { en: "Answered without changing anything.", ar: "أجاب دون أن يغيّر شيئاً." };
}
