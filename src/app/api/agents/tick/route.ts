import { getModel } from "@/lib/agents/model";
import { processPendingEvents } from "@/lib/agents/orchestrator";
import { getDb } from "@/lib/db/client";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, ok } from "@/lib/http/respond";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Work through events that are waiting (orders, visit requests, voice notes
 * left while the agents were offline). Called by a scheduler, or by hand.
 * When CRON_SECRET is set, only a caller that knows it may run this.
 */
async function tick(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    if (request.headers.get("authorization") !== `Bearer ${secret}`) return fail(401, "unauthorized");
  } else if (!allow("tick", clientKey(request), 4)) {
    return fail(429, "rate");
  }
  const outcome = await processPendingEvents({ db: await getDb(), model: getModel() }, 5);
  return ok(outcome);
}

export const GET = tick;
export const POST = tick;
