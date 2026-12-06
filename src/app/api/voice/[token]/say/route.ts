import { z } from "zod";
import { getModel } from "@/lib/agents/model";
import { handleFarmerMessage } from "@/lib/agents/orchestrator";
import { endTurn, takeTurn } from "@/lib/agents/react";
import { getDb } from "@/lib/db/client";
import { getFarmByVoiceToken } from "@/lib/db/queries/farms";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, readJson } from "@/lib/http/respond";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const saySchema = z.object({
  text: z.string().trim().min(1).max(2000),
  via: z.enum(["voice", "text"]),
});

/**
 * The farmer says something. The answer is streamed line by line (NDJSON):
 * one `step` line for each thing an agent does, then one `done` line.
 */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!allow("say", `${token}:${clientKey(request)}`, 20)) return fail(429, "rate");
  const body = await readJson(request, saySchema);
  if (!body) return fail(400, "invalid");

  const db = await getDb();
  const farm = await getFarmByVoiceToken(db, token);
  if (!farm) return fail(404, "farm_not_found");
  if (!takeTurn(farm.id)) return fail(409, "busy");

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // If the phone goes away mid-run the agents still finish; the reply is saved either way.
      const send = (line: unknown) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
        } catch {
          /* the reader has gone */
        }
      };
      try {
        const turn = await handleFarmerMessage(
          { db, model: getModel(), onStep: (step) => send({ type: "step", step }) },
          farm,
          body,
        );
        send({
          type: "done",
          offline: turn.offline,
          status: turn.result?.status ?? "offline",
          approvals: turn.result?.approvals ?? [],
          reply: { id: turn.reply.id, text: turn.reply.text, agent: turn.reply.agent, via: turn.reply.via },
        });
      } catch {
        send({ type: "error" });
      } finally {
        endTurn(farm.id);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
