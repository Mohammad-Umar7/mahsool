import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { getFarmByVoiceToken } from "@/lib/db/queries/farms";
import { getOrderByCode, setOrderStatus } from "@/lib/db/queries/orders";
import { ORDER_STATUSES } from "@/lib/db/schema";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, ok, readJson } from "@/lib/http/respond";

export const dynamic = "force-dynamic";

const moveSchema = z.object({ to: z.enum(ORDER_STATUSES) });

/** The farmer moves one of his own orders along with a tap: packed, on the way, delivered. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string; code: string }> }) {
  const { token, code } = await params;
  if (!allow("order-move", `${token}:${clientKey(request)}`, 30)) return fail(429, "rate");
  const body = await readJson(request, moveSchema);
  if (!body) return fail(400, "invalid");

  const db = await getDb();
  const farm = await getFarmByVoiceToken(db, token);
  if (!farm) return fail(404, "farm_not_found");
  const detail = await getOrderByCode(db, code);
  if (!detail || detail.order.farmId !== farm.id) return fail(404, "order_not_found");

  const change = await setOrderStatus(db, detail.order.id, body.to, "farmer");
  if (!change.ok) return fail(409, change.reason);
  return ok({ status: change.order.status });
}
