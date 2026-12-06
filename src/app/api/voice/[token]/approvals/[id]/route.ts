import { z } from "zod";
import { decideApproval } from "@/lib/agents/approvals";
import { getDb } from "@/lib/db/client";
import { getFarmByVoiceToken } from "@/lib/db/queries/farms";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, ok, readJson } from "@/lib/http/respond";

export const dynamic = "force-dynamic";

const decisionSchema = z.object({ decision: z.enum(["approve", "reject"]) });

/** The farmer taps yes or no. Code applies exactly what was asked; no model is involved. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  if (!allow("approve", `${token}:${clientKey(request)}`, 30)) return fail(429, "rate");
  const body = await readJson(request, decisionSchema);
  if (!body) return fail(400, "invalid");

  const db = await getDb();
  const farm = await getFarmByVoiceToken(db, token);
  if (!farm) return fail(404, "farm_not_found");

  const decision = await decideApproval(db, id, body.decision === "approve" ? "approved" : "rejected", "farmer:tap", farm.id);
  if (!decision.ok) return fail(decision.reason === "not_found" ? 404 : 409, decision.reason);
  return ok({ status: decision.approval.status, effect: decision.effect });
}
