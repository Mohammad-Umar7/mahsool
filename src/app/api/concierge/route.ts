import { z } from "zod";
import { getModel } from "@/lib/agents/model";
import { askConcierge } from "@/lib/agents/orchestrator";
import { getDb } from "@/lib/db/client";
import { getFarmById } from "@/lib/db/queries/farms";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, ok, readJson } from "@/lib/http/respond";
import { localeSchema } from "@/lib/http/schemas";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const askSchema = z.object({
  farmId: z.string().trim().min(1).max(64),
  threadId: z.string().trim().max(64).optional().nullable(),
  message: z.string().trim().min(1).max(600),
  locale: localeSchema,
});

/** A visitor asks the farm's host a question. The host can read the shop and suggest; it cannot change anything. */
export async function POST(request: Request) {
  if (!allow("concierge", clientKey(request), 10)) return fail(429, "rate");
  const body = await readJson(request, askSchema);
  if (!body) return fail(400, "invalid");

  const model = getModel();
  if (!model) return fail(503, "offline");

  const db = await getDb();
  const farm = await getFarmById(db, body.farmId);
  if (!farm || farm.status !== "live") return fail(404, "farm_not_found");

  const turn = await askConcierge({ db, model }, farm, {
    threadId: body.threadId ?? null,
    message: body.message,
    locale: body.locale,
  });
  if (turn.status === "failed") return fail(502, "agent_failed", { threadId: turn.threadId, reply: turn.reply });
  return ok({ threadId: turn.threadId, reply: turn.reply, cards: turn.cards });
}
