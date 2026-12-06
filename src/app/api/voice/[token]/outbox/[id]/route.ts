import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { getFarmByVoiceToken } from "@/lib/db/queries/farms";
import { outbox } from "@/lib/db/schema";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, ok } from "@/lib/http/respond";

export const dynamic = "force-dynamic";

/**
 * The farmer says he sent a message himself, from his own phone.
 * Only a message that was approved and is waiting ("ready") can be ticked off.
 */
export async function POST(request: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  if (!allow("outbox", `${token}:${clientKey(request)}`, 60)) return fail(429, "rate");
  const db = await getDb();
  const farm = await getFarmByVoiceToken(db, token);
  if (!farm) return fail(404, "farm_not_found");

  const [updated] = await db
    .update(outbox)
    .set({ status: "sent", sentAt: new Date(), reason: "Sent by the farmer from his own phone." })
    .where(and(eq(outbox.id, id), eq(outbox.farmId, farm.id), eq(outbox.status, "ready")))
    .returning({ id: outbox.id });
  if (!updated) return fail(409, "not_ready");
  return ok({ status: "sent" });
}
