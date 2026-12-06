import { and, desc, eq, ne } from "drizzle-orm";
import type { Locale } from "@/lib/i18n/config";
import { newId, newVisitCode } from "@/lib/utils/ids";
import type { Db, DbOrTx } from "../client";
import { farms, guides, visits, type Guide, type Visit } from "../schema";
import { upsertCustomer } from "./customers";
import { emitEvent } from "./events";

export const VISIT_SLOTS = ["morning", "afternoon", "sunset"] as const;
export type VisitSlot = (typeof VISIT_SLOTS)[number];

/** A family farm hosts one group per slot. */
export const MAX_PARTY = 8;

export type VisitInput = {
  farmId: string;
  day: string;
  slot: VisitSlot;
  partySize: number;
  notes?: string | null;
  customer: { name: string; phone: string; locale: Locale; emirate?: string | null };
};

export type VisitResult =
  | { ok: true; visit: Visit; eventId: string }
  | { ok: false; problem: "farm_not_found" | "no_visits" | "bad_day" | "slot_taken" | "party_too_large" };

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date in the UAE (UTC+4, no daylight saving), as YYYY-MM-DD. */
export function uaeToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** The next `count` days a visit can be booked, starting tomorrow. */
export function bookableDays(count = 14, now: Date = new Date()): string[] {
  const days: string[] = [];
  for (let offset = 1; offset <= count; offset += 1) {
    days.push(uaeToday(new Date(now.getTime() + offset * 24 * 60 * 60 * 1000)));
  }
  return days;
}

export async function takenSlots(db: DbOrTx, farmId: string): Promise<Array<{ day: string; slot: VisitSlot }>> {
  const rows = await db
    .select({ day: visits.day, slot: visits.slot })
    .from(visits)
    .where(and(eq(visits.farmId, farmId), ne(visits.status, "cancelled")));
  return rows;
}

export async function requestVisit(db: Db, input: VisitInput): Promise<VisitResult> {
  if (!DAY_RE.test(input.day) || !bookableDays(60).includes(input.day)) {
    return { ok: false, problem: "bad_day" };
  }
  if (!Number.isInteger(input.partySize) || input.partySize < 1 || input.partySize > MAX_PARTY) {
    return { ok: false, problem: "party_too_large" };
  }

  return db.transaction(async (tx) => {
    const [farm] = await tx.select().from(farms).where(eq(farms.id, input.farmId)).limit(1);
    if (!farm || farm.status !== "live") return { ok: false as const, problem: "farm_not_found" as const };
    if (!farm.offersVisits) return { ok: false as const, problem: "no_visits" as const };

    const taken = await takenSlots(tx, farm.id);
    if (taken.some((entry) => entry.day === input.day && entry.slot === input.slot)) {
      return { ok: false as const, problem: "slot_taken" as const };
    }

    const customer = await upsertCustomer(tx, input.customer);
    // Pair the visit with a youth guide from the same village when there is one.
    const [guide] = await tx.select().from(guides).where(eq(guides.village, farm.village)).limit(1);

    const [visit] = await tx
      .insert(visits)
      .values({
        id: newId("vis"),
        code: newVisitCode(),
        farmId: farm.id,
        customerId: customer.id,
        guideId: guide?.id ?? null,
        day: input.day,
        slot: input.slot,
        partySize: input.partySize,
        notes: input.notes?.trim() || null,
      })
      .returning();

    const event = await emitEvent(tx, "visit.requested", farm.id, { visitId: visit!.id, code: visit!.code });
    return { ok: true as const, visit: visit!, eventId: event.id };
  });
}

export type VisitDetail = { visit: Visit; guide: Guide | null };

export async function listVisitsForFarm(db: DbOrTx, farmId: string, limit = 30): Promise<VisitDetail[]> {
  const rows = await db
    .select({ visit: visits, guide: guides })
    .from(visits)
    .leftJoin(guides, eq(visits.guideId, guides.id))
    .where(eq(visits.farmId, farmId))
    .orderBy(desc(visits.day))
    .limit(limit);
  return rows;
}

export async function listGuides(db: DbOrTx): Promise<Guide[]> {
  return db.select().from(guides);
}
