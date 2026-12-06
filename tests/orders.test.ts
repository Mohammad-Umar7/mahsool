import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type Db } from "@/lib/db/client";
import { listActiveFollowers, unsubscribeByToken } from "@/lib/db/queries/customers";
import { claimEvent, listPendingEvents } from "@/lib/db/queries/events";
import { getProduct } from "@/lib/db/queries/farms";
import { canMove, createOrder, getOrderByCode, setOrderStatus, type OrderInput } from "@/lib/db/queries/orders";
import { bookableDays, requestVisit } from "@/lib/db/queries/visits";
import { seedDemo } from "@/lib/db/seed";

const FARM = "farm_demo_dabbas";
const DABBAS = "prod_demo_dabbas_dabbas-1kg";
const KHALAS_CARTON = "prod_demo_dabbas_khalas-3kg";

function order(overrides: Partial<OrderInput> = {}): OrderInput {
  return {
    farmId: FARM,
    lines: [{ productId: DABBAS, qty: 2 }],
    customer: { name: "Test Visitor", phone: "+971501112233", locale: "en", emirate: "dubai" },
    fulfilment: "delivery",
    address: "Test street 1",
    payment: "cash_on_delivery",
    source: "stall-qr",
    ...overrides,
  };
}

describe("orders", () => {
  let db: Db;

  beforeEach(async () => {
    db = await createTestDb();
    await seedDemo(db);
  });

  it("prices the order from the database and takes stock", async () => {
    const before = (await getProduct(db, DABBAS))!;
    const result = await createOrder(db, order());
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.order.code).toMatch(/^MH-[2-9A-Z]{5}$/);
    expect(result.order.subtotalFils).toBe(before.priceFils * 2);
    expect(result.order.totalFils).toBe(before.priceFils * 2 + 2500);
    expect(result.order.status).toBe("requested");
    expect((await getProduct(db, DABBAS))!.stock).toBe(before.stock - 2);
  });

  it("charges no delivery for pickup at the farm", async () => {
    const result = await createOrder(db, order({ fulfilment: "pickup" }));
    expect(result.ok && result.order.deliveryFils).toBe(0);
    expect(result.ok && result.order.address).toBeNull();
  });

  it("refuses an order larger than the stock and changes nothing", async () => {
    const before = (await getProduct(db, KHALAS_CARTON))!;
    const result = await createOrder(
      db,
      order({
        lines: [
          { productId: DABBAS, qty: 1 },
          { productId: KHALAS_CARTON, qty: before.stock + 1 },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.problem.code).toBe("out_of_stock");
    // The first line was rolled back with the rest.
    expect((await getProduct(db, DABBAS))!.stock).toBe(60);
    expect((await getProduct(db, KHALAS_CARTON))!.stock).toBe(before.stock);
  });

  it("refuses a product from another farm", async () => {
    const result = await createOrder(db, order({ lines: [{ productId: "prod_demo_waha_fardh-1kg", qty: 1 }] }));
    expect(result.ok).toBe(false);
    expect(!result.ok && result.problem.code).toBe("product_unavailable");
  });

  it("queues an order.created event for the agents, exactly once", async () => {
    const result = await createOrder(db, order());
    if (!result.ok) throw new Error("order failed");
    const pending = await listPendingEvents(db);
    expect(pending.map((event) => event.type)).toEqual(["order.created"]);
    expect(pending[0]!.payload).toMatchObject({ orderId: result.order.id });
    expect(await claimEvent(db, pending[0]!.id)).toBe(true);
    expect(await claimEvent(db, pending[0]!.id)).toBe(false);
  });

  it("records harvest-alert consent only when the visitor ticked the box", async () => {
    const before = (await listActiveFollowers(db, FARM)).length;
    await createOrder(db, order());
    expect(await listActiveFollowers(db, FARM)).toHaveLength(before);

    await createOrder(
      db,
      order({ follow: { channel: "whatsapp", consentText: "Tell me when the next harvest is ready." } }),
    );
    const after = await listActiveFollowers(db, FARM);
    expect(after).toHaveLength(before + 1);

    const mine = after.find((entry) => entry.customer.phone === "+971501112233")!;
    expect(mine.follow.consentText).toContain("next harvest");
    await unsubscribeByToken(db, mine.follow.token);
    expect(await listActiveFollowers(db, FARM)).toHaveLength(before);
  });

  it("only moves forward through the allowed statuses", async () => {
    expect(canMove("requested", "confirmed")).toBe(true);
    expect(canMove("requested", "delivered")).toBe(false);
    expect(canMove("delivered", "cancelled")).toBe(false);

    const placed = await createOrder(db, order());
    if (!placed.ok) throw new Error("order failed");
    const skip = await setOrderStatus(db, placed.order.id, "delivered", "test");
    expect(skip.ok).toBe(false);
    const confirm = await setOrderStatus(db, placed.order.id, "confirmed", "mandoob");
    expect(confirm.ok && confirm.order.status).toBe("confirmed");

    const detail = await getOrderByCode(db, placed.order.code.toLowerCase());
    expect(detail?.events.map((event) => event.status)).toEqual(["requested", "confirmed"]);
  });

  it("puts the boxes back when an order is cancelled", async () => {
    const placed = await createOrder(db, order({ lines: [{ productId: DABBAS, qty: 5 }] }));
    if (!placed.ok) throw new Error("order failed");
    expect((await getProduct(db, DABBAS))!.stock).toBe(55);
    await setOrderStatus(db, placed.order.id, "cancelled", "farmer");
    expect((await getProduct(db, DABBAS))!.stock).toBe(60);
  });
});

describe("farm visits", () => {
  let db: Db;

  beforeEach(async () => {
    db = await createTestDb();
    await seedDemo(db);
  });

  const visitor = { name: "Test Visitor", phone: "+971501112233", locale: "en" as const };

  it("books a slot once and pairs it with a guide from the village", async () => {
    const day = bookableDays()[2]!;
    const first = await requestVisit(db, { farmId: FARM, day, slot: "sunset", partySize: 4, customer: visitor });
    expect(first.ok).toBe(true);
    expect(first.ok && first.visit.guideId).toBe("guide_demo_guide-a");

    const second = await requestVisit(db, { farmId: FARM, day, slot: "sunset", partySize: 2, customer: visitor });
    expect(second).toEqual({ ok: false, problem: "slot_taken" });
  });

  it("refuses past days and oversized groups", async () => {
    const past = await requestVisit(db, { farmId: FARM, day: "2020-01-01", slot: "morning", partySize: 2, customer: visitor });
    expect(past).toEqual({ ok: false, problem: "bad_day" });
    const crowd = await requestVisit(db, { farmId: FARM, day: bookableDays()[0]!, slot: "morning", partySize: 40, customer: visitor });
    expect(crowd).toEqual({ ok: false, problem: "party_too_large" });
  });
});
