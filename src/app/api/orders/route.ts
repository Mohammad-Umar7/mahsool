import { after } from "next/server";
import { reactToEvent } from "@/lib/agents/react";
import { getDb } from "@/lib/db/client";
import { getFarmById } from "@/lib/db/queries/farms";
import { createOrder } from "@/lib/db/queries/orders";
import { isEmirate } from "@/lib/domain/liwa";
import { isEmail, normaliseUaePhone } from "@/lib/domain/privacy";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, ok, readJson } from "@/lib/http/respond";
import { orderRequestSchema } from "@/lib/http/schemas";
import { fill, getDictionary, pick } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Place an order request. The farm is paid directly; no card is handled here. */
export async function POST(request: Request) {
  if (!allow("orders", clientKey(request), 8)) return fail(429, "rate");

  const body = await readJson(request, orderRequestSchema);
  if (!body) return fail(400, "invalid");

  const phone = normaliseUaePhone(body.customer.phone);
  if (!phone) return fail(400, "phone");
  const email = body.customer.email?.trim() || null;
  if (email && !isEmail(email)) return fail(400, "email");
  if (!isEmirate(body.customer.emirate)) return fail(400, "invalid");
  const address = body.address?.trim() || null;
  if (body.fulfilment === "delivery" && (!address || address.length < 6)) return fail(400, "address");
  // A harvest message by email needs an email address.
  const follow = body.follow && (body.follow.channel === "whatsapp" || email) ? body.follow : null;

  const db = await getDb();
  const farm = await getFarmById(db, body.farmId);
  if (!farm) return fail(404, "farm_not_found");

  const t = getDictionary(body.locale);
  const result = await createOrder(db, {
    farmId: farm.id,
    lines: body.lines,
    customer: { name: body.customer.name, phone, email, locale: body.locale, emirate: body.customer.emirate },
    fulfilment: body.fulfilment,
    address: body.fulfilment === "delivery" ? address : null,
    notes: body.notes?.trim() || null,
    payment: body.payment,
    source: body.source?.trim() || "web",
    follow: follow
      ? {
          channel: follow.channel,
          consentText: fill(t.shop.checkout.consent, { farm: pick(body.locale, farm.nameEn, farm.nameAr) }),
        }
      : null,
  });

  if (!result.ok) {
    const { problem } = result;
    if (problem.code === "out_of_stock") {
      return fail(409, problem.code, {
        productId: problem.productId,
        name: pick(body.locale, problem.nameEn, problem.nameAr),
        available: problem.available,
      });
    }
    return fail(problem.code === "farm_not_found" ? 404 : 409, problem.code);
  }

  // Once the visitor has their answer, Mandoob tells the farmer about the order.
  after(() => reactToEvent(result.eventId));
  return ok({ code: result.order.code, eventId: result.eventId }, 201);
}
