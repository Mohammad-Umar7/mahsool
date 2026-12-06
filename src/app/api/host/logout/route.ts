import { NextResponse } from "next/server";
import { HOST_COOKIE } from "@/lib/host/session";

export const dynamic = "force-dynamic";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(HOST_COOKIE);
  return response;
}
