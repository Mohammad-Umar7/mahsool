import { getModel } from "@/lib/agents/model";
import { processPendingEvents } from "@/lib/agents/orchestrator";
import { getDb } from "@/lib/db/client";
import { fail, ok } from "@/lib/http/respond";
import { isHost } from "@/lib/host/session";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** The host asks the agents to work through whatever is waiting. */
export async function POST() {
  if (!(await isHost())) return fail(401, "unauthorized");
  return ok(await processPendingEvents({ db: await getDb(), model: getModel() }, 5));
}
