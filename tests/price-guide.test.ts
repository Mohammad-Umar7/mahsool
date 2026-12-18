import { describe, expect, it } from "vitest";
import { buildPriceGuide, filsPerKg, priceStanding, type GuideListing } from "@/lib/domain/price-guide";

const listing = (overrides: Partial<GuideListing>): GuideListing => ({
  farmId: "farm-a",
  isDemo: false,
  variety: "khenaizi",
  weightGrams: 1000,
  priceFils: 3600,
  ...overrides,
});

describe("price guide", () => {
  it("works out a price per kilo from the box weight", () => {
    expect(filsPerKg(7000, 2000)).toBe(3500);
    expect(filsPerKg(4500, 1000)).toBe(4500);
  });

  it("gives the range per kilo across farms for one variety", () => {
    const guide = buildPriceGuide(
      [
        listing({ farmId: "a", priceFils: 3600 }),
        listing({ farmId: "b", priceFils: 6000, weightGrams: 2000 }),
        listing({ farmId: "c", priceFils: 4200 }),
      ],
      { demo: false },
    );
    expect(guide.get("khenaizi")).toEqual({ variety: "khenaizi", minFilsPerKg: 3000, maxFilsPerKg: 4200, farms: 3 });
  });

  it("shows nothing when only one farm lists the variety", () => {
    const guide = buildPriceGuide(
      [listing({ farmId: "a" }), listing({ farmId: "a", priceFils: 4000 })],
      { demo: false },
    );
    expect(guide.has("khenaizi")).toBe(false);
  });

  it("never mixes demo prices with real ones", () => {
    const listings = [
      listing({ farmId: "real-1" }),
      listing({ farmId: "real-2", priceFils: 4000 }),
      listing({ farmId: "demo-1", isDemo: true, priceFils: 9900 }),
    ];
    expect(buildPriceGuide(listings, { demo: false }).get("khenaizi")?.maxFilsPerKg).toBe(4000);
    expect(buildPriceGuide(listings, { demo: true }).has("khenaizi")).toBe(false);
  });

  it("skips listings without a weight or a variety", () => {
    const guide = buildPriceGuide(
      [listing({ farmId: "a", weightGrams: null }), listing({ farmId: "b", variety: null }), listing({ farmId: "c" })],
      { demo: false },
    );
    expect(guide.size).toBe(0);
  });

  it("says whether a price is below, inside or above the range", () => {
    const range = { variety: "khenaizi", minFilsPerKg: 3000, maxFilsPerKg: 4200, farms: 3 };
    expect(priceStanding(2800, range)).toBe("low");
    expect(priceStanding(3600, range)).toBe("within");
    expect(priceStanding(4500, range)).toBe("high");
  });
});
