import { asc, desc, eq, inArray } from "drizzle-orm";
import type { Locale } from "@/lib/i18n/config";
import { newId, newOrderCode } from "@/lib/utils/ids";
import type { Db, DbOrTx } from "../client";
import {
  customers,
  farms,
  orderEvents,
  orderItems,
  orders,
  products,
  type Customer,
  type Farm,
  type Order,
  type OrderEvent,
  type OrderItem,
  type OrderStatus,
} from "../schema";
import { followFarm, upsertCustomer } from "./customers";
import { emitEvent } from "./events";
import { returnStock, takeStock } from "./farms";

export type OrderInput = {
  farmId: string;
  lines: Array<{ productId: string; qty: number }>;
  customer: { name: string; phone: string; email?: string | null; locale: Locale; emirate: string };
  fulfilment: "delivery" | "pickup";
  address?: string | null;
  notes?: string | null;
  payment: "cash_on_delivery" | "bank_transfer";
  source: string;
  /** Set when the visitor also ticked "tell me about the next harvest". */
  follow?: { channel: "email" | "whatsapp"; consentText: string } | null;
};

export type OrderProblem =
  | { code: "empty" }
  | { code: "farm_not_found" }
  | { code: "product_unavailable"; productId: string }
  | { code: "out_of_stock"; productId: string; nameEn: string; nameAr: string; available: number };

export type OrderResult =
  | { ok: true; order: Order; eventId: string }
  | { ok: false; problem: OrderProblem };

class OrderAbort extends Error {
  constructor(readonly problem: OrderProblem) {
    super(problem.code);
  }
}

/**
 * Place an order request. Prices and names come from the database, never from
 * the browser. Stock is taken inside the transaction, so two visitors cannot
 * both buy the last box.
 */
export async function createOrder(db: Db, input: OrderInput): Promise<OrderResult> {
  const lines = input.lines.filter((line) => Number.isInteger(line.qty) && line.qty > 0);
  if (lines.length === 0) return { ok: false, problem: { code: "empty" } };

  try {
    return await db.transaction(async (tx) => {
      const [farm] = await tx.select().from(farms).where(eq(farms.id, input.farmId)).limit(1);
      if (!farm || farm.status !== "live") throw new OrderAbort({ code: "farm_not_found" });

      const rows = await tx
        .select()
        .from(products)
        .where(inArray(products.id, lines.map((line) => line.productId)));

      let subtotal = 0;
      const items: Array<Omit<OrderItem, "orderId">> = [];
      for (const line of lines) {
        const product = rows.find((row) => row.id === line.productId);
        if (!product || product.farmId !== farm.id || product.status !== "live") {
          throw new OrderAbort({ code: "product_unavailable", productId: line.productId });
        }
        const taken = await takeStock(tx, product.id, line.qty);
        if (!taken) {
          throw new OrderAbort({
            code: "out_of_stock",
            productId: product.id,
            nameEn: product.nameEn,
            nameAr: product.nameAr,
            available: product.stock,
          });
        }
        subtotal += product.priceFils * line.qty;
        items.push({
          id: newId("item"),
          productId: product.id,
          nameEn: `${product.nameEn}, ${product.unitEn}`,
          nameAr: `${product.nameAr}، ${product.unitAr}`,
          qty: line.qty,
          unitPriceFils: product.priceFils,
        });
      }

      const customer = await upsertCustomer(tx, input.customer);
      const delivery = input.fulfilment === "delivery" ? farm.deliveryFils : 0;

      const [order] = await tx
        .insert(orders)
        .values({
          id: newId("ord"),
          code: newOrderCode(),
          farmId: farm.id,
          customerId: customer.id,
          status: "requested",
          fulfilment: input.fulfilment,
          emirate: input.customer.emirate,
          address: input.fulfilment === "delivery" ? (input.address?.trim() || null) : null,
          notes: input.notes?.trim() || null,
          subtotalFils: subtotal,
          deliveryFils: delivery,
          totalFils: subtotal + delivery,
          payment: input.payment,
          source: input.source,
          // Nobody will pack an order placed on a demo farm, so it never counts as a real one.
          isDemo: farm.isDemo,
        })
        .returning();

      await tx.insert(orderItems).values(items.map((item) => ({ ...item, orderId: order!.id })));
      await tx.insert(orderEvents).values({
        id: newId("oev"),
        orderId: order!.id,
        status: "requested",
        actor: "customer",
      });

      if (input.follow) {
        await followFarm(tx, {
          customerId: customer.id,
          farmId: farm.id,
          channel: input.follow.channel,
          consentText: input.follow.consentText,
          source: input.source,
        });
      }

      const event = await emitEvent(tx, "order.created", farm.id, { orderId: order!.id, code: order!.code });
      return { ok: true as const, order: order!, eventId: event.id };
    });
  } catch (error) {
    if (error instanceof OrderAbort) return { ok: false, problem: error.problem };
    throw error;
  }
}

