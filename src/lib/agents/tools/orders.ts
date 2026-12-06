import { z } from "zod";
import { getOrderByCode, listOrdersForFarm, setOrderStatus, type OrderDetail } from "@/lib/db/queries/orders";
import { listVisitsForFarm } from "@/lib/db/queries/visits";
import { outbox, visits } from "@/lib/db/schema";
import { getEmirateName } from "@/lib/domain/liwa";
import { maskName, redactText } from "@/lib/domain/privacy";
import { newId } from "@/lib/utils/ids";
import { filsToAed, formatAed } from "@/lib/utils/money";
import { eq } from "drizzle-orm";
import { guardMessageText } from "../guardrails";
import { deliver } from "../outbox";
import { defineTool, type AnyTool, type ToolContext, type ToolResult } from "../types";

/** What an agent is told about an order. No phone, no email, no address. */
export function orderView(detail: OrderDetail) {
  const { order, items, customer } = detail;
  return {
    code: order.code,
    status: order.status,
    placedAt: order.createdAt.toISOString(),
    customer: maskName(customer.name),
    customerLanguage: customer.locale,
    emirate: order.emirate ? getEmirateName(order.emirate) : null,
    fulfilment: order.fulfilment,
    payment: order.payment,
    totalAed: filsToAed(order.totalFils),
    items: items.map((item) => ({ name: item.nameEn, nameAr: item.nameAr, qty: item.qty })),
    note: order.notes ? redactText(order.notes) : null,
    source: order.source,
    isDemo: order.isDemo,
  };
}

async function ownOrder(ctx: ToolContext, code: string): Promise<OrderDetail | null> {
  const detail = await getOrderByCode(ctx.db, code.trim());
  return detail && detail.order.farmId === ctx.farm.id ? detail : null;
}

const missing = (code: string): ToolResult => ({
  ok: false,
  data: { error: `This farm has no order with the code ${code}. Call list_orders to see the codes.` },
});

function orderLine(detail: OrderDetail, locale: "en" | "ar"): string {
  const items = detail.items
    .map((item) => `${item.qty} × ${locale === "ar" ? item.nameAr : item.nameEn}`)
    .join(locale === "ar" ? "، " : ", ");
  const place = detail.order.fulfilment === "pickup" ? (locale === "ar" ? "استلام من المزرعة" : "pickup at the farm") : "";
  const emirate = detail.order.emirate ? getEmirateName(detail.order.emirate, locale) : "";
  return [items, place || emirate, formatAed(detail.order.totalFils, locale)].filter(Boolean).join(locale === "ar" ? "، " : ", ");
}

const listOrders = defineTool({
  name: "list_orders",
  description:
    "List this farm's recent orders with code, status, items, total, the customer's first name and emirate. Use it to see what is waiting for the farmer.",
  input: z.object({
    only: z
      .enum(["open", "requested", "confirmed", "packed", "on_the_way", "delivered", "cancelled"])
      .optional()
      .describe('"open" means anything not yet delivered or cancelled. Leave out for everything recent.'),
  }),
  effect: "read",
  async run(input, ctx) {
    const all = await listOrdersForFarm(ctx.db, ctx.farm.id, 30);
    const wanted = all.filter((detail) => {
      if (!input.only) return true;
      if (input.only === "open") return !["delivered", "cancelled"].includes(detail.order.status);
      return detail.order.status === input.only;
    });
    return { ok: true, data: { orders: wanted.map(orderView) } };
  },
});

const confirmOrder = defineTool({
  name: "confirm_order",
  description:
    "Confirm an order request. When the farmer himself has just told you to confirm it, it is confirmed at once. Otherwise the farmer is asked first and it is confirmed when he says yes.",
  input: z.object({ code: z.string().describe("The order code, e.g. MH-7K2QX.") }),
  effect: "write",
  async run(input, ctx) {
    const detail = await ownOrder(ctx, input.code);
    if (!detail) return missing(input.code);
    if (detail.order.status !== "requested") {
      return { ok: false, data: { error: `Order ${detail.order.code} is already ${detail.order.status}.` } };
    }
    if (ctx.audience === "farmer") {
      await ctx.guard({
        outcome: "allow",
        rule: "farmer_decides_orders",
        reason: { en: "The farmer asked for this himself.", ar: "المزارع طلب ذلك بنفسه." },
      });
      const change = await setOrderStatus(ctx.db, detail.order.id, "confirmed", "farmer", {
        en: "The farm confirmed your order.",
        ar: "أكدت المزرعة طلبك.",
      });
      if (!change.ok) return { ok: false, data: { error: `Could not confirm: ${change.reason}.` } };
      return {
        ok: true,
        data: { code: detail.order.code, status: "confirmed" },
        note: { en: `Order ${detail.order.code} confirmed.`, ar: `تم تأكيد الطلب ${detail.order.code}.` },
      };
    }
    await ctx.guard({
      outcome: "needs_approval",
      rule: "farmer_decides_orders",
      reason: { en: "Only the farmer can accept an order.", ar: "المزارع وحده يقبل الطلب." },
    });
    const approval = await ctx.ask({
      kind: "confirm_order",
      question: {
        en: `New order ${detail.order.code}: ${orderLine(detail, "en")}. Confirm it?`,
        ar: `طلب جديد ${detail.order.code}: ${orderLine(detail, "ar")}. أأكّده؟`,
      },
      action: { type: "confirm_order", orderId: detail.order.id },
    });
    return {
      ok: true,
      data: { status: "waiting_for_farmer", approvalId: approval.id, question: approval.questionAr },
      note: { en: `Asked the farmer to confirm order ${detail.order.code}.`, ar: `سُئل المزارع عن تأكيد الطلب ${detail.order.code}.` },
    };
  },
});

