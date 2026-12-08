import { PHOTO_LIMITS, type PhotoRejection } from "./jpeg";
import type { PhotoError } from "./store";

/**
 * Read an uploaded photo from a request without trusting its size.
 * The body is read piece by piece and dropped the moment it passes the limit,
 * so a caller cannot make the server hold a file of any size it likes.
 */
export async function readUpload(request: Request): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; error: PhotoRejection }> {
  const type = (request.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  if (type !== "image/jpeg") return { ok: false, error: "not_jpeg" };
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > PHOTO_LIMITS.maxBytes) return { ok: false, error: "too_large" };
  if (!request.body) return { ok: false, error: "broken" };

  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    total += chunk.value.length;
    if (total > PHOTO_LIMITS.maxBytes) {
      await reader.cancel();
      return { ok: false, error: "too_large" };
    }
    parts.push(chunk.value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return { ok: true, bytes };
}

/** The HTTP status that goes with each reason a photo was not kept. */
export const PHOTO_STATUS: Record<PhotoError, number> = {
  too_large: 413,
  not_jpeg: 415,
  broken: 422,
  dimensions: 422,
  demo: 403,
  product_not_found: 404,
};
