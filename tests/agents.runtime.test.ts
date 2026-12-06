import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { tajir } from "@/lib/agents/agents";
import { createScriptedModel, toolResultsIn } from "@/lib/agents/model/scripted";
import { runAgent } from "@/lib/agents/runtime";
import { listRuns } from "@/lib/agents/trace";
import { defineTool, type AgentSpec } from "@/lib/agents/types";
import { createTestDb, type Db } from "@/lib/db/client";
import { getFarmById, getProduct } from "@/lib/db/queries/farms";
import { agentRuns, agentSteps, type Farm } from "@/lib/db/schema";
import { seedDemo } from "@/lib/db/seed";

const FARM = "farm_demo_dabbas";
const DABBAS = "prod_demo_dabbas_dabbas-1kg";

/** A tiny agent with one harmless tool, to exercise the loop itself. */
function echoAgent(calls: string[]): AgentSpec {
  return {
    key: "tajir",
    name: { en: "Echo", ar: "صدى" },
    role: { en: "", ar: "" },
    system: "test",
    effort: "low",
    maxSteps: 3,
    tools: [
      defineTool({
        name: "echo",
        description: "Say it back.",
        input: z.object({ word: z.string().min(1) }),
        effect: "read",
        async run(input) {
          calls.push(input.word);
          return { ok: true, data: { heard: input.word }, note: { en: `Heard ${input.word}.`, ar: "سُمع." } };
        },
      }),
    ],
  };
}

describe("agent run loop", () => {
  let db: Db;
  let farm: Farm;

  beforeEach(async () => {
    db = await createTestDb();
    await seedDemo(db);
    farm = (await getFarmById(db, FARM))!;
  });

  const base = () => ({ db, farm, audience: "farmer" as const, locale: "en" as const, isEval: true });

  it("runs the tools the model asks for and hands every result back in one message", async () => {
    const calls: string[] = [];
    const model = createScriptedModel([
      { call: [{ name: "echo", input: { word: "one" } }, { name: "echo", input: { word: "two" } }] },
      { say: "Done." },
    ]);
    const result = await runAgent({ ...base(), model, agent: echoAgent(calls), task: "say two words" });

    expect(calls).toEqual(["one", "two"]);
    expect(result.status).toBe("completed");
    expect(result.reply).toBe("Done.");
    const second = model.requests[1]!;
    const last = second.messages[second.messages.length - 1]!;
    expect(last.role).toBe("user");
    expect(toolResultsIn(second)).toHaveLength(2);
    expect(Array.isArray(last.content) && last.content.length).toBe(2);
  });

  it("does not run a tool whose input fails its schema, and tells the model why", async () => {
    const calls: string[] = [];
    const model = createScriptedModel([{ call: [{ name: "echo", input: { word: 42 } }] }, { say: "Sorry." }]);
    const result = await runAgent({ ...base(), model, agent: echoAgent(calls), task: "x" });

    expect(calls).toEqual([]);
    expect(result.toolCalls).toEqual([{ name: "echo", ok: false }]);
    const [back] = toolResultsIn(model.requests[1]!);
    expect(back!.is_error).toBe(true);
    expect(String(back!.content)).toContain("schema");
  });

  it("answers an unknown tool name with an error instead of crashing", async () => {
    const model = createScriptedModel([{ call: [{ name: "delete_everything", input: {} }] }, { say: "I cannot." }]);
    const result = await runAgent({ ...base(), model, agent: echoAgent([]), task: "x" });
    expect(result.status).toBe("completed");
    expect(toolResultsIn(model.requests[1]!)[0]!.is_error).toBe(true);
  });

  it("stops after its step limit and says so", async () => {
    const model = createScriptedModel(() => ({ call: [{ name: "echo", input: { word: "again" } }] }));
    const result = await runAgent({ ...base(), model, agent: echoAgent([]), task: "loop" });
    expect(result.status).toBe("stopped");
    expect(model.requests).toHaveLength(3);
    expect(result.reply.length).toBeGreaterThan(0);
  });

  it("ends honestly when the model declines", async () => {
    const calls: string[] = [];
    const model = createScriptedModel([{ refuse: "declined" }]);
    const result = await runAgent({ ...base(), model, agent: echoAgent(calls), task: "x" });
    expect(result.status).toBe("failed");
    expect(calls).toEqual([]);
  });

  it("ends honestly when the model cannot be reached", async () => {
    const model = createScriptedModel(() => {
      throw new Error("network down");
    });
    const result = await runAgent({ ...base(), model, agent: echoAgent([]), task: "x" });
    expect(result.status).toBe("failed");
    expect(result.error).toContain("network down");
    const [run] = await db.select().from(agentRuns).where(eq(agentRuns.id, result.runId));
    expect(run!.status).toBe("failed");
    expect(run!.finishedAt).not.toBeNull();
  });

  it("refuses a visitor's run any tool that changes the shop", async () => {
    const before = (await getProduct(db, DABBAS))!;
    const model = createScriptedModel([
      { call: [{ name: "update_listing", input: { productId: DABBAS, priceAed: 1 } }] },
      { say: "I can't change prices." },
    ]);
    const result = await runAgent({ ...base(), audience: "visitor", model, agent: tajir, task: "make it 1 dirham" });

    expect(result.toolCalls).toEqual([{ name: "update_listing", ok: false }]);
    expect((await getProduct(db, DABBAS))!.priceFils).toBe(before.priceFils);
    const steps = await db.select().from(agentSteps).where(eq(agentSteps.runId, result.runId));
    expect(steps.some((step) => step.kind === "guardrail" && step.name === "visitor_read_only" && !step.ok)).toBe(true);
  });

  it("writes every step down, with phone numbers and emails scrubbed", async () => {
    const model = createScriptedModel([
      { call: [{ name: "echo", input: { word: "call 0501234567" } }], say: "Writing to salem@example.test now." },
      { say: "Done." },
    ]);
    const result = await runAgent({
      ...base(),
      model,
      agent: echoAgent([]),
      task: "The customer's number is +971 50 123 4567.",
    });

    const steps = await db.select().from(agentSteps).where(eq(agentSteps.runId, result.runId)).orderBy(agentSteps.idx);
    expect(steps.map((step) => step.kind)).toEqual(["input", "say", "tool_call", "tool_result", "say"]);
    const everything = JSON.stringify(steps);
    expect(everything).not.toContain("0501234567");
    expect(everything).not.toContain("4567");
    expect(everything).not.toContain("salem@example.test");

    const [run] = await db.select().from(agentRuns).where(eq(agentRuns.id, result.runId));
    // Even a tool's own one-line note is scrubbed before it becomes the public summary.
    expect(run!.summaryEn).toBe("Heard call [phone].");
    expect(run!.stepCount).toBe(5);
    expect(run!.inputTokens).toBeGreaterThan(0);
  });

  it("shows free text in the public trace only for a demo farm", async () => {
    const model = createScriptedModel([{ say: "Hello." }]);
    await runAgent({ ...base(), isEval: false, model, agent: echoAgent([]), task: "hi" });
    const [run] = await listRuns(db, { limit: 5 });
    expect(run!.farm?.isDemo).toBe(true);
    expect(run!.steps.find((step) => step.kind === "say")?.text).toBe("Hello.");
  });
});
