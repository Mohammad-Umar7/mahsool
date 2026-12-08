import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { count, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { loadDesk } from "@/lib/agents/desk";
import { createTestDb, type Db } from "@/lib/db/client";
import { getFarmById, getFarmBySlug, listFarms } from "@/lib/db/queries/farms";
import { createFarm } from "@/lib/db/queries/host";
import { farms, photos, products, type Farm } from "@/lib/db/schema";
import { seedDemo } from "@/lib/db/seed";
import { cleanJpeg, PHOTO_LIMITS } from "@/lib/photos/jpeg";
import { readPhoto, removePhoto, savePhoto } from "@/lib/photos/store";
import { readUpload } from "@/lib/photos/upload";
import { PHOTO_ID, photoUrl } from "@/lib/photos/url";

/** A 640 by 480 picture saved the way a phone saves one: with a camera name, a note, a comment and a GPS position. */
const fixture = (name: string) => new Uint8Array(readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))));
const PHONE = fixture("phone-photo.jpg");
const PROGRESSIVE = fixture("phone-photo-progressive.jpg");

const has = (bytes: Uint8Array, text: string) => Buffer.from(bytes).includes(text);
const join = (...parts: Uint8Array[]) => new Uint8Array(Buffer.concat(parts.map((part) => Buffer.from(part))));

/** The same file, claiming another size in its frame header. */
function resized(source: Uint8Array, width: number, height: number): Uint8Array {
  const copy = source.slice();
  for (let at = 2; at < copy.length - 8; at += 1) {
    if (copy[at] === 0xff && (copy[at + 1] === 0xc0 || copy[at + 1] === 0xc2)) {
      copy[at + 5] = height >> 8;
      copy[at + 6] = height & 0xff;
      copy[at + 7] = width >> 8;
      copy[at + 8] = width & 0xff;
      return copy;
    }
  }
  throw new Error("no frame header in the fixture");
}

describe("checking a photo before it is stored", () => {
  it("keeps a phone photo and reads its size", () => {
    const clean = cleanJpeg(PHONE);
    expect(clean.ok).toBe(true);
    if (!clean.ok) return;
    expect([clean.width, clean.height]).toEqual([640, 480]);
    expect([...clean.bytes.slice(0, 2)]).toEqual([0xff, 0xd8]);
    expect([...clean.bytes.slice(-2)]).toEqual([0xff, 0xd9]);
    expect(clean.bytes.length).toBeLessThan(PHONE.length);
    expect(clean.removed).toBe(PHONE.length - clean.bytes.length);
  });

  it("removes the GPS position, the camera's notes and the comment", () => {
    // The fixture really carries them, so the check below means something.
    for (const secret of ["Exif", "TestPhone", "fixture-secret-description", "fixture-secret-comment"]) {
      expect(has(PHONE, secret)).toBe(true);
    }
    const clean = cleanJpeg(PHONE);
    expect(clean.ok).toBe(true);
    if (!clean.ok) return;
    for (const secret of ["Exif", "TestPhone", "fixture-secret-description", "fixture-secret-comment"]) {
      expect(has(clean.bytes, secret)).toBe(false);
    }
  });

  it("does the same for a progressive photo, which is stored in several passes", () => {
    const clean = cleanJpeg(PROGRESSIVE);
    expect(clean.ok).toBe(true);
    if (!clean.ok) return;
    expect([clean.width, clean.height]).toEqual([640, 480]);
    expect(has(clean.bytes, "Exif")).toBe(false);
    expect(has(clean.bytes, "fixture-secret-comment")).toBe(false);
  });

  it("drops anything hidden after the end of the picture", () => {
    const smuggled = join(PHONE, new TextEncoder().encode("<script>alert(1)</script>"));
    const clean = cleanJpeg(smuggled);
    expect(clean.ok).toBe(true);
    if (!clean.ok) return;
    expect(has(clean.bytes, "<script>")).toBe(false);
    expect([...clean.bytes.slice(-2)]).toEqual([0xff, 0xd9]);
  });

  it("leaves an already clean photo exactly as it is", () => {
    const once = cleanJpeg(PHONE);
    expect(once.ok).toBe(true);
    if (!once.ok) return;
    const twice = cleanJpeg(once.bytes);
    expect(twice.ok).toBe(true);
    if (!twice.ok) return;
    expect(twice.removed).toBe(0);
    expect(Buffer.from(twice.bytes).equals(Buffer.from(once.bytes))).toBe(true);
  });

  it("refuses what is not a photo it can show", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(cleanJpeg(png)).toEqual({ ok: false, error: "not_jpeg" });
    expect(cleanJpeg(new TextEncoder().encode("<html><script>alert(1)</script></html>"))).toEqual({ ok: false, error: "not_jpeg" });
    expect(cleanJpeg(new Uint8Array(0))).toEqual({ ok: false, error: "not_jpeg" });
    // Cut off half way: no end of image.
    expect(cleanJpeg(PHONE.slice(0, PHONE.length >> 1))).toEqual({ ok: false, error: "broken" });
    // A JPEG start with nothing behind it.
    expect(cleanJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toEqual({ ok: false, error: "broken" });
    expect(cleanJpeg(new Uint8Array(PHOTO_LIMITS.maxBytes + 1))).toEqual({ ok: false, error: "too_large" });
  });

  it("refuses a picture that is too small or too big to be a shop photo", () => {
    expect(cleanJpeg(resized(PHONE, 64, 64))).toEqual({ ok: false, error: "dimensions" });
    expect(cleanJpeg(resized(PHONE, 6000, 4000))).toEqual({ ok: false, error: "dimensions" });
    expect(cleanJpeg(resized(PHONE, 1280, 960)).ok).toBe(true);
  });
});

