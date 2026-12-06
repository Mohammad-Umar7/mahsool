import type Anthropic from "@anthropic-ai/sdk";
import { desc, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { claimEvent, emitEvent, finishEvent, listPendingEvents } from "@/lib/db/queries/events";
import { getFarmById, listAllProducts } from "@/lib/db/queries/farms";
import { getOrderById } from "@/lib/db/queries/orders";
import {
  conciergeThreads,
  farmerMessages,
  visits,
  type AgentEvent,
  type AgentKey,
  type Farm,
  type FarmerMessage,
} from "@/lib/db/schema";
import type { Locale } from "@/lib/i18n";
import { newId } from "@/lib/utils/ids";
import { AGENTS, majlis, mandoob, mudheef } from "./agents";
import { farmBrief } from "./context";
import { runAgent } from "./runtime";
import { orderView } from "./tools/orders";
import type { DelegateResult, LiveStep, Model, RunResult, UiCard } from "./types";

type Deps = {
  db: Db;
  model: Model;
  onStep?: (step: LiveStep) => void;
  isEval?: boolean;
  now?: Date;
};

/** What the farmer is told when there is no model to think with. Nothing is pretended. */
export const OFFLINE_REPLY = {
  ar: "الوكيل غير متصل الآن. حفظتُ رسالتك، وسأنفّذها حين يعود الاتصال.",
  en: "The agent is offline right now. Your message is saved and will be handled when it is back.",
};

const LOW_STOCK = 3;
const HISTORY_TURNS = 12;

/* -------------------------------------------------------------------------- */
/* The farmer speaks                                                           */
/* -------------------------------------------------------------------------- */

function delegateFor(deps: Deps, farm: Farm, locale: Locale) {
  return async (to: AgentKey, brief: string, parentRunId: string): Promise<DelegateResult> => {
    const state = await farmBrief(deps.db, farm, deps.now ?? new Date());
    const result = await runAgent({
      db: deps.db,
      farm,
      model: deps.model,
      agent: AGENTS[to],
      // The specialist acts on the farmer's own instruction, relayed by Majlis.
      audience: "farmer",
      locale,
      task: `${state}\n\nBrief from Majlis:\n${brief}`,
      parentRunId,
      isEval: deps.isEval,
      now: deps.now,
      onStep: deps.onStep,
    });
    return {
      runId: result.runId,
      status: result.status,
      reply: result.reply,
      notes: result.notes,
      approvals: result.approvals,
      cards: result.cards,
    };
  };
}

async function conversation(db: Db, farmId: string, before?: string): Promise<Anthropic.Beta.BetaMessageParam[]> {
  const rows = await db
    .select()
    .from(farmerMessages)
    .where(eq(farmerMessages.farmId, farmId))
    .orderBy(desc(farmerMessages.createdAt))
    .limit(HISTORY_TURNS + 1);
  const turns = rows
    .filter((row) => row.id !== before && row.via !== "system")
    .reverse()
    .map((row): Anthropic.Beta.BetaMessageParam => ({ role: row.role === "farmer" ? "user" : "assistant", content: row.text }));
  // A conversation handed to the model starts with the farmer.
  while (turns.length > 0 && turns[0]!.role !== "user") turns.shift();
  return turns;
}

function looksArabic(text: string): boolean {
  return /[؀-ۿ]/.test(text);
}

export type FarmerTurn = {
  message: FarmerMessage;
  reply: FarmerMessage;
  result: RunResult | null;
  offline: boolean;
};

/** Take what the farmer said, let the agents act on it, and store the answer he will hear. */
export async function handleFarmerMessage(
  deps: Omit<Deps, "model"> & { model: Model | null },
  farm: Farm,
  input: { text: string; via: "voice" | "text" },
): Promise<FarmerTurn> {
  const { db } = deps;
  const text = input.text.trim().slice(0, 2000);
  const locale: Locale = looksArabic(text) ? "ar" : "en";
  const [message] = await db
    .insert(farmerMessages)
    .values({ id: newId("msg"), farmId: farm.id, role: "farmer", via: input.via, text })
    .returning();
  const event = await emitEvent(db, "farmer.message", farm.id, { messageId: message!.id });

  if (!deps.model) {
    // The event stays pending, so the message is picked up when the agents are back.
    const [reply] = await db
      .insert(farmerMessages)
      .values({ id: newId("msg"), farmId: farm.id, role: "agent", via: "system", text: OFFLINE_REPLY[locale] })
      .returning();
    return { message: message!, reply: reply!, result: null, offline: true };
  }

  await claimEvent(db, event.id);
  const result = await answerFarmer({ ...deps, model: deps.model }, farm, message!, event.id, locale);
  const reply = await saveReply(db, farm.id, result, "majlis");
  await finishEvent(db, event.id, result.status === "failed" ? "failed" : "done", result.error);
  return { message: message!, reply, result, offline: false };
}

async function answerFarmer(deps: Deps, farm: Farm, message: FarmerMessage, eventId: string, locale: Locale) {
  const now = deps.now ?? new Date();
  const state = await farmBrief(deps.db, farm, now);
  return runAgent({
    db: deps.db,
    farm,
    model: deps.model,
    agent: majlis,
    audience: "farmer",
    locale,
    history: await conversation(deps.db, farm.id, message.id),
    task: `${state}\n\nThe farmer says (${message.via === "voice" ? "voice note, machine-transcribed" : "typed"}):\n${message.text}`,
    eventId,
    isEval: deps.isEval,
    now,
    onStep: deps.onStep,
    delegate: delegateFor(deps, farm, locale),
  });
}

async function saveReply(db: Db, farmId: string, result: RunResult, agent: AgentKey): Promise<FarmerMessage> {
  const [reply] = await db
    .insert(farmerMessages)
    .values({
      id: newId("msg"),
      farmId,
      role: "agent",
      via: "text",
      text: result.reply || "…",
      agent,
      runId: result.runId,
    })
    .returning();
  return reply!;
}

/* -------------------------------------------------------------------------- */
/* Something happened in the shop                                              */
/* -------------------------------------------------------------------------- */

export type EventOutcome = { status: "done" | "failed" | "skipped"; result: RunResult | null };

/** Let the right agent react to one event that has already been claimed. */
export async function handleEvent(deps: Deps, event: AgentEvent): Promise<EventOutcome> {
  const { db } = deps;
  const farm = event.farmId ? await getFarmById(db, event.farmId) : null;
  if (!farm) {
    await finishEvent(db, event.id, "skipped", "no farm");
    return { status: "skipped", result: null };
  }
  const now = deps.now ?? new Date();
  const payload = event.payload as Record<string, string | undefined>;
  let result: RunResult | null = null;

  if (event.type === "order.created" && payload.orderId) {
    const detail = await getOrderById(db, payload.orderId);
    if (detail && detail.order.status === "requested") {
      const low = (await listAllProducts(db, farm.id))
        .filter((product) => product.status === "live" && product.stock <= LOW_STOCK)
        .map((product) => `${product.nameEn}: ${product.stock} left`);
      result = await runAgent({
        db,
        farm,
        model: deps.model,
        agent: mandoob,
        audience: "system",
        locale: "ar",
        task:
          `${await farmBrief(db, farm, now)}\n\nNote from the system: a new order request has just arrived while the farmer was away.\n` +
          `${JSON.stringify(orderView(detail))}\n` +
          (low.length > 0 ? `Listings running low after this order: ${low.join("; ")}.\n` : "") +
          `Ask the farmer to accept it, and tell him about it.`,
        eventId: event.id,
        isEval: deps.isEval,
        now,
        onStep: deps.onStep,
      });
      await saveReply(db, farm.id, result, "mandoob");
    }
  } else if (event.type === "visit.requested" && payload.visitId) {
    const [visit] = await db.select().from(visits).where(eq(visits.id, payload.visitId)).limit(1);
    if (visit && visit.status === "requested") {
      result = await runAgent({
        db,
        farm,
        model: deps.model,
        agent: mandoob,
        audience: "system",
        locale: "ar",
        task:
          `${await farmBrief(db, farm, now)}\n\nNote from the system: a visitor has just asked to visit the farm.\n` +
          `${JSON.stringify({ code: visit.code, day: visit.day, slot: visit.slot, partySize: visit.partySize })}\n` +
          `Ask the farmer whether he will host them, and tell him about it.`,
        eventId: event.id,
        isEval: deps.isEval,
        now,
        onStep: deps.onStep,
      });
      await saveReply(db, farm.id, result, "mandoob");
    }
  } else if (event.type === "farmer.message" && payload.messageId) {
    // A voice note that arrived while the agents were offline.
    const [message] = await db.select().from(farmerMessages).where(eq(farmerMessages.id, payload.messageId)).limit(1);
    const fresh = message && now.getTime() - message.createdAt.getTime() < 24 * 60 * 60 * 1000;
    if (message && fresh) {
      result = await answerFarmer(deps, farm, message, event.id, looksArabic(message.text) ? "ar" : "en");
      await saveReply(db, farm.id, result, "majlis");
    }
  }

  if (!result) {
    await finishEvent(db, event.id, "skipped");
    return { status: "skipped", result: null };
  }
  const status = result.status === "failed" ? "failed" : "done";
  await finishEvent(db, event.id, status, result.error);
  return { status, result };
}

/** Work through events that are waiting. Does nothing, honestly, when there is no model. */
export async function processPendingEvents(
  deps: Omit<Deps, "model"> & { model: Model | null },
  limit = 5,
): Promise<{ offline: boolean; handled: number; waiting: number }> {
  const pending = await listPendingEvents(deps.db, 50);
  if (!deps.model) return { offline: true, handled: 0, waiting: pending.length };
  let handled = 0;
  for (const event of pending.slice(0, limit)) {
    if (!(await claimEvent(deps.db, event.id))) continue;
    try {
      await handleEvent({ ...deps, model: deps.model }, event);
    } catch (error) {
      await finishEvent(deps.db, event.id, "failed", error instanceof Error ? error.message : "unknown");
    }
    handled += 1;
  }
  return { offline: false, handled, waiting: Math.max(0, pending.length - handled) };
}

/* -------------------------------------------------------------------------- */
/* A visitor asks the host                                                     */
/* -------------------------------------------------------------------------- */

export type ConciergeTurn = { threadId: string; reply: string; cards: UiCard[]; status: RunResult["status"] };

const THREAD_LIMIT = 30;

export async function askConcierge(
  deps: Deps,
  farm: Farm,
  input: { threadId?: string | null; message: string; locale: Locale },
): Promise<ConciergeTurn> {
  const { db } = deps;
  const text = input.message.trim().slice(0, 600);
  const [existing] = input.threadId
    ? await db.select().from(conciergeThreads).where(eq(conciergeThreads.id, input.threadId)).limit(1)
    : [];
  const thread = existing && existing.farmId === farm.id ? existing : null;
  const past = thread?.messages ?? [];

  const result = await runAgent({
    db,
    farm,
    model: deps.model,
    agent: mudheef,
    audience: "visitor",
    locale: input.locale,
    history: past
      .slice(-10)
      .map((turn): Anthropic.Beta.BetaMessageParam => ({ role: turn.role, content: turn.text })),
    task: `The visitor is on the page of ${farm.nameEn} (${farm.nameAr}) and reads ${input.locale === "ar" ? "Arabic" : "English"}.\n\nThe visitor writes:\n${text}`,
    isEval: deps.isEval,
    now: deps.now,
    onStep: deps.onStep,
  });

  const at = (deps.now ?? new Date()).toISOString();
  const messages = [
    ...past,
    { role: "user" as const, text, at },
    { role: "assistant" as const, text: result.reply, at },
  ].slice(-THREAD_LIMIT);
  let threadId = thread?.id;
  if (threadId) {
    await db.update(conciergeThreads).set({ messages, updatedAt: new Date() }).where(eq(conciergeThreads.id, threadId));
  } else {
    threadId = newId("thr");
    await db.insert(conciergeThreads).values({ id: threadId, farmId: farm.id, locale: input.locale, messages });
  }
  return { threadId, reply: result.reply, cards: result.cards, status: result.status };
}
