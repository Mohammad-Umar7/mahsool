import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type Db } from "@/lib/db/client";
import { getFarmBySlug, getFarmByVoiceToken, getProduct, listAllProducts } from "@/lib/db/queries/farms";
import { createFarm, hostOverview, resetDemo, slugify } from "@/lib/db/queries/host";
import { createOrder } from "@/lib/db/queries/orders";
import { farmerMessages, orders, products } from "@/lib/db/schema";
import { seedDemo } from "@/lib/db/seed";
import { checkPasscode, makeHostToken, validHostToken } from "@/lib/host/session";

const FARM = "farm_demo_dabbas";
const DABBAS = "prod_demo_dabbas_dabbas-1kg";

describe("bringing a real farm on", () => {
  let db: Db;
  beforeEach(async () => {
    db = await createTestDb();
    await seedDemo(db);
  });

  it("gives a new farm its own page, voice link and stall code, and an empty shelf", async () => {
    const farm = await createFarm(db, { nameEn: "Al Nakheel Family Farm", nameAr: "مزرعة النخيل", village: "mezairaa", farmerName: "بو حمد" });
    expect(farm.slug).toBe("al-nakheel-family-farm");
    expect(farm.isDemo).toBe(false);
    expect(farm.voiceToken.length).toBeGreaterThanOrEqual(24);
    expect(farm.stallCode).toMatch(/^[a-z0-9]{5}$/);
    expect((await getFarmByVoiceToken(db, farm.voiceToken))!.id).toBe(farm.id);
    expect((await getFarmBySlug(db, farm.slug))!.products).toHaveLength(0);
  });

  it("never reuses a slug", async () => {
    const first = await createFarm(db, { nameEn: "Liwa Farm", nameAr: "مزرعة ليوا", village: "mezairaa", farmerName: "بو علي" });
    const second = await createFarm(db, { nameEn: "Liwa Farm", nameAr: "مزرعة ليوا", village: "mezairaa", farmerName: "بو سعيد" });
    expect(first.slug).toBe("liwa-farm");
    expect(second.slug).toBe("liwa-farm-2");
    expect(second.voiceToken).not.toBe(first.voiceToken);
  });

  it("makes a slug from any name", () => {
    expect(slugify("  Bayt Al-Dabbās! ")).toBe("bayt-al-dabbas");
    expect(slugify("مزرعة")).toBe("");
  });
});

describe("resetting the demo", () => {
  it("puts the demo farms back and leaves a real farm alone", async () => {
    const db = await createTestDb();
    await seedDemo(db);
    const real = await createFarm(db, { nameEn: "Real Farm", nameAr: "مزرعة حقيقية", village: "mezairaa", farmerName: "بو حمد" });
    await db.insert(products).values({ id: "prod_real_1", farmId: real.id, nameEn: "Khalas", nameAr: "خلاص", priceFils: 4000, stock: 5, status: "live" });

    const before = (await getProduct(db, DABBAS))!;
    const placed = await createOrder(db, {
      farmId: FARM,
      lines: [{ productId: DABBAS, qty: 3 }],
      customer: { name: "Salem Example", phone: "+971501112233", locale: "en", emirate: "dubai" },
      fulfilment: "pickup",
      payment: "cash_on_delivery",
      source: "web",
    });
    expect(placed.ok).toBe(true);
    await db.insert(farmerMessages).values({ id: "msg_test_1", farmId: FARM, role: "farmer", via: "text", text: "test" });
    await db.update(products).set({ priceFils: 1 }).where(eq(products.id, DABBAS));

    expect(await resetDemo(db)).toBe(3);

    const after = (await getProduct(db, DABBAS))!;
    expect(after.priceFils).toBe(before.priceFils);
    expect(after.stock).toBe(before.stock);
    expect(await db.select().from(farmerMessages).where(eq(farmerMessages.farmId, FARM))).toHaveLength(0);
    expect((await db.select().from(orders).where(eq(orders.farmId, FARM))).every((order) => order.isDemo)).toBe(true);
    expect(await listAllProducts(db, real.id)).toHaveLength(1);
  });

  it("counts an order as real only when a real farm received it", async () => {
    const db = await createTestDb();
    await seedDemo(db);
    const start = await hostOverview(db);
    expect(start.totals.farms).toBe(3);
    expect(start.totals.realFarms).toBe(0);
    expect(start.totals.realOrders).toBe(0);
    expect(start.totals.orders).toBeGreaterThan(0);

    const customer = { name: "Salem Example", phone: "+971501112233", locale: "en" as const, emirate: "dubai" };
    // A real visitor trying the demo farm: nobody will pack it, so it is not proof of anything.
    const onDemo = await createOrder(db, {
      farmId: FARM,
      lines: [{ productId: DABBAS, qty: 1 }],
      customer,
      fulfilment: "pickup",
      payment: "cash_on_delivery",
      source: "web",
    });
    expect(onDemo.ok).toBe(true);
    const afterDemo = await hostOverview(db);
    expect(afterDemo.totals.realOrders).toBe(0);
    expect(afterDemo.totals.revenueFils).toBe(0);
    expect(afterDemo.sources).toEqual([]);
    expect(afterDemo.farms.find((row) => row.farm.id === FARM)!.openOrders).toBeGreaterThan(0);

    const real = await createFarm(db, { nameEn: "Real Farm", nameAr: "مزرعة حقيقية", village: "mezairaa", farmerName: "بو حمد" });
    await db.insert(products).values({ id: "prod_real_1", farmId: real.id, nameEn: "Khalas", nameAr: "خلاص", priceFils: 4000, stock: 5, status: "live" });
    const onReal = await createOrder(db, {
      farmId: real.id,
      lines: [{ productId: "prod_real_1", qty: 2 }],
      customer,
      fulfilment: "pickup",
      payment: "cash_on_delivery",
      source: "stall-qr",
    });
    expect(onReal.ok).toBe(true);
    const next = await hostOverview(db);
    expect(next.totals.realFarms).toBe(1);
    expect(next.totals.realOrders).toBe(1);
    expect(next.totals.revenueFils).toBe(8000);
    expect(next.sources).toEqual([{ source: "stall-qr", orders: 1 }]);
  });
});

describe("the host passcode", () => {
  const saved = { passcode: process.env.HOST_PASSCODE, secret: process.env.MAHSOOL_SECRET };
  afterEach(() => {
    process.env.HOST_PASSCODE = saved.passcode;
    process.env.MAHSOOL_SECRET = saved.secret;
  });

  it("stays closed when no passcode is set", () => {
    delete process.env.HOST_PASSCODE;
    expect(checkPasscode("")).toBe(false);
    expect(checkPasscode("anything")).toBe(false);
    expect(validHostToken(makeHostToken())).toBe(false);
  });

  it("opens with the right passcode, for a limited time", () => {
    process.env.HOST_PASSCODE = "date-palm-42";
    process.env.MAHSOOL_SECRET = "test-secret";
    expect(checkPasscode("date-palm-42")).toBe(true);
    expect(checkPasscode("date-palm-43")).toBe(false);
    const token = makeHostToken(1_000_000);
    expect(validHostToken(token, 1_000_000 + 60_000)).toBe(true);
    expect(validHostToken(token, 1_000_000 + 13 * 60 * 60 * 1000)).toBe(false);
    expect(validHostToken(`${Date.now() + 99_999}.forged`)).toBe(false);
    // A token signed under another secret is worthless.
    process.env.MAHSOOL_SECRET = "another-secret";
    expect(validHostToken(token, 1_000_000 + 60_000)).toBe(false);
  });
});
