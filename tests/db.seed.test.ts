import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type Db } from "@/lib/db/client";
import { getFarmBySlug, listFarms, takeStock } from "@/lib/db/queries/farms";
import { customers, farms, orders } from "@/lib/db/schema";
import { seedDemo, seedIfEmpty } from "@/lib/db/seed";

describe("database and demo seed", () => {
  let db: Db;

  beforeAll(async () => {
    db = await createTestDb();
    await seedDemo(db);
  });

  it("applies the embedded migrations and seeds three demo farms", async () => {
    const rows = await db.select().from(farms);
    expect(rows).toHaveLength(3);
    expect(rows.every((farm) => farm.isDemo)).toBe(true);
  });

  it("does not seed twice", async () => {
    expect(await seedIfEmpty(db)).toBe(false);
    expect(await db.select().from(farms)).toHaveLength(3);
  });

  it("marks every demo customer and order as demo", async () => {
    const people = await db.select().from(customers);
    const placed = await db.select().from(orders);
    expect(people.length).toBeGreaterThan(0);
    expect(people.every((person) => person.isDemo)).toBe(true);
    expect(people.every((person) => person.email?.endsWith("@example.com"))).toBe(true);
    expect(placed.every((order) => order.isDemo)).toBe(true);
  });

  it("lists farms without leaking private fields", async () => {
    const cards = await listFarms(db);
    expect(cards).toHaveLength(3);
    for (const card of cards) {
      expect(card).not.toHaveProperty("voiceToken");
      expect(card).not.toHaveProperty("farmerPhone");
      expect(card.productCount).toBeGreaterThan(0);
      expect(card.fromFils).toBeGreaterThan(0);
    }
  });

  it("loads a farm page by slug with live products", async () => {
    const page = await getFarmBySlug(db, "bayt-al-dabbas");
    expect(page?.farm.nameAr).toBe("بيت الدبّاس");
    expect(page?.products.length).toBe(5);
    expect(await getFarmBySlug(db, "no-such-farm")).toBeNull();
  });

  it("never lets stock go below zero", async () => {
    const page = await getFarmBySlug(db, "saaf-liwa");
    const cover = page!.products.find((product) => product.nameEn.includes("makabba"))!;
    expect(await takeStock(db, cover.id, cover.stock + 1)).toBe(false);
    expect(await takeStock(db, cover.id, cover.stock)).toBe(true);
    expect(await takeStock(db, cover.id, 1)).toBe(false);
  });
});
