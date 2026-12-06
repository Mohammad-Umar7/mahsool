import { loadDesk } from "@/lib/agents/desk";
import { getDb } from "@/lib/db/client";
import { getFarmByVoiceToken } from "@/lib/db/queries/farms";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, ok } from "@/lib/http/respond";

export const dynamic = "force-dynamic";

/** Everything on the farmer's page: the conversation, questions waiting for him, orders, messages to send. */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!allow("desk", `${token}:${clientKey(request)}`, 90)) return fail(429, "rate");
  const db = await getDb();
  const farm = await getFarmByVoiceToken(db, token);
  if (!farm) return fail(404, "farm_not_found");
  return ok({ state: await loadDesk(db, farm) });
}
