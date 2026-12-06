import { getDb } from "@/lib/db/client";
import { resetDemo } from "@/lib/db/queries/host";
import { fail, ok } from "@/lib/http/respond";
import { isHost } from "@/lib/host/session";

export const dynamic = "force-dynamic";

/** Put the demo farms back as they were. Real farms and their orders are not touched. */
export async function POST() {
  if (!(await isHost())) return fail(401, "unauthorized");
  const farms = await resetDemo(await getDb());
  return ok({ farms });
}
