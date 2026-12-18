/**
 * The price guide: what the farms on Mahsool ask for the same date variety,
 * per kilo, so a visitor can see whether a price is fair before ordering.
 *
 * Asked for by a visitor who tested the shop: "so visitors don't get scammed".
 * It only compares listings that are live and say their weight. Demo farms are
 * compared only with demo farms, and real farms only with real farms, so a
 * made-up demo price never sits beside a real one.
 */
export type GuideListing = {
  farmId: string;
  isDemo: boolean;
  variety: string | null;
  weightGrams: number | null;
  priceFils: number;
};

export type VarietyGuide = {
  variety: string;
  /** Lowest and highest price per kilo, in fils. */
  minFilsPerKg: number;
  maxFilsPerKg: number;
  /** How many different farms list this variety. */
  farms: number;
};

/** Below this many farms a range says nothing, so no guide is shown. */
export const MIN_FARMS_FOR_GUIDE = 2;

export function filsPerKg(priceFils: number, weightGrams: number): number {
  return Math.round((priceFils * 1000) / weightGrams);
}

export function buildPriceGuide(
  listings: readonly GuideListing[],
  options: { demo: boolean },
): Map<string, VarietyGuide> {
  const byVariety = new Map<string, { prices: number[]; farms: Set<string> }>();
  for (const listing of listings) {
    if (listing.isDemo !== options.demo) continue;
    if (!listing.variety || !listing.weightGrams || listing.weightGrams <= 0) continue;
    const entry = byVariety.get(listing.variety) ?? { prices: [], farms: new Set<string>() };
    entry.prices.push(filsPerKg(listing.priceFils, listing.weightGrams));
    entry.farms.add(listing.farmId);
    byVariety.set(listing.variety, entry);
  }

  const guide = new Map<string, VarietyGuide>();
  for (const [variety, { prices, farms }] of byVariety) {
    if (farms.size < MIN_FARMS_FOR_GUIDE) continue;
    guide.set(variety, {
      variety,
      minFilsPerKg: Math.min(...prices),
      maxFilsPerKg: Math.max(...prices),
      farms: farms.size,
    });
  }
  return guide;
}

export type PriceStanding = "low" | "within" | "high";

/** Where one listing's price per kilo sits against the range for its variety. */
export function priceStanding(perKg: number, guide: VarietyGuide): PriceStanding {
  if (perKg < guide.minFilsPerKg) return "low";
  if (perKg > guide.maxFilsPerKg) return "high";
  return "within";
}
