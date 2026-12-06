import { NextResponse } from "next/server";
import { z } from "zod";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, readJson } from "@/lib/http/respond";
import { checkPasscode, HOST_COOKIE, HOST_COOKIE_MAX_AGE, hostEnabled, makeHostToken } from "@/lib/host/session";

export const dynamic = "force-dynamic";

const loginSchema = z.object({ passcode: z.string().min(1).max(200) });

/** Open the host area with the passcode set on the server. A few tries a minute, no more. */
export async function POST(request: Request) {
  if (!allow("host-login", clientKey(request), 5)) return fail(429, "rate");
  if (!hostEnabled()) return fail(503, "host_disabled");
  const body = await readJson(request, loginSchema);
  if (!body || !checkPasscode(body.passcode)) return fail(401, "wrong_passcode");

  const response = NextResponse.json({ ok: true });
  response.cookies.set(HOST_COOKIE, makeHostToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: HOST_COOKIE_MAX_AGE,
  });
  return response;
}
