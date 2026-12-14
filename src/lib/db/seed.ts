import { count } from "drizzle-orm";
import { aedToFils } from "@/lib/utils/money";
import type { Db } from "./client";
import {
  customers,
  farms,
  follows,
  guides,
  harvestUpdates,
  orderEvents,
  orderItems,
  orders,
  products,
  type OrderStatus,
} from "./schema";
import {
  SEED_CONSENT_TEXT,
  SEED_CUSTOMERS,
  SEED_FARMS,
  SEED_GUIDES,
  SEED_ORDERS,
} from "./seed-data";

const DAY = 24 * 60 * 60 * 1000;

const STATUS_PATH: OrderStatus[] = ["requested", "confirmed", "packed", "on_the_way", "delivered"];

/** Insert the demo farms when the database is empty. Safe to call on every boot. */
export async function seedIfEmpty(db: Db): Promise<boolean> {
  if (process.env.MAHSOOL_SEED === "off") return false;
  const [row] = await db.select({ n: count() }).from(farms);
  if ((row?.n ?? 0) > 0) return false;
  try {
    await seedDemo(db);
  } catch (error) {
    // Two servers starting at once on an empty hosted database both get here.
    // The seed is one transaction, so the loser leaves nothing behind.
    const [again] = await db.select({ n: count() }).from(farms);
    if ((again?.n ?? 0) > 0) return false;
    throw error;
  }
  return true;
}

export async function seedDemo(db: Db): Promise<void> {
  const now = Date.now();
  const farmId = (key: string) => `farm_demo_${key}`;
  const productId = (farm: string, key: string) => `prod_demo_${farm}_${key}`;
  const customerId = (key: string) => `cust_demo_${key}`;

  await db.transaction(async (tx) => {
    for (const farm of SEED_FARMS) {
      await tx.insert(farms).values({
        id: farmId(farm.key),
        slug: farm.slug,
        nameEn: farm.nameEn,
        nameAr: farm.nameAr,
        village: farm.village,
        taglineEn: farm.taglineEn,
        taglineAr: farm.taglineAr,
        storyEn: farm.storyEn,
        storyAr: farm.storyAr,
        farmerName: farm.farmerName,
        voiceToken: farm.voiceToken,
        stallCode: farm.stallCode,
        palmCount: farm.palmCount,
        foundedYear: farm.foundedYear,
        sceneSeed: farm.sceneSeed,
        deliveryFils: aedToFils(farm.deliveryAed),
        isDemo: true,
        status: "live",
      });

      await tx.insert(products).values(
        farm.products.map((product) => ({
          id: productId(farm.key, product.key),
          farmId: farmId(farm.key),
          kind: product.kind,
          variety: product.variety ?? null,
          stage: product.stage ?? null,
          nameEn: product.nameEn,
          nameAr: product.nameAr,
          descriptionEn: product.descriptionEn,
          descriptionAr: product.descriptionAr,
          unitEn: product.unitEn,
          unitAr: product.unitAr,
          weightGrams: product.weightGrams ?? null,
          priceFils: aedToFils(product.priceAed),
          stock: product.stock,
          status: "live" as const,
          updatedBy: "seed",
        })),
      );
    }

    await tx.insert(harvestUpdates).values([
      {
        id: "harv_demo_dabbas_1",
        farmId: farmId("dabbas"),
        variety: "dabbas",
        stage: "tamr",
        noteEn: "This season's Dabbas is dried, sorted and boxed.",
        noteAr: "دبّاس هذا الموسم جُفّف وفُرز وعُبّئ.",
        readyFrom: new Date(now - 40 * DAY),
        createdAt: new Date(now - 40 * DAY),
      },
      {
        id: "harv_demo_waha_1",
        farmId: farmId("waha"),
        variety: "fardh",
        stage: "tamr",
        noteEn: "Fardh came off the mats last week.",
        noteAr: "الفرض نزل من الحصير الأسبوع الماضي.",
        readyFrom: new Date(now - 9 * DAY),
        createdAt: new Date(now - 9 * DAY),
      },
    ]);

    await tx.insert(guides).values(
      SEED_GUIDES.map((guide) => ({
        id: `guide_demo_${guide.key}`,
        nameEn: guide.nameEn,
        nameAr: guide.nameAr,
        village: guide.village,
        languages: [...guide.languages],
        bioEn: guide.bioEn,
        bioAr: guide.bioAr,
        isDemo: true,
      })),
    ).onConflictDoNothing();

    await tx.insert(customers).values(
      SEED_CUSTOMERS.map((customer) => ({
        id: customerId(customer.key),
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        locale: customer.locale,
        emirate: customer.emirate,
        isDemo: true,
      })),
    ).onConflictDoNothing();

    await tx.insert(follows).values(
      SEED_CUSTOMERS.filter((customer) => customer.followsFarm).map((customer) => ({
        id: `fol_demo_${customer.key}`,
        customerId: customerId(customer.key),
        farmId: farmId(customer.followsFarm!),
        channel: "email" as const,
        consentText: SEED_CONSENT_TEXT[customer.locale],
        consentAt: new Date(now - 30 * DAY),
        token: `demo-follow-${customer.key}`,
        source: "stall-qr",
      })),
    );

    let orderNumber = 0;
    for (const order of SEED_ORDERS) {
      orderNumber += 1;
      const farm = SEED_FARMS.find((candidate) => candidate.key === order.farm)!;
      const placedAt = new Date(now - order.daysAgo * DAY);
      const lines = order.items.map((item) => {
        const product = farm.products.find((candidate) => candidate.key === item.product)!;
        return { product, qty: item.qty };
      });
      const subtotal = lines.reduce((sum, line) => sum + aedToFils(line.product.priceAed) * line.qty, 0);
      const delivery = aedToFils(farm.deliveryAed);
      const orderId = `ord_demo_${orderNumber}`;

      await tx.insert(orders).values({
        id: orderId,
        code: `MH-DEMO${orderNumber}`,
        farmId: farmId(order.farm),
        customerId: customerId(order.customer),
        status: order.status,
        fulfilment: "delivery",
        emirate: SEED_CUSTOMERS.find((customer) => customer.key === order.customer)!.emirate,
        address: "Demo address",
        subtotalFils: subtotal,
        deliveryFils: delivery,
        totalFils: subtotal + delivery,
        payment: "cash_on_delivery",
        source: order.source,
        isDemo: true,
        createdAt: placedAt,
        updatedAt: placedAt,
      });

      await tx.insert(orderItems).values(
        lines.map((line, index) => ({
          id: `item_demo_${orderNumber}_${index}`,
          orderId,
          productId: productId(order.farm, line.product.key),
          nameEn: `${line.product.nameEn}, ${line.product.unitEn}`,
          nameAr: `${line.product.nameAr}، ${line.product.unitAr}`,
          qty: line.qty,
          unitPriceFils: aedToFils(line.product.priceAed),
        })),
      );

      // A plausible trail: one event per status the order has passed through.
      const reached = order.status === "cancelled" ? ["requested"] : STATUS_PATH.slice(0, STATUS_PATH.indexOf(order.status) + 1);
      await tx.insert(orderEvents).values(
        reached.map((status, index) => ({
          id: `oev_demo_${orderNumber}_${index}`,
          orderId,
          status: status as OrderStatus,
          actor: index === 0 ? "customer" : "seed",
          createdAt: new Date(placedAt.getTime() + index * 6 * 60 * 60 * 1000),
        })),
      );
    }
  });
}
