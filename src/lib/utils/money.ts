import type { Locale } from "@/lib/i18n/config";

/**
 * Money is stored as fils (1 AED = 100 fils) so no float ever touches a price.
 */
export type Fils = number;

export function aedToFils(aed: number): Fils {
  return Math.round(aed * 100);
}

export function filsToAed(fils: Fils): number {
  return fils / 100;
}

export function formatAed(fils: Fils, locale: Locale = "en"): string {
  const aed = filsToAed(fils);
  const whole = Number.isInteger(aed);
  const number = new Intl.NumberFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
    // Keep Latin digits in Arabic too: prices on Liwa stalls are written that way.
    numberingSystem: "latn",
  }).format(aed);
  return locale === "ar" ? `${number} د.إ` : `AED ${number}`;
}

/** Percent change from one price to another, as a positive or negative number. */
export function priceChangePct(from: Fils, to: Fils): number {
  if (from <= 0) return to > 0 ? 100 : 0;
  return ((to - from) / from) * 100;
}
