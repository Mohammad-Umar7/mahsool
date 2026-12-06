import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { createFarm } from "@/lib/db/queries/host";
import { getVillage } from "@/lib/domain/liwa";
import { normaliseUaePhone } from "@/lib/domain/privacy";
import { fail, ok, readJson } from "@/lib/http/respond";
import { isHost } from "@/lib/host/session";
import { aedToFils } from "@/lib/utils/money";

export const dynamic = "force-dynamic";

const text = (max: number) => z.string().trim().max(max);

const farmSchema = z.object({
  nameEn: text(60).min(2),
  nameAr: text(60).min(2),
  village: text(40).min(1),
  farmerName: text(60).min(2),
  farmerPhone: text(24).optional().nullable(),
  taglineEn: text(140).optional(),
  taglineAr: text(140).optional(),
  storyEn: text(700).optional(),
  storyAr: text(700).optional(),
  palmCount: z.number().int().min(1).max(100_000).optional().nullable(),
  foundedYear: z.number().int().min(1800).max(2100).optional().nullable(),
  deliveryAed: z.number().min(0).max(500).optional(),
  offersVisits: z.boolean().optional(),
});

/** Bring a real farm on. Only the host can do this. */
export async function POST(request: Request) {
  if (!(await isHost())) return fail(401, "unauthorized");
  const body = await readJson(request, farmSchema);
  if (!body) return fail(400, "invalid");
  if (!getVillage(body.village)) return fail(400, "village");
  const phone = body.farmerPhone ? normaliseUaePhone(body.farmerPhone) : null;
  if (body.farmerPhone && !phone) return fail(400, "phone");

  const farm = await createFarm(await getDb(), {
    ...body,
    farmerPhone: phone,
    deliveryFils: body.deliveryAed === undefined ? undefined : aedToFils(body.deliveryAed),
  });
  return ok({ farm: { id: farm.id, slug: farm.slug, voiceToken: farm.voiceToken, stallCode: farm.stallCode } }, 201);
}
