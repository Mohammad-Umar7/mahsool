import { and, desc, eq, inArray } from "drizzle-orm";
import type { Db, DbOrTx } from "@/lib/db/client";
import { emitEvent, finishEvent } from "@/lib/db/queries/events";
import { setOrderStatus } from "@/lib/db/queries/orders";
import {
  approvals,
  follows,
  orders,
  outbox,
  products,
  visits,
  type AgentKey,
  type Approval,
  type ApprovalKind,
} from "@/lib/db/schema";
import { newId } from "@/lib/utils/ids";
import { deliver } from "./outbox";
import type { Bilingual } from "./types";

/**
 * When a guardrail says "ask the farmer", the agent does not act. It writes
 * down exactly what it would do and a question the farmer can hear. The change
 * is applied here, by plain code, only after a yes. The model is not involved
 * in applying it, so what was approved is exactly what happens.
 */
export type ApprovalAction =
  | { type: "publish_listing"; productId: string }
  | { type: "price_change"; productId: string; priceFils: number }
  | { type: "broadcast" }
  | { type: "confirm_order"; orderId: string }
  | { type: "cancel_order"; orderId: string }
  | { type: "confirm_visit"; visitId: string };

export async function requestApproval(
  db: DbOrTx,
  request: {
    farmId: string;
    runId: string | null;
    agent: AgentKey;
    kind: ApprovalKind;
    question: Bilingual;
    action: ApprovalAction;
  },
): Promise<Approval> {
  // Asking twice for the same thing would only confuse the farmer.
  if (request.action.type !== "broadcast") {
    const pending = await listPendingApprovals(db, request.farmId);
    const same = pending.find(
      (item) => item.kind === request.kind && JSON.stringify(item.action) === JSON.stringify(request.action),
    );
    if (same) return same;
  }
  const [created] = await db
    .insert(approvals)
    .values({
      id: newId("apr"),
      farmId: request.farmId,
      runId: request.runId,
      agent: request.agent,
      kind: request.kind,
      questionEn: request.question.en,
      questionAr: request.question.ar,
      action: request.action,
    })
    .returning();
  return created!;
}

/**
 * The questions still waiting for the farmer. A question whose subject has
 * moved on without it (he accepted the order with a tap, the listing went live
 * another way) is retired first, so he is never asked about something already settled.
 */
export async function listPendingApprovals(db: DbOrTx, farmId: string): Promise<Approval[]> {
  const pending = await db
    .select()
    .from(approvals)
    .where(and(eq(approvals.farmId, farmId), eq(approvals.status, "pending")))
    .orderBy(desc(approvals.createdAt));
  const live: Approval[] = [];
  for (const approval of pending) {
    if (await stillApplies(db, approval.action as ApprovalAction)) {
      live.push(approval);
    } else {
      await db
        .update(approvals)
        .set({ status: "expired", decidedBy: "system", decidedAt: new Date() })
        .where(and(eq(approvals.id, approval.id), eq(approvals.status, "pending")));
    }
  }
  return live;
}

async function stillApplies(db: DbOrTx, action: ApprovalAction): Promise<boolean> {
  switch (action.type) {
    case "publish_listing": {
      const [product] = await db.select({ status: products.status }).from(products).where(eq(products.id, action.productId)).limit(1);
      return product?.status === "draft";
    }
    case "price_change": {
      const [product] = await db.select({ id: products.id }).from(products).where(eq(products.id, action.productId)).limit(1);
      return Boolean(product);
    }
    case "confirm_order": {
      const [order] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, action.orderId)).limit(1);
      return order?.status === "requested";
    }
    case "cancel_order": {
      const [order] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, action.orderId)).limit(1);
      return Boolean(order) && order!.status !== "cancelled" && order!.status !== "delivered";
    }
    case "confirm_visit": {
      const [visit] = await db.select({ status: visits.status }).from(visits).where(eq(visits.id, action.visitId)).limit(1);
      return visit?.status === "requested";
    }
    case "broadcast":
      // Its drafts are written right after the question is asked, so it is left alone here.
      return true;
  }
}

export type Decision =
  | { ok: true; approval: Approval; effect: Bilingual }
  | { ok: false; reason: "not_found" | "already_decided" | "failed"; detail?: string };

