/**
 * The Liwa crescent: a chain of oasis villages along the northern edge of the
 * Empty Quarter, running roughly east to west through Mezaira'a.
 *
 * `x` and `y` place each village on the stylised map (0..1, origin top-left).
 * They follow the shape of the arc but are NOT survey coordinates, and the
 * map says so on screen.
 */
export type Village = {
  key: string;
  nameEn: string;
  nameAr: string;
  x: number;
  y: number;
  /** A larger label for the places a visitor is likely to know. */
  major?: boolean;
};

export const LIWA_VILLAGES: Village[] = [
  { key: "arada", nameEn: "Arada", nameAr: "عرادة", x: 0.06, y: 0.62 },
  { key: "taraq", nameEn: "Taraq", nameAr: "طرق", x: 0.15, y: 0.5 },
  { key: "al_marya", nameEn: "Al Marya", nameAr: "المارية", x: 0.25, y: 0.4 },
  { key: "dhafeer", nameEn: "Dhafeer", nameAr: "ظفير", x: 0.34, y: 0.33 },
  { key: "qutuf", nameEn: "Qutuf", nameAr: "قطوف", x: 0.42, y: 0.29 },
  { key: "mezairaa", nameEn: "Mezaira'a", nameAr: "مزيرعة", x: 0.5, y: 0.27, major: true },
  { key: "shah", nameEn: "Shah", nameAr: "شاه", x: 0.58, y: 0.29 },
  { key: "attab", nameEn: "Attab", nameAr: "عتاب", x: 0.66, y: 0.33 },
  { key: "khannur", nameEn: "Khannur", nameAr: "خنور", x: 0.74, y: 0.4 },
  { key: "tharwaniyah", nameEn: "Tharwaniyah", nameAr: "الثروانية", x: 0.84, y: 0.5 },
  { key: "hameem", nameEn: "Hameem", nameAr: "حميم", x: 0.94, y: 0.62, major: true },
];

const byKey = new Map(LIWA_VILLAGES.map((village) => [village.key, village]));

export function getVillage(key: string): Village | undefined {
  return byKey.get(key);
}

/** Landmarks drawn on the map for orientation. */
export const LIWA_LANDMARKS = [
  { key: "moreeb", nameEn: "Moreeb Dune", nameAr: "تل مرعب", x: 0.52, y: 0.7 },
  { key: "empty_quarter", nameEn: "The Empty Quarter", nameAr: "الربع الخالي", x: 0.5, y: 0.9 },
] as const;

export const EMIRATES = [
  { key: "abu_dhabi", en: "Abu Dhabi", ar: "أبوظبي" },
  { key: "dubai", en: "Dubai", ar: "دبي" },
  { key: "sharjah", en: "Sharjah", ar: "الشارقة" },
  { key: "ajman", en: "Ajman", ar: "عجمان" },
  { key: "umm_al_quwain", en: "Umm Al Quwain", ar: "أم القيوين" },
  { key: "ras_al_khaimah", en: "Ras Al Khaimah", ar: "رأس الخيمة" },
  { key: "fujairah", en: "Fujairah", ar: "الفجيرة" },
] as const;

export type EmirateKey = (typeof EMIRATES)[number]["key"];

export function isEmirate(value: string | null | undefined): value is EmirateKey {
  return EMIRATES.some((emirate) => emirate.key === value);
}

/** "abu_dhabi" -> "Abu Dhabi" or "أبوظبي". Unknown keys come back unchanged. */
export function getEmirateName(key: string, locale: "en" | "ar" = "en"): string {
  const emirate = EMIRATES.find((item) => item.key === key);
  return emirate ? emirate[locale] : key;
}
