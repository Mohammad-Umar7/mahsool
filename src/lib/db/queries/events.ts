import { and, asc, eq } from "drizzle-orm";
import { newId } from "@/lib/utils/ids";
import type { DbOrTx } from "../client";
import { events, type AgentEvent, type EventType } from "../schema";

/**
 * Everything the agents react to goes through this table first. Writing the
 * event in the same transaction as the change that caused it means an agent
 * can never miss an order, and never sees one that was rolled back.
 */
export async function emitEvent(
  db: DbOrTx,
  type: EventType,
  farmId: string | null,
  payload: Record<string, unknown> = {},
): Promise<AgentEvent> {
  const [event] = await db
    .insert(events)
    .values({ id: newId("evt"), type, farmId, payload })
    .returning();
  return event!;
}

export async function getEvent(db: DbOrTx, id: string): Promise<AgentEvent | null> {
  const [event] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  return event ?? null;
}

export async function listPendingEvents(db: DbOrTx, limit = 20): Promise<AgentEvent[]> {
  return db.select().from(events).where(eq(events.status, "pending")).orderBy(asc(events.createdAt)).limit(limit);
}

/** Claim an event for processing. Returns false if something else already took it. */
export async function claimEvent(db: DbOrTx, id: string): Promise<boolean> {
  const claimed = await db
    .update(events)
    .set({ status: "running" })
    .where(and(eq(events.id, id), eq(events.status, "pending")))
    .returning({ id: events.id });
  return claimed.length > 0;
}

export async function finishEvent(
  db: DbOrTx,
  id: string,
  status: "done" | "failed" | "skipped",
  error?: string,
): Promise<void> {
  await db
    .update(events)
    .set({ status, error: error ?? null, processedAt: new Date() })
    .where(eq(events.id, id));
}
