import { and, eq } from "drizzle-orm";
import type { Db, DbOrTx } from "@/lib/db/client";
import { farms, photos, products, type Farm } from "@/lib/db/schema";
import { newId } from "@/lib/utils/ids";
import { cleanJpeg, type PhotoRejection } from "./jpeg";
import { PHOTO_ID } from "./url";

/** What a photo is of: one product on the shelf, or the farm itself (its card). */
export type PhotoTarget = { kind: "product"; productId: string } | { kind: "cover" };

export type PhotoError = PhotoRejection | "demo" | "product_not_found";

export type SavedPhoto =
  | { ok: true; photoId: string; width: number; height: number; bytes: number }
  | { ok: false; error: PhotoError };

export type PhotoOptions = {
  /** True when the pilot team is signed in. Only then does a demo farm keep a photo. */
  asHost?: boolean;
};

/**
 * A demo farm's desk link is public, so anyone could put any picture on the
 * site through it. A demo farm therefore keeps no photo, unless the pilot
 * team itself is the one adding it.
 */
function mayKeep(farm: Farm, options: PhotoOptions): boolean {
  return !farm.isDemo || options.asHost === true;
}

async function currentPhotoId(db: DbOrTx, farm: Farm, target: PhotoTarget): Promise<string | null | undefined> {
  if (target.kind === "cover") {
    const [row] = await db.select({ photoId: farms.coverPhotoId }).from(farms).where(eq(farms.id, farm.id)).limit(1);
    return row ? row.photoId : undefined;
  }
  // The product must belong to this farm: a farmer's link never reaches another farm's shelf.
  const [row] = await db
    .select({ photoId: products.photoId })
    .from(products)
    .where(and(eq(products.id, target.productId), eq(products.farmId, farm.id)))
    .limit(1);
  return row ? row.photoId : undefined;
}

async function point(db: DbOrTx, farm: Farm, target: PhotoTarget, photoId: string | null): Promise<void> {
  const now = new Date();
  if (target.kind === "cover") {
    await db.update(farms).set({ coverPhotoId: photoId, updatedAt: now }).where(eq(farms.id, farm.id));
    return;
  }
  await db
    .update(products)
    .set({ photoId, updatedAt: now })
    .where(and(eq(products.id, target.productId), eq(products.farmId, farm.id)));
}

/**
 * Clean a photo, store it, and show it in place of the one before.
 * The old photo is deleted in the same transaction, so a farm never holds
 * more than one photo for each product and one for itself.
 */
export async function savePhoto(
  db: Db,
  farm: Farm,
  target: PhotoTarget,
  raw: Uint8Array,
  options: PhotoOptions = {},
): Promise<SavedPhoto> {
  if (!mayKeep(farm, options)) return { ok: false, error: "demo" };
  const clean = cleanJpeg(raw);
  if (!clean.ok) return clean;

  return db.transaction(async (tx) => {
    const before = await currentPhotoId(tx, farm, target);
    if (before === undefined) return { ok: false, error: "product_not_found" } as const;

    const photoId = newId("photo");
    await tx.insert(photos).values({
      id: photoId,
      farmId: farm.id,
      mime: "image/jpeg",
      width: clean.width,
      height: clean.height,
      bytes: clean.bytes.length,
      data: Buffer.from(clean.bytes).toString("base64"),
    });
    await point(tx, farm, target, photoId);
    if (before) await tx.delete(photos).where(and(eq(photos.id, before), eq(photos.farmId, farm.id)));
    return { ok: true, photoId, width: clean.width, height: clean.height, bytes: clean.bytes.length } as const;
  });
}

/** Take a photo down. The shop goes back to showing an illustration. */
export async function removePhoto(
  db: Db,
  farm: Farm,
  target: PhotoTarget,
  options: PhotoOptions = {},
): Promise<{ ok: true; removed: boolean } | { ok: false; error: "demo" | "product_not_found" }> {
  if (!mayKeep(farm, options)) return { ok: false, error: "demo" };
  return db.transaction(async (tx) => {
    const before = await currentPhotoId(tx, farm, target);
    if (before === undefined) return { ok: false, error: "product_not_found" } as const;
    if (!before) return { ok: true, removed: false } as const;
    await point(tx, farm, target, null);
    await tx.delete(photos).where(and(eq(photos.id, before), eq(photos.farmId, farm.id)));
    return { ok: true, removed: true } as const;
  });
}

/** The picture itself, for the public address. Null when there is no such photo. */
export async function readPhoto(db: DbOrTx, photoId: string): Promise<{ mime: "image/jpeg"; bytes: Uint8Array } | null> {
  if (!PHOTO_ID.test(photoId)) return null;
  const [row] = await db.select({ mime: photos.mime, data: photos.data }).from(photos).where(eq(photos.id, photoId)).limit(1);
  if (!row) return null;
  return { mime: row.mime, bytes: new Uint8Array(Buffer.from(row.data, "base64")) };
}
