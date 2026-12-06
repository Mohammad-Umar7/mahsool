import { beforeEach, describe, expect, it } from "vitest";
import { loadDesk } from "@/lib/agents/desk";
import { createTestDb, type Db } from "@/lib/db/client";
import { getFarmById } from "@/lib/db/queries/farms";
import { createFarm } from "@/lib/db/queries/host";
import { createOrder } from "@/lib/db/queries/orders";
import { products } from "@/lib/db/schema";
import { seedDemo } from "@/lib/db/seed";

const DEMO_FARM = "farm_demo_dabbas";
const DABBAS = "prod_demo_dabbas_dabbas-1kg";

const visitor = { name: "Salem Example", phone: "+971501112233", locale: "en" as const, emirate: "dubai" };

describe("the farmer's desk", () => {
  let db: Db;
  beforeEach(async () => {
    db = await createTestDb();
    await seedDemo(db);
  });

  it("puts nobody's phone, address or full name on a demo farm's desk, because its link is public", async () => {
    const placed = await createOrder(db, {
      farmId: DEMO_FARM,
      lines: [{ productId: DABBAS, qty: 1 }],
      customer: visitor,
      fulfilment: "delivery",
      address: "Villa 12, Example Street",
      notes: "Call me on 050 111 2233 before you come",
      payment: "cash_on_delivery",
      source: "web",
    });
    expect(placed.ok).toBe(true);

    const desk = await loadDesk(db, (await getFarmById(db, DEMO_FARM))!);
    expect(desk.contactsHidden).toBe(true);
    const mine = desk.orders.find((order) => placed.ok && order.code === placed.order.code)!;
    expect(mine.customer.name).toBe("Salem E.");
    expect(mine.customer.phone).toBeNull();
    expect(mine.customer.whatsapp).toBeNull();
    expect(mine.address).toBeNull();

    const everything = JSON.stringify(desk);
    expect(everything).not.toContain("1112233");
    expect(everything).not.toContain("111 2233");
    expect(everything).not.toContain("Villa 12");
    expect(everything).not.toContain("Salem Example");
    expect(desk.outbox.every((message) => message.sendLink === null)).toBe(true);
  });

  it("gives a real farm's farmer what he needs to deliver", async () => {
    const farm = await createFarm(db, { nameEn: "Real Farm", nameAr: "مزرعة حقيقية", village: "mezairaa", farmerName: "بو حمد" });
    await db.insert(products).values({ id: "prod_real_1", farmId: farm.id, nameEn: "Khalas", nameAr: "خلاص", priceFils: 4000, stock: 5, status: "live" });
    const placed = await createOrder(db, {
      farmId: farm.id,
      lines: [{ productId: "prod_real_1", qty: 1 }],
      customer: visitor,
      fulfilment: "delivery",
      address: "Villa 12, Example Street",
      payment: "cash_on_delivery",
      source: "stall-qr",
    });
    expect(placed.ok).toBe(true);

    const desk = await loadDesk(db, farm);
    expect(desk.contactsHidden).toBe(false);
    const [order] = desk.orders;
    expect(order!.customer.name).toBe("Salem Example");
    expect(order!.customer.phone).toBe("+971501112233");
    expect(order!.customer.whatsapp).toContain("wa.me/971501112233");
    expect(order!.address).toBe("Villa 12, Example Street");
  });
});