export type OrderDetail = {
  order: Order;
  items: OrderItem[];
  events: OrderEvent[];
  farm: Pick<Farm, "id" | "slug" | "nameEn" | "nameAr" | "village" | "isDemo">;
  customer: Customer;
};

async function loadDetail(db: DbOrTx, order: Order): Promise<OrderDetail> {
  const [items, trail, farmRows, customerRows] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
    db.select().from(orderEvents).where(eq(orderEvents.orderId, order.id)).orderBy(asc(orderEvents.createdAt)),
    db
      .select({
        id: farms.id,
        slug: farms.slug,
        nameEn: farms.nameEn,
        nameAr: farms.nameAr,
        village: farms.village,
        isDemo: farms.isDemo,
      })
      .from(farms)
      .where(eq(farms.id, order.farmId))
      .limit(1),
    db.select().from(customers).where(eq(customers.id, order.customerId)).limit(1),
  ]);
  return { order, items, events: trail, farm: farmRows[0]!, customer: customerRows[0]! };
}

export async function getOrderByCode(db: DbOrTx, code: string): Promise<OrderDetail | null> {
  const [order] = await db.select().from(orders).where(eq(orders.code, code.toUpperCase())).limit(1);
  return order ? loadDetail(db, order) : null;
}

export async function getOrderById(db: DbOrTx, id: string): Promise<OrderDetail | null> {
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  return order ? loadDetail(db, order) : null;
}

export async function listOrdersForFarm(db: DbOrTx, farmId: string, limit = 50): Promise<OrderDetail[]> {
  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.farmId, farmId))
    .orderBy(desc(orders.createdAt))
    .limit(limit);
  return Promise.all(rows.map((order) => loadDetail(db, order)));
}

export async function listRecentOrders(db: DbOrTx, limit = 50): Promise<OrderDetail[]> {
  const rows = await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(limit);
  return Promise.all(rows.map((order) => loadDetail(db, order)));
}

/** Moves an order forward (or cancels it). Only these steps are allowed. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  requested: ["confirmed", "cancelled"],
  confirmed: ["packed", "cancelled"],
  packed: ["on_the_way", "delivered", "cancelled"],
  on_the_way: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function canMove(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT_STATUSES[from].includes(to);
}

export type StatusChange =
  | { ok: true; order: Order }
  | { ok: false; reason: "not_found" | "not_allowed"; from?: OrderStatus };

export async function setOrderStatus(
  db: Db,
  orderId: string,
  to: OrderStatus,
  actor: string,
  note: { en?: string; ar?: string } = {},
): Promise<StatusChange> {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (!order) return { ok: false as const, reason: "not_found" as const };
    if (!canMove(order.status, to)) {
      return { ok: false as const, reason: "not_allowed" as const, from: order.status };
    }

    if (to === "cancelled") {
      // Put the boxes back on the shelf.
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
      for (const item of items) await returnStock(tx, item.productId, item.qty);
    }

    const [updated] = await tx
      .update(orders)
      .set({ status: to, updatedAt: new Date() })
      .where(eq(orders.id, order.id))
      .returning();
    await tx.insert(orderEvents).values({
      id: newId("oev"),
      orderId: order.id,
      status: to,
      actor,
      noteEn: note.en ?? "",
      noteAr: note.ar ?? "",
    });
    return { ok: true as const, order: updated! };
  });
}
