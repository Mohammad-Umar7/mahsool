/**
 * Which library picture illustrates a product or a farm.
 *
 * The pictures are illustrations made with AI: one per date variety or kind of
 * product, plus three scenes for the demo farms. None of them is a photo of a
 * particular farm's goods, and every page that shows them says so. When nothing
 * fits, the answer is null and the card draws its own picture instead.
 */
export const PICTURE_KEYS = [
  "dates-khalas",
  "dates-dabbas",
  "dates-lulu",
  "dates-fardh",
  "dates-khenaizi",
  "dates-bu-maan",
  "dates-medjool-gift",
  "dates-carton",
  "dates-mixed",
  "syrup-dibs",
  "honey-jar",
  "sweet-maamoul",
  "craft-jefeer",
  "craft-makabba",
  "craft-mat",
  "farm-grove",
  "farm-drying",
  "farm-weaving",
] as const;

export type PictureKey = (typeof PICTURE_KEYS)[number];

export type Pictured = {
  kind: "dates" | "syrup" | "honey" | "craft" | "sweet" | "other";
  variety: string | null;
  nameEn: string;
  nameAr: string;
  unitEn?: string;
  unitAr?: string;
};

const VARIETY_PICTURES: Record<string, PictureKey> = {
  khalas: "dates-khalas",
  dabbas: "dates-dabbas",
  lulu: "dates-lulu",
  fardh: "dates-fardh",
  khenaizi: "dates-khenaizi",
  bu_maan: "dates-bu-maan",
  medjool: "dates-medjool-gift",
};

/** Lower case, without Arabic diacritics, so "مكبّة" and "مكبة" read the same. */
function plain(...parts: Array<string | undefined>): string {
  return parts
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[ً-ْـ]/g, "")
    .replace(/[’'`]/g, "");
}

const CARTON = /carton|كرتون/;
const MAAMOUL = /maamoul|mamoul|معمول/;
const FOOD_COVER = /makabba|mkabba|food cover|مكب/;
const MAT = /\bmats?\b|حصير|سفرة|سفره/;
const BASKET = /basket|jefeer|jafeer|jifeer|جفير|سلة|سله|قفة|قفه|زبيل/;

/** The illustration for a product, or null when none would be honest. */
export function productPictureKey(product: Pictured): PictureKey | null {
  const text = plain(product.nameEn, product.nameAr, product.unitEn, product.unitAr);
  switch (product.kind) {
    case "dates": {
      if (product.variety === "khalas" && CARTON.test(text)) return "dates-carton";
      return (product.variety ? VARIETY_PICTURES[product.variety] : undefined) ?? "dates-mixed";
    }
    case "syrup":
      return "syrup-dibs";
    case "honey":
      return "honey-jar";
    case "sweet":
      return MAAMOUL.test(text) ? "sweet-maamoul" : null;
    case "craft":
      if (FOOD_COVER.test(text)) return "craft-makabba";
      if (MAT.test(text)) return "craft-mat";
      if (BASKET.test(text)) return "craft-jefeer";
      return null;
    default:
      return null;
  }
}

const DEMO_COVERS: Record<string, PictureKey> = {
  "bayt-al-dabbas": "farm-grove",
  "mazraat-al-waha": "farm-drying",
  "saaf-liwa": "farm-weaving",
};

/**
 * A scene for a farm's card. Only demo farms have one: a real farm is never
 * shown with an invented view of its land.
 */
export function farmCoverKey(farm: { slug: string; isDemo: boolean }): PictureKey | null {
  return farm.isDemo ? (DEMO_COVERS[farm.slug] ?? null) : null;
}

/* -------------------------------------------------------------------------- */
/* A farmer's own photo comes first                                            */
/* -------------------------------------------------------------------------- */

/** What a card shows: the farmer's own photo, an illustration from the library, or nothing from either. */
export type CardPicture = { type: "photo"; photoId: string } | { type: "illustration"; key: PictureKey };

/** A product's picture. The farmer's own photo always wins over an illustration. */
export function productPicture(product: Pictured & { photoId?: string | null }): CardPicture | null {
  if (product.photoId) return { type: "photo", photoId: product.photoId };
  const key = productPictureKey(product);
  return key ? { type: "illustration", key } : null;
}

export type PicturedFarm = {
  slug: string;
  isDemo: boolean;
  coverPhotoId?: string | null;
  topProducts: Array<Pictured & { photoId?: string | null }>;
};

/** The product a farm's card leads with when the farm has no picture of its own: dates first. */
export function leadProduct<T extends { kind: Pictured["kind"] }>(items: T[]): T | undefined {
  return items.find((product) => product.kind === "dates") ?? items[0];
}

/**
 * A farm card's picture, best first: the farmer's photo of the farm, a demo
 * farm's scene, the farmer's photo of something he sells, and last an
 * illustration of what he sells.
 */
export function farmCardPicture(farm: PicturedFarm): CardPicture | null {
  if (farm.coverPhotoId) return { type: "photo", photoId: farm.coverPhotoId };
  const scene = farmCoverKey(farm);
  if (scene) return { type: "illustration", key: scene };
  const photographed = farm.topProducts.find((product) => product.photoId);
  if (photographed?.photoId) return { type: "photo", photoId: photographed.photoId };
  const lead = leadProduct(farm.topProducts);
  const key = lead ? productPictureKey(lead) : null;
  return key ? { type: "illustration", key } : null;
}

/** True when a page shows at least one photo a farmer took, so its note must not call every picture an illustration. */
export function showsFarmPhoto(pictures: Array<CardPicture | null>): boolean {
  return pictures.some((picture) => picture?.type === "photo");
}
