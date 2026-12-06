import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * The host area is for the team running the pilot. It opens only with the
 * passcode set on the server; with no passcode set it stays closed.
 */
export const HOST_COOKIE = "mahsool_host";
const HOURS = 12;

export function hostEnabled(): boolean {
  return Boolean(process.env.HOST_PASSCODE?.trim());
}

function secret(): string {
  return process.env.MAHSOOL_SECRET?.trim() || `host:${process.env.HOST_PASSCODE?.trim() ?? ""}`;
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

function same(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function checkPasscode(candidate: string): boolean {
  const real = process.env.HOST_PASSCODE?.trim();
  return Boolean(real) && same(sign(candidate.trim()), sign(real!));
}

/** A signed "good until" stamp. Nothing about the person is stored. */
export function makeHostToken(now: number = Date.now()): string {
  const until = String(now + HOURS * 60 * 60 * 1000);
  return `${until}.${sign(until)}`;
}

export function validHostToken(token: string | undefined, now: number = Date.now()): boolean {
  if (!token || !hostEnabled()) return false;
  const [until, mark] = token.split(".");
  if (!until || !mark || !same(mark, sign(until))) return false;
  return Number(until) > now;
}

export async function isHost(): Promise<boolean> {
  return validHostToken((await cookies()).get(HOST_COOKIE)?.value);
}

export const HOST_COOKIE_MAX_AGE = HOURS * 60 * 60;
