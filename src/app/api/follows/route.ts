import { getDb } from "@/lib/db/client";
import { followFarm, upsertCustomer } from "@/lib/db/queries/customers";
import { getFarmById } from "@/lib/db/queries/farms";
import { isEmail, normaliseUaePhone } from "@/lib/domain/privacy";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, ok, readJson } from "@/lib/http/respond";
import { followRequestSchema } from "@/lib/http/schemas";
import { fill, getDictionary, pick } from "@/lib/i18n";

export const dynamic = "force-dynamic";

/**
 * "Tell me about the next harvest." The exact sentence the visitor agreed to
 * is stored with the time, so consent can be shown later.
 */
export async function POST(request: Request) {
  if (!allow("follows", clientKey(request), 6)) return fail(429, "rate");

  const body = await readJson(request, followRequestSchema);
  if (!body) return fail(400, "invalid");

  const phone = body.channel === "whatsapp" ? normaliseUaePhone(body.contact) : null;
  const email = body.channel === "email" && isEmail(body.contact) ? body.contact.trim().toLowerCase() : null;
  if (!phone && !email) return fail(400, "invalid");

  const db = await getDb();
  const farm = await getFarmById(db, body.farmId);
  if (!farm || farm.status !== "live") return fail(404, "farm_not_found");

  const t = getDictionary(body.locale);
  const customer = await upsertCustomer(db, { name: body.name, phone, email, locale: body.locale });
  await followFarm(db, {
    customerId: customer.id,
    farmId: farm.id,
    channel: body.channel,
    consentText: fill(t.shop.follow.consent, { farm: pick(body.locale, farm.nameEn, farm.nameAr) }),
    source: body.source?.trim() || "farm_page",
  });
  return ok({}, 201);
}
