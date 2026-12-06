import { getDb } from "@/lib/db/client";
import { claimEvent, finishEvent, getEvent } from "@/lib/db/queries/events";
import { getModel } from "./model";
import { handleEvent } from "./orchestrator";

/**
 * React to one event right after the request that caused it has been answered.
 * A new order should reach the farmer without anyone pressing a button.
 * When the agents are offline the event simply stays in the queue.
 */
export async function reactToEvent(eventId: string): Promise<void> {
  const model = getModel();
  if (!model) return;
  const db = await getDb();
  const event = await getEvent(db, eventId);
  if (!event || !(await claimEvent(db, event.id))) return;
  try {
    await handleEvent({ db, model }, event);
  } catch (error) {
    await finishEvent(db, event.id, "failed", error instanceof Error ? error.message : "unknown");
  }
}

/* One run at a time per farm, so two taps cannot race each other on the same shop. */
const busy = new Set<string>();

export function takeTurn(farmId: string): boolean {
  if (busy.has(farmId)) return false;
  busy.add(farmId);
  return true;
}

export function endTurn(farmId: string): void {
  busy.delete(farmId);
}
