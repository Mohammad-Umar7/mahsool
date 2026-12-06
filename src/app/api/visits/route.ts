import { after } from "next/server";
import { reactToEvent } from "@/lib/agents/react";
import { getDb } from "@/lib/db/client";
import { MAX_PARTY, requestVisit } from "@/lib/db/queries/visits";
import { normaliseUaePhone } from "@/lib/domain/privacy";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, ok, readJson } from "@/lib/http/respond";
import { visitRequestSchema } from "@/lib/http/schemas";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Ask to visit a farm. The farmer confirms; nothing is booked automatically. */
export async function POST(request: Request) {
  if (!allow("visits", clientKey(request), 6)) return fail(429, "rate");

  const body = await readJson(request, visitRequestSchema);
  if (!body) return fail(400, "invalid");
  const phone = normaliseUaePhone(body.customer.phone);
  if (!phone) return fail(400, "invalid");

  const result = await requestVisit(await getDb(), {
    farmId: body.farmId,
    day: body.day,
    slot: body.slot,
    partySize: body.partySize,
    notes: body.notes?.trim() || null,
    customer: { name: body.customer.name, phone, locale: body.locale },
  });

  if (!result.ok) {
    return fail(result.problem === "farm_not_found" ? 404 : 409, result.problem, { max: MAX_PARTY });
  }
  // Once the visitor has their answer, Mandoob asks the farmer whether he will host them.
  after(() => reactToEvent(result.eventId));
  return ok({ code: result.visit.code, eventId: result.eventId }, 201);
}
