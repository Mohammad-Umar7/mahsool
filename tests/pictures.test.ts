import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SEED_FARMS } from "@/lib/db/seed-data";
import {
  farmCardPicture,
  farmCoverKey,
  PICTURE_KEYS,
  productPicture,
  productPictureKey,
  showsFarmPhoto,
  type Pictured,
} from "@/lib/domain/pictures";

const product = (over: Partial<Pictured>): Pictured => ({
  kind: "dates",
  variety: null,
  nameEn: "Dates",
  nameAr: "تمر",
  ...over,
});

describe("picture library", () => {
  it("has a file for every key", () => {
    for (const key of PICTURE_KEYS) {
      const file = fileURLToPath(new URL(`../src/assets/pictures/${key}.webp`, import.meta.url));
      expect(existsSync(file), key).toBe(true);
    }
  });

  it("gives every demo product a picture", () => {
    for (const farm of SEED_FARMS) {
      for (const item of farm.products) {
        const key = productPictureKey({ ...item, variety: item.variety ?? null });
        expect(key, `${farm.slug} / ${item.key}`).not.toBeNull();
      }
    }
  });

  it("shows a date by its variety", () => {
    expect(productPictureKey(product({ variety: "fardh" }))).toBe("dates-fardh");
    expect(productPictureKey(product({ variety: "bu_maan" }))).toBe("dates-bu-maan");
  });

  it("shows mixed dates for a variety with no picture of its own", () => {
    expect(productPictureKey(product({ variety: "shishi" }))).toBe("dates-mixed");
    expect(productPictureKey(product({ variety: null }))).toBe("dates-mixed");
  });

  it("shows the carton only for Khalas", () => {
    expect(productPictureKey(product({ variety: "khalas", unitEn: "3 kg carton" }))).toBe("dates-carton");
    expect(productPictureKey(product({ variety: "khalas", unitAr: "كرتون ٣ كجم" }))).toBe("dates-carton");
    expect(productPictureKey(product({ variety: "khalas", unitEn: "1 kg box" }))).toBe("dates-khalas");
    expect(productPictureKey(product({ variety: "fardh", unitEn: "3 kg carton" }))).toBe("dates-fardh");
  });

  it("reads a craft from what the farmer called it, in either language", () => {
    expect(productPictureKey(product({ kind: "craft", nameEn: "Food cover", nameAr: "مكبّة خوص" }))).toBe("craft-makabba");
    expect(productPictureKey(product({ kind: "craft", nameEn: "", nameAr: "حصير خوص صغير" }))).toBe("craft-mat");
    expect(productPictureKey(product({ kind: "craft", nameEn: "", nameAr: "سلة خوص" }))).toBe("craft-jefeer");
    expect(productPictureKey(product({ kind: "craft", nameEn: "Woven palm basket (jefeer)", nameAr: "" }))).toBe("craft-jefeer");
  });

  it("draws rather than guesses when nothing fits", () => {
    expect(productPictureKey(product({ kind: "craft", nameEn: "Palm-frond fan", nameAr: "مهفة" }))).toBeNull();
    expect(productPictureKey(product({ kind: "sweet", nameEn: "Date halwa", nameAr: "حلوى التمر" }))).toBeNull();
    expect(productPictureKey(product({ kind: "other", nameEn: "Palm seedling", nameAr: "فسيلة" }))).toBeNull();
  });

  it("gives a scene only to a demo farm", () => {
    expect(farmCoverKey({ slug: "bayt-al-dabbas", isDemo: true })).toBe("farm-grove");
    expect(farmCoverKey({ slug: "saaf-liwa", isDemo: true })).toBe("farm-weaving");
    expect(farmCoverKey({ slug: "bayt-al-dabbas", isDemo: false })).toBeNull();
    expect(farmCoverKey({ slug: "a-real-farm", isDemo: false })).toBeNull();
  });
});

describe("a farmer's own photo and the library", () => {
  const khalas = { kind: "dates", variety: "khalas", nameEn: "Khalas dates", nameAr: "تمر خلاص" } as const;
  const fan = { kind: "craft", variety: null, nameEn: "Palm-frond fan", nameAr: "مهفة" } as const;

  it("shows the farmer's photo of a product in place of the illustration", () => {
    expect(productPicture({ ...khalas, photoId: "photo_1" })).toEqual({ type: "photo", photoId: "photo_1" });
    expect(productPicture({ ...khalas, photoId: null })).toEqual({ type: "illustration", key: "dates-khalas" });
    expect(productPicture(khalas)).toEqual({ type: "illustration", key: "dates-khalas" });
  });

  it("shows the farmer's photo even of a thing the library has no picture for", () => {
    expect(productPicture(fan)).toBeNull();
    expect(productPicture({ ...fan, photoId: "photo_2" })).toEqual({ type: "photo", photoId: "photo_2" });
  });

  it("puts the farm's own photo on its card before anything else", () => {
    const farm = { slug: "a-real-farm", isDemo: false, topProducts: [{ ...khalas, photoId: "photo_product" }] };
    expect(farmCardPicture({ ...farm, coverPhotoId: "photo_cover" })).toEqual({ type: "photo", photoId: "photo_cover" });
    expect(farmCardPicture({ slug: "bayt-al-dabbas", isDemo: true, coverPhotoId: "photo_cover", topProducts: [] })).toEqual({
      type: "photo",
      photoId: "photo_cover",
    });
  });

  it("falls back to a photo of what the farm sells, then to an illustration of it", () => {
    const honey = { kind: "honey", variety: null, nameEn: "Sidr honey", nameAr: "عسل سدر", photoId: "photo_honey" } as const;
    expect(farmCardPicture({ slug: "a-real-farm", isDemo: false, topProducts: [khalas, honey] })).toEqual({
      type: "photo",
      photoId: "photo_honey",
    });
    expect(farmCardPicture({ slug: "a-real-farm", isDemo: false, topProducts: [{ ...honey, photoId: null }, khalas] })).toEqual({
      type: "illustration",
      key: "dates-khalas",
    });
    expect(farmCardPicture({ slug: "a-real-farm", isDemo: false, topProducts: [] })).toBeNull();
  });

  it("keeps a demo farm's scene when it has no photo of its own", () => {
    expect(farmCardPicture({ slug: "bayt-al-dabbas", isDemo: true, topProducts: [khalas] })).toEqual({
      type: "illustration",
      key: "farm-grove",
    });
  });

  it("knows when a page shows a real photo, so the note under it stays true", () => {
    expect(showsFarmPhoto([{ type: "illustration", key: "dates-khalas" }, null])).toBe(false);
    expect(showsFarmPhoto([{ type: "illustration", key: "dates-khalas" }, { type: "photo", photoId: "photo_1" }])).toBe(true);
    expect(showsFarmPhoto([])).toBe(false);
  });
});