/** Apply or drop a pending approval. `by` says who decided: "farmer:tap", "farmer:voice" or "host". */
export async function decideApproval(
  db: Db,
  approvalId: string,
  decision: "approved" | "rejected",
  by: string,
  farmId?: string,
): Promise<Decision> {
  const [approval] = await db.select().from(approvals).where(eq(approvals.id, approvalId)).limit(1);
  if (!approval || (farmId && approval.farmId !== farmId)) return { ok: false, reason: "not_found" };

  // Claim it first, so two taps cannot apply the same change twice.
  const claimed = await db
    .update(approvals)
    .set({ status: decision, decidedBy: by, decidedAt: new Date() })
    .where(and(eq(approvals.id, approvalId), eq(approvals.status, "pending")))
    .returning();
  if (claimed.length === 0) return { ok: false, reason: "already_decided" };

  const action = approval.action as ApprovalAction;
  let effect: Bilingual;
  try {
    effect = decision === "approved" ? await apply(db, approval, action) : await drop(db, approval, action);
  } catch (error) {
    // Put the question back, so the farmer can be asked again.
    await db
      .update(approvals)
      .set({ status: "pending", decidedBy: null, decidedAt: null })
      .where(eq(approvals.id, approvalId));
    return { ok: false, reason: "failed", detail: error instanceof Error ? error.message : "unknown" };
  }

  const event = await emitEvent(db, "approval.decided", approval.farmId, {
    approvalId,
    kind: approval.kind,
    decision,
    by,
  });
  // Nothing is left for an agent to do: the change was applied above.
  await finishEvent(db, event.id, "done");
  return { ok: true, approval: claimed[0]!, effect };
}

async function apply(db: Db, approval: Approval, action: ApprovalAction): Promise<Bilingual> {
  switch (action.type) {
    case "publish_listing": {
      await db
        .update(products)
        // updatedBy is left alone: it still names the run that wrote the listing.
        .set({ status: "live", updatedAt: new Date() })
        .where(and(eq(products.id, action.productId), eq(products.farmId, approval.farmId)));
      return { en: "The listing is now on sale.", ar: "المنتج معروض للبيع الآن." };
    }
    case "price_change": {
      await db
        .update(products)
        .set({ priceFils: action.priceFils, updatedBy: approval.runId ?? "farmer", updatedAt: new Date() })
        .where(and(eq(products.id, action.productId), eq(products.farmId, approval.farmId)));
      return { en: "The new price is live.", ar: "السعر الجديد معروض الآن." };
    }
    case "broadcast": {
      const drafts = await db
        .update(outbox)
        .set({ status: "ready" })
        .where(and(eq(outbox.approvalId, approval.id), eq(outbox.status, "draft")))
        .returning({ id: outbox.id, followId: outbox.followId });
      const followIds = drafts.map((row) => row.followId).filter((id): id is string => Boolean(id));
      if (followIds.length > 0) {
        await db.update(follows).set({ lastMessagedAt: new Date() }).where(inArray(follows.id, followIds));
      }
      const result = await deliver(
        db,
        drafts.map((row) => row.id),
      );
      return {
        en: `${result.sent} sent, ${result.ready} ready for you to send by hand.`,
        ar: `أُرسلت ${result.sent}، و${result.ready} جاهزة لترسلها بيدك.`,
      };
    }
    case "confirm_order": {
      const change = await setOrderStatus(db, action.orderId, "confirmed", "farmer", {
        en: "The farm confirmed your order.",
        ar: "أكدت المزرعة طلبك.",
      });
      if (!change.ok) throw new Error(`order ${change.reason}`);
      return { en: "The order is confirmed.", ar: "تم تأكيد الطلب." };
    }
    case "cancel_order": {
      const change = await setOrderStatus(db, action.orderId, "cancelled", "farmer", {
        en: "The farm cancelled this order.",
        ar: "ألغت المزرعة هذا الطلب.",
      });
      if (!change.ok) throw new Error(`order ${change.reason}`);
      return { en: "The order is cancelled and the stock is back.", ar: "أُلغي الطلب وعادت الكمية." };
    }
    case "confirm_visit": {
      await db
        .update(visits)
        .set({ status: "confirmed" })
        .where(and(eq(visits.id, action.visitId), eq(visits.farmId, approval.farmId)));
      return { en: "The visit is confirmed.", ar: "تم تأكيد الزيارة." };
    }
  }
}

async function drop(db: Db, approval: Approval, action: ApprovalAction): Promise<Bilingual> {
  if (action.type === "broadcast") {
    await db
      .update(outbox)
      .set({ status: "blocked", reason: "The farmer said no." })
      .where(and(eq(outbox.approvalId, approval.id), eq(outbox.status, "draft")));
    return { en: "The message was not sent.", ar: "لم تُرسل الرسالة." };
  }
  return { en: "Nothing was changed.", ar: "لم يتغير شيء." };
}
