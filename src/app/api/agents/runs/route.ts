import { agentsOnline, modelId } from "@/lib/agents/model";
import { listRuns } from "@/lib/agents/trace";
import { getDb } from "@/lib/db/client";
import { listPendingEvents } from "@/lib/db/queries/events";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, ok } from "@/lib/http/respond";

export const dynamic = "force-dynamic";

/** The public trace: which agent did what, in order. Free text only for demo farms. */
export async function GET(request: Request) {
  if (!allow("runs", clientKey(request), 60)) return fail(429, "rate");
  const db = await getDb();
  const [runs, pending] = await Promise.all([listRuns(db, { limit: 24 }), listPendingEvents(db, 50)]);
  return ok({
    online: agentsOnline(),
    model: modelId(),
    runs,
    waiting: pending.length,
  });
}
