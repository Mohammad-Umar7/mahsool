/**
 * Helpers that keep personal details out of places they do not belong:
 * public agent traces, the concierge, logs.
 */

/** "+971 50 123 4567" -> "+971 •• ••• ••67" */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "••••";
  return `${phone.trim().startsWith("+") ? "+" : ""}${digits.slice(0, 3)} •• ••• ••${digits.slice(-2)}`;
}

/** "salem@example.com" -> "s••••@example.com" */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return "";
  const [user = "", domain = ""] = email.split("@");
  if (!domain) return "••••";
  return `${user.slice(0, 1)}••••@${domain}`;
}

/** "Salem Al Example" -> "Salem A." */
export function maskName(name: string | null | undefined): string {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  const first = parts[0] ?? "";
  const last = parts.length > 1 ? `${(parts[parts.length - 1] ?? "").slice(0, 1)}.` : "";
  return `${first} ${last}`.trim();
}

const PHONE_RE = /(?:\+|00)?\d[\d\s().-]{7,}\d/g;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/g;

/** Scrub phone numbers and emails out of free text before it is shown publicly. */
export function redactText(text: string): string {
  return text.replace(EMAIL_RE, "[email]").replace(PHONE_RE, (match) => {
    // Leave prices, quantities and short codes alone.
    const digits = match.replace(/\D/g, "");
    return digits.length >= 9 ? "[phone]" : match;
  });
}

const PRIVATE_KEYS = new Set([
  "phone",
  "email",
  "address",
  "farmerPhone",
  "customerName",
  "name",
  "to",
  "voiceToken",
  "token",
]);

/** Deep-copy a value, masking private fields and scrubbing strings. */
export function redactData<T>(value: T, depth = 0): T {
  if (depth > 6) return value;
  if (typeof value === "string") return redactText(value) as T;
  if (Array.isArray(value)) return value.map((item) => redactData(item, depth + 1)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      if (PRIVATE_KEYS.has(key) && typeof inner === "string" && inner) {
        out[key] =
          key === "email" ? maskEmail(inner) : key === "phone" || key === "farmerPhone" ? maskPhone(inner) : "•••";
      } else {
        out[key] = redactData(inner, depth + 1);
      }
    }
    return out as T;
  }
  return value;
}

/** Normalise a UAE mobile number to +9715XXXXXXXX. Returns null if it does not look like one. */
export function normaliseUaePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let rest = digits;
  if (rest.startsWith("00971")) rest = rest.slice(5);
  else if (rest.startsWith("971")) rest = rest.slice(3);
  else if (rest.startsWith("0")) rest = rest.slice(1);
  if (/^5\d{8}$/.test(rest)) return `+971${rest}`;
  return null;
}

export function isEmail(input: string): boolean {
  return /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(input.trim());
}