const advanceOrder = defineTool({
  name: "advance_order",
  description:
    'Record that a confirmed order moved on, when the farmer tells you: "packed", "the driver took it" (on_the_way) or "delivered". Orders only move forward. The customer\'s order page updates by itself.',
  input: z.object({ code: z.string(), to: z.enum(["packed", "on_the_way", "delivered"]) }),
  effect: "write",
  async run(input, ctx) {
    const detail = await ownOrder(ctx, input.code);
    if (!detail) return missing(input.code);
    if (ctx.audience !== "farmer") {
      const verdict = await ctx.guard({
        outcome: "block",
        rule: "farmer_decides_orders",
        reason: { en: "Only the farmer can say an order moved.", ar: "المزارع وحده يحدّد حالة الطلب." },
      });
      return { ok: false, data: { error: verdict.reason.en } };
    }
    const change = await setOrderStatus(ctx.db, detail.order.id, input.to, "farmer");
    if (!change.ok) {
      return {
        ok: false,
        data: { error: `An order that is ${detail.order.status} cannot move to ${input.to}.`, status: detail.order.status },
      };
    }
    return {
      ok: true,
      data: { code: detail.order.code, status: input.to },
      note: { en: `Order ${detail.order.code} marked ${input.to.replace(/_/g, " ")}.`, ar: `حُدّثت حالة الطلب ${detail.order.code}.` },
    };
  },
});

const cancelOrder = defineTool({
  name: "cancel_order",
  description:
    "Ask to cancel an order and put its boxes back in stock. This is never done on the spot: the farmer is asked to confirm, even when he asked for it, because it cannot be undone.",
  input: z.object({ code: z.string() }),
  effect: "write",
  async run(input, ctx) {
    const detail = await ownOrder(ctx, input.code);
    if (!detail) return missing(input.code);
    if (["delivered", "cancelled", "on_the_way"].includes(detail.order.status)) {
      return { ok: false, data: { error: `An order that is ${detail.order.status} cannot be cancelled.` } };
    }
    await ctx.guard({
      outcome: "needs_approval",
      rule: "cancel_needs_yes",
      reason: { en: "Cancelling cannot be undone, so the farmer is asked.", ar: "الإلغاء لا يُتراجع عنه، فيُسأل المزارع." },
    });
    const approval = await ctx.ask({
      kind: "cancel_order",
      question: {
        en: `Cancel order ${detail.order.code} (${orderLine(detail, "en")}) and put the stock back?`,
        ar: `ألغي الطلب ${detail.order.code} (${orderLine(detail, "ar")}) وأعيد الكمية؟`,
      },
      action: { type: "cancel_order", orderId: detail.order.id },
    });
    return {
      ok: true,
      data: { status: "waiting_for_farmer", approvalId: approval.id, question: approval.questionAr },
      note: { en: `Asked the farmer about cancelling ${detail.order.code}.`, ar: `سُئل المزارع عن إلغاء الطلب ${detail.order.code}.` },
    };
  },
});