describe("reading an upload", () => {
  const put = (body: Uint8Array, headers: Record<string, string>) =>
    new Request("http://localhost/api/voice/token/cover", { method: "PUT", body: body as BodyInit, headers });

  it("takes a JPEG", async () => {
    const upload = await readUpload(put(PHONE, { "content-type": "image/jpeg" }));
    expect(upload.ok).toBe(true);
    if (upload.ok) expect(upload.bytes.length).toBe(PHONE.length);
  });

  it("refuses another kind of file by its label", async () => {
    expect(await readUpload(put(PHONE, { "content-type": "image/png" }))).toEqual({ ok: false, error: "not_jpeg" });
    expect(await readUpload(put(PHONE, { "content-type": "text/html" }))).toEqual({ ok: false, error: "not_jpeg" });
  });

  it("stops reading a file that is over the limit, whatever its size claims to be", async () => {
    const big = new Uint8Array(PHOTO_LIMITS.maxBytes + 5000);
    expect(await readUpload(put(big, { "content-type": "image/jpeg" }))).toEqual({ ok: false, error: "too_large" });
    expect(await readUpload(put(PHONE, { "content-type": "image/jpeg", "content-length": "99999999" }))).toEqual({
      ok: false,
      error: "too_large",
    });
  });
});

describe("a farmer's own photos", () => {
  let db: Db;
  let farm: Farm;
  const PRODUCT = "prod_real_khalas";

  const photoCount = async () => (await db.select({ n: count() }).from(photos))[0]!.n;

  beforeEach(async () => {
    db = await createTestDb();
    await seedDemo(db);
    const made = await createFarm(db, { nameEn: "Real Farm", nameAr: "مزرعة حقيقية", village: "mezairaa", farmerName: "بو حمد" });
    farm = (await getFarmById(db, made.id))!;
    await db.insert(products).values({ id: PRODUCT, farmId: farm.id, nameEn: "Khalas", nameAr: "خلاص", variety: "khalas", priceFils: 4000, stock: 5, status: "live" });
  });

  it("puts a product photo on the shelf, the farm page and the farm's card", async () => {
    const saved = await savePhoto(db, farm, { kind: "product", productId: PRODUCT }, PHONE);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.photoId).toMatch(PHOTO_ID);
    expect([saved.width, saved.height]).toEqual([640, 480]);

    const desk = await loadDesk(db, farm);
    expect(desk.listings.find((listing) => listing.id === PRODUCT)?.photoId).toBe(saved.photoId);
    const page = await getFarmBySlug(db, farm.slug);
    expect(page?.products.find((product) => product.id === PRODUCT)?.photoId).toBe(saved.photoId);
    const card = (await listFarms(db)).find((item) => item.id === farm.id);
    expect(card?.topProducts[0]?.photoId).toBe(saved.photoId);
  });

  it("stores the cleaned photo, not the one that was sent", async () => {
    const saved = await savePhoto(db, farm, { kind: "product", productId: PRODUCT }, PHONE);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const stored = await readPhoto(db, saved.photoId);
    expect(stored?.mime).toBe("image/jpeg");
    expect(stored!.bytes.length).toBe(saved.bytes);
    expect(has(stored!.bytes, "Exif")).toBe(false);
    expect(has(stored!.bytes, "fixture-secret-description")).toBe(false);
    expect(photoUrl(saved.photoId)).toBe(`/api/photos/${saved.photoId}`);
  });

  it("keeps one photo for each product: a new one replaces the old one", async () => {
    const first = await savePhoto(db, farm, { kind: "product", productId: PRODUCT }, PHONE);
    const second = await savePhoto(db, farm, { kind: "product", productId: PRODUCT }, PROGRESSIVE);
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.photoId).not.toBe(first.photoId);
    expect(await readPhoto(db, first.photoId)).toBeNull();
    expect(await readPhoto(db, second.photoId)).not.toBeNull();
    expect(await photoCount()).toBe(1);
  });

  it("takes a photo down when the farmer says so", async () => {
    const saved = await savePhoto(db, farm, { kind: "product", productId: PRODUCT }, PHONE);
    expect(saved.ok).toBe(true);
    expect(await removePhoto(db, farm, { kind: "product", productId: PRODUCT })).toEqual({ ok: true, removed: true });
    const [product] = await db.select().from(products).where(eq(products.id, PRODUCT));
    expect(product!.photoId).toBeNull();
    expect(await photoCount()).toBe(0);
    expect(await removePhoto(db, farm, { kind: "product", productId: PRODUCT })).toEqual({ ok: true, removed: false });
  });

  it("gives the farm a photo of its own for its card", async () => {
    const saved = await savePhoto(db, farm, { kind: "cover" }, PHONE);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const card = (await listFarms(db)).find((item) => item.id === farm.id);
    expect(card?.coverPhotoId).toBe(saved.photoId);
    expect((await loadDesk(db, (await getFarmById(db, farm.id))!)).farm.coverPhotoId).toBe(saved.photoId);
    expect(await removePhoto(db, farm, { kind: "cover" })).toEqual({ ok: true, removed: true });
    expect((await getFarmById(db, farm.id))!.coverPhotoId).toBeNull();
  });

  it("does not let one farm's link put a photo on another farm's product", async () => {
    const other = await createFarm(db, { nameEn: "Other Farm", nameAr: "مزرعة أخرى", village: "hameem", farmerName: "بو سيف" });
    const otherFarm = (await getFarmById(db, other.id))!;
    expect(await savePhoto(db, otherFarm, { kind: "product", productId: PRODUCT }, PHONE)).toEqual({ ok: false, error: "product_not_found" });
    expect(await removePhoto(db, otherFarm, { kind: "product", productId: PRODUCT })).toEqual({ ok: false, error: "product_not_found" });
    expect(await photoCount()).toBe(0);
  });

  it("stores nothing when the file is not a photo", async () => {
    const page = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    expect(await savePhoto(db, farm, { kind: "product", productId: PRODUCT }, page)).toEqual({ ok: false, error: "not_jpeg" });
    expect(await photoCount()).toBe(0);
  });

  it("keeps nothing from a demo farm's public desk, unless the pilot team is the one adding it", async () => {
    const demo = (await getFarmById(db, "farm_demo_dabbas"))!;
    expect(await savePhoto(db, demo, { kind: "cover" }, PHONE)).toEqual({ ok: false, error: "demo" });
    expect(await removePhoto(db, demo, { kind: "cover" })).toEqual({ ok: false, error: "demo" });
    expect(await photoCount()).toBe(0);
    expect((await savePhoto(db, demo, { kind: "cover" }, PHONE, { asHost: true })).ok).toBe(true);
    expect(await photoCount()).toBe(1);
  });

  it("deletes a farm's photos with the farm", async () => {
    await savePhoto(db, farm, { kind: "cover" }, PHONE);
    await savePhoto(db, farm, { kind: "product", productId: PRODUCT }, PHONE);
    expect(await photoCount()).toBe(2);
    await db.delete(farms).where(eq(farms.id, farm.id));
    expect(await photoCount()).toBe(0);
  });

  it("answers only for ids that are photo ids", async () => {
    expect(await readPhoto(db, "../../etc/passwd")).toBeNull();
    expect(await readPhoto(db, "photo_short")).toBeNull();
    expect(await readPhoto(db, "photo_0000000000000000")).toBeNull();
  });
});
