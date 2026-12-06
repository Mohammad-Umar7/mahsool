import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { farmMemory } from "@/lib/db/schema";
import { redactText } from "@/lib/domain/privacy";
import { newId } from "@/lib/utils/ids";
import { decideApproval } from "../approvals";
import { farmBrief } from "../context";
import { defineTool } from "../types";

export const MAX_MEMORY_FACTS = 30;

/** A standing fact about the farm, kept between conversations. */
export const remember = defineTool({
  name: "remember",
  description:
    "Save one standing fact about this farm that will matter again: how the farmer packs, which days he delivers, how he likes to be addressed, a price rule he keeps. One fact per topic; saving the same topic again replaces it. Do not save one-off events, and never anything about a customer.",
  input: z.object({
    topic: z.string().min(2).max(40).describe('A short label, e.g. "delivery days" or "packaging".'),
    fact: z.string().min(4).max(200),
  }),
  effect: "write",
  async run(input, ctx) {
    const topic = input.topic.trim().toLowerCase();
    const fact = redactText(input.fact.trim());
    const existing = await ctx.db.select().from(farmMemory).where(eq(farmMemory.farmId, ctx.farm.id));
    const same = existing.find((row) => row.topic === topic);
    if (same) {
      await ctx.db
        .update(farmMemory)
        .set({ fact, runId: ctx.runId, updatedAt: new Date() })
        .where(and(eq(farmMemory.farmId, ctx.farm.id), eq(farmMemory.topic, topic)));
    } else {
      if (existing.length >= MAX_MEMORY_FACTS) {
        return { ok: false, data: { error: "Memory is full. Replace an existing topic instead of adding one." } };
      }
      await ctx.db.insert(farmMemory).values({ id: newId("mem"), farmId: ctx.farm.id, topic, fact, runId: ctx.runId });
    }
    return {
      ok: true,
      data: { saved: topic },
      note: { en: "Remembered a preference for next time.", ar: "حُفظت ملاحظة للمرة القادمة." },
    };
  },
});

/** The current state of the farm, for when an agent wants a fresh look after its own changes. */
export const farmState = defineTool({
  name: "farm_state",
  description:
    "Read the farm's current state again: listings, open orders, what is waiting for the farmer's yes, followers and remembered facts. You are given this at the start; call it only after something has changed.",
  input: z.object({}),
  effect: "read",
  async run(_input, ctx) {
    return { ok: true, data: { state: await farmBrief(ctx.db, ctx.farm, ctx.now) } };
  },
});

/** The orchestrator's way of giving work to a specialist. */
export const handoff = defineTool({
  name: "handoff",
  description:
    "Give one piece of work to a colleague and get their report back. tajir: listings, prices, stock, putting things on or off sale. mandoob: orders and visit requests. mawsim: harvest news and the message to followers. The colleague sees the farm's state but not this conversation, so the brief must carry the farmer's exact words, numbers and names.",
  input: z.object({
    to: z.enum(["tajir", "mandoob", "mawsim"]),
    brief: z.string().min(8).max(1200),
  }),
  effect: "write",
  async run(input, ctx) {
    if (!ctx.delegate) return { ok: false, data: { error: "This agent cannot hand work to others." } };
    const result = await ctx.delegate(input.to, input.brief);
    return {
      ok: result.status !== "failed",
      data: {
        colleague: input.to,
        status: result.status,
        report: result.reply,
        waitingForFarmer: result.approvals.length,
      },
    };
  },
});

/** Relay the farmer's own yes or no to something that was waiting for him. */
export const answerApproval = defineTool({
  name: "answer_approval",
  description:
    "Record the farmer's answer to a question that was waiting for his yes, using its id from the farm state. Approve only when his own words in this message clearly say yes to that specific question. The change is applied by the system the moment you approve.",
  input: z.object({ approvalId: z.string(), decision: z.enum(["approve", "reject"]) }),
  effect: "write",
  async run(input, ctx) {
    if (ctx.audience !== "farmer") {
      const verdict = await ctx.guard({
        outcome: "block",
        rule: "only_the_farmer_approves",
        reason: { en: "Only the farmer's own words can approve.", ar: "لا يوافق إلا المزارع بكلامه." },
      });
      return { ok: false, data: { error: verdict.reason.en } };
    }
    await ctx.guard({
      outcome: "allow",
      rule: "only_the_farmer_approves",
      reason: { en: "The farmer answered in his own words.", ar: "المزارع أجاب بكلامه." },
    });
    const decided = await decideApproval(
      ctx.db,
      input.approvalId,
      input.decision === "approve" ? "approved" : "rejected",
      "farmer:voice",
      ctx.farm.id,
    );
    if (!decided.ok) {
      return { ok: false, data: { error: `Could not record that: ${decided.reason}${decided.detail ? ` (${decided.detail})` : ""}.` } };
    }
    return {
      ok: true,
      data: { decision: input.decision, effect: decided.effect.en },
      note:
        input.decision === "approve"
          ? { en: `The farmer said yes. ${decided.effect.en}`, ar: `وافق المزارع. ${decided.effect.ar}` }
          : { en: "The farmer said no. Nothing was changed.", ar: "رفض المزارع، ولم يتغير شيء." },
    };
  },
});
