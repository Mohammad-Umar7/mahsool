import { getDb } from "@/lib/db/client";
import { readPhoto } from "@/lib/photos/store";

export const dynamic = "force-dynamic";

/**
 * A farmer's photo, for the shop. The id is random and a photo is never
 * edited, so browsers may keep it for a year.
 *
 * The headers say three times over that this is a picture and nothing else:
 * the type is fixed, the browser may not guess another one, and if the bytes
 * were ever opened as a page, nothing in them could run.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const photo = await readPhoto(await getDb(), id);
  if (!photo) return new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
  return new Response(photo.bytes as BodyInit, {
    headers: {
      "content-type": photo.mime,
      "content-length": String(photo.bytes.length),
      "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": 'inline; filename="photo.jpg"',
    },
  });
}
