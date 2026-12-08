import { customAlphabet } from "nanoid";

const idAlphabet = "0123456789abcdefghijklmnopqrstuvwxyz";
// No 0/O, 1/I/L: these codes are read aloud and typed from a paper slip.
const codeAlphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

const makeId = customAlphabet(idAlphabet, 16);
const makeCode = customAlphabet(codeAlphabet, 5);
const makeToken = customAlphabet(idAlphabet, 28);

export type IdPrefix =
  | "farm"
  | "prod"
  | "photo"
  | "harv"
  | "guide"
  | "cust"
  | "fol"
  | "ord"
  | "item"
  | "oev"
  | "vis"
  | "msg"
  | "evt"
  | "run"
  | "step"
  | "apr"
  | "out"
  | "mem"
  | "thr";

export function newId(prefix: IdPrefix): string {
  return `${prefix}_${makeId()}`;
}

/** Order code shown to people, e.g. MH-7K2QX. */
export function newOrderCode(): string {
  return `MH-${makeCode()}`;
}

/** Visit code shown to people, e.g. VS-4HRMC. */
export function newVisitCode(): string {
  return `VS-${makeCode()}`;
}

/** Unguessable secret for links (farmer voice page, unsubscribe). */
export function newToken(): string {
  return makeToken();
}

/** Short code printed as a QR on a stall. */
export function newStallCode(): string {
  return makeCode().toLowerCase();
}
