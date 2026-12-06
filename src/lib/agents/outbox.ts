import { desc, eq, inArray } from "drizzle-orm";
import type { Db, DbOrTx } from "@/lib/db/client";
import { customers, outbox, type OutboxMessage } from "@/lib/db/schema";

/**
 * Outbound messages. A message is "sent" only when a provider accepted it.
 * With no provider connected it stays "ready", and the farmer can send it by
 * hand from his own phone. Nothing here ever claims a delivery that did not happen.
 */

export type DeliveryCount = { sent: number; ready: number; failed: number; blocked: number };

function emailProvider(): { key: string; from: string } | null {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAHSOOL_FROM_EMAIL?.trim();
  return key && from ? { key, from } : null;
}

export function providerStatus(): { email: boolean; whatsapp: boolean } {
  return { email: emailProvider() !== null, whatsapp: false };
}

/** Try to hand "ready" messages to a provider. Returns what actually happened. */
export async function deliver(db: Db, ids: string[]): Promise<DeliveryCount> {
  const count: DeliveryCount = { sent: 0, ready: 0, failed: 0, blocked: 0 };
  if (ids.length === 0) return count;
  const rows = await db
    .select({ message: outbox, customer: customers })
    .from(outbox)
    .leftJoin(customers, eq(outbox.customerId, customers.id))
    .where(inArray(outbox.id, ids));
  const provider = emailProvider();

  for (const { message, customer } of rows) {
    if (message.status !== "ready") continue;
    if (!customer || customer.isDemo) {
      await mark(db, message.id, "blocked", "Demo customers are never messaged.");
      count.blocked += 1;
      continue;
    }
    if (message.channel !== "email" || !provider || !customer.email) {
      // No provider for this channel: it waits for the farmer to send by hand.
      count.ready += 1;
      continue;
    }
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${provider.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: provider.from,
          to: [customer.email],
          subject: message.subject || "Mahsool",
          text: message.actionUrl ? `${message.body}\n\n${message.actionUrl}` : message.body,
        }),
      });
      if (!response.ok) throw new Error(`Provider answered ${response.status}`);
      await db.update(outbox).set({ status: "sent", sentAt: new Date(), reason: null }).where(eq(outbox.id, message.id));
      count.sent += 1;
    } catch (error) {
      await mark(db, message.id, "failed", error instanceof Error ? error.message : "Delivery failed");
      count.failed += 1;
    }
  }
  return count;
}

async function mark(db: DbOrTx, id: string, status: "blocked" | "failed", reason: string): Promise<void> {
  await db.update(outbox).set({ status, reason }).where(eq(outbox.id, id));
}

/** A link that opens the farmer's own WhatsApp with the message already written. */
export function whatsappLink(phone: string, body: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(body)}`;
}

export type OutboxRow = { message: OutboxMessage; customer: typeof customers.$inferSelect | null };

export async function listOutbox(db: DbOrTx, farmId: string, limit = 40): Promise<OutboxRow[]> {
  return db
    .select({ message: outbox, customer: customers })
    .from(outbox)
    .leftJoin(customers, eq(outbox.customerId, customers.id))
    .where(eq(outbox.farmId, farmId))
    .orderBy(desc(outbox.createdAt))
    .limit(limit);
}