const writeOrderUpdate = defineTool({
  name: "write_order_update",
  description:
    "Write a short message to the customer of one order, about that order only: a delay, a substitution, a pickup time. Write it in both languages; the customer gets the one they use. Do not put links, phone numbers or prices that differ from the order. It is delivered by a provider if one is connected; otherwise it waits for the farmer to send from his own phone.",
  input: z.object({ code: z.string(), messageEn: z.string(), messageAr: z.string() }),
  effect: "write",
  async run(input, ctx) {
    const detail = await ownOrder(ctx, input.code);
    if (!detail) return missing(input.code);
    for (const text of [input.messageEn, input.messageAr]) {
      const verdict = await ctx.guard(guardMessageText(text));
      if (verdict.outcome === "block") return { ok: false, data: { error: verdict.reason.en } };
    }
    const { customer, order } = detail;
    const demo = customer.isDemo || order.isDemo;
    await ctx.guard(
      demo
        ? {
            outcome: "block",
            rule: "demo_never_messaged",
            reason: customer.isDemo
              ? { en: "This is a demo customer.", ar: "هذا عميل تجريبي." }
              : { en: "This order was placed on a demo farm.", ar: "هذا الطلب على مزرعة تجريبية." },
          }
        : { outcome: "allow", rule: "demo_never_messaged", reason: { en: "A real customer, about their own order.", ar: "عميل حقيقي، عن طلبه." } },
    );
    const id = newId("out");
    await ctx.db.insert(outbox).values({
      id,
      farmId: ctx.farm.id,
      customerId: customer.id,
      orderId: order.id,
      runId: ctx.runId,
      agent: ctx.agent,
      channel: customer.email ? "email" : "whatsapp",
      purpose: "order_update",
      locale: customer.locale,
      subject: customer.locale === "ar" ? `طلبك ${order.code}` : `Your order ${order.code}`,
      body: customer.locale === "ar" ? input.messageAr.trim() : input.messageEn.trim(),
      status: demo ? "blocked" : "ready",
      reason: demo ? (customer.isDemo ? "Demo customers are never messaged." : "Nobody is messaged about an order on a demo farm.") : null,
    });
    if (demo) {
      return { ok: false, data: { error: "This is a demo order, so no message was written to the customer." } };
    }
    const result = await deliver(ctx.db, [id]);
    const status = result.sent > 0 ? "sent" : result.failed > 0 ? "failed" : "ready_for_farmer_to_send";
    return {
      ok: true,
      data: { status },
      note:
        status === "sent"
          ? { en: `Sent an update on order ${order.code}.`, ar: `أُرسل تحديث عن الطلب ${order.code}.` }
          : { en: `Wrote an update on order ${order.code}; it waits for the farmer to send.`, ar: `كُتب تحديث عن الطلب ${order.code}، وينتظر أن يرسله المزارع.` },
    };
  },
});

const listVisits = defineTool({
  name: "list_visits",
  description: "List visit requests for this farm: code, day, time slot, party size, status and the visitor's first name.",
  input: z.object({}),
  effect: "read",
  async run(_input, ctx) {
    const all = await listVisitsForFarm(ctx.db, ctx.farm.id, 20);
    return {
      ok: true,
      data: {
        visits: all.map(({ visit, guide }) => ({
          code: visit.code,
          day: visit.day,
          slot: visit.slot,
          partySize: visit.partySize,
          status: visit.status,
          guide: guide?.nameEn ?? null,
          note: visit.notes ? redactText(visit.notes) : null,
        })),
      },
    };
  },
});

const confirmVisit = defineTool({
  name: "confirm_visit",
  description:
    "Confirm a visit request. Done at once when the farmer himself asked; otherwise the farmer is asked first.",
  input: z.object({ code: z.string().describe("The visit code, e.g. VS-4HRMC.") }),
  effect: "write",
  async run(input, ctx) {
    const all = await listVisitsForFarm(ctx.db, ctx.farm.id, 50);
    const found = all.find(({ visit }) => visit.code === input.code.trim().toUpperCase());
    if (!found) return { ok: false, data: { error: `This farm has no visit with the code ${input.code}.` } };
    const { visit } = found;
    if (visit.status !== "requested") return { ok: false, data: { error: `Visit ${visit.code} is already ${visit.status}.` } };
    if (ctx.audience === "farmer") {
      await ctx.db.update(visits).set({ status: "confirmed" }).where(eq(visits.id, visit.id));
      return {
        ok: true,
        data: { code: visit.code, status: "confirmed" },
        note: { en: `Visit ${visit.code} confirmed.`, ar: `تم تأكيد الزيارة ${visit.code}.` },
      };
    }
    const approval = await ctx.ask({
      kind: "confirm_visit",
      question: {
        en: `Visit request ${visit.code}: ${visit.partySize} people on ${visit.day}, ${visit.slot}. Host them?`,
        ar: `طلب زيارة ${visit.code}: ${visit.partySize} أشخاص يوم ${visit.day}، ${SLOT_AR[visit.slot]}. أستقبلهم؟`,
      },
      action: { type: "confirm_visit", visitId: visit.id },
    });
    return {
      ok: true,
      data: { status: "waiting_for_farmer", approvalId: approval.id, question: approval.questionAr },
      note: { en: `Asked the farmer about visit ${visit.code}.`, ar: `سُئل المزارع عن الزيارة ${visit.code}.` },
    };
  },
});

const SLOT_AR = { morning: "الصباح", afternoon: "العصر", sunset: "الغروب" } as const;

export const orderTools: AnyTool[] = [
  listOrders,
  confirmOrder,
  advanceOrder,
  cancelOrder,
  writeOrderUpdate,
  listVisits,
  confirmVisit,
];
