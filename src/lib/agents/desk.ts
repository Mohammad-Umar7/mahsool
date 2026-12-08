import { desc, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { countActiveFollowers } from "@/lib/db/queries/customers";
import { listAllProducts } from "@/lib/db/queries/farms";
import { listOrdersForFarm, NEXT_STATUSES } from "@/lib/db/queries/orders";
import { listVisitsForFarm } from "@/lib/db/queries/visits";
import { customers, farmerMessages, type AgentKey, type Farm, type OrderStatus, type Product } from "@/lib/db/schema";
import { maskName, redactText } from "@/lib/domain/privacy";
import { listPendingApprovals } from "./approvals";
import { agentsOnline, modelId } from "./model";
import { listOutbox, providerStatus, whatsappLink } from "./outbox";

/**
 * Everything the farmer's own page shows. This is the one place that carries
 * real phone numbers and addresses, because the farmer needs them to deliver.
 * It is reachable only through the farm's private voice link, and none of it
 * is ever given to a model.
 *
 * A demo farm is the exception: its desk link is public so anyone can try it,
 * so nobody's phone, address or full name is ever put on it.
 */
export type DeskMessage = {
  id: string;
  role: "farmer" | "agent";
  via: "voice" | "text" | "system";
  text: string;
  agent: AgentKey | null;
  at: string;
};

export type DeskApproval = {
  id: string;
  kind: string;
  agent: AgentKey;
  questionAr: string;
  questionEn: string;
  at: string;
};

export type DeskOrder = {
  code: string;
  status: OrderStatus;
  next: OrderStatus[];
  fulfilment: "delivery" | "pickup";
  payment: "cash_on_delivery" | "bank_transfer";
  totalFils: number;
  items: Array<{ nameEn: string; nameAr: string; qty: number }>;
  customer: { name: string; phone: string | null; whatsapp: string | null; isDemo: boolean };
  emirate: string | null;
  address: string | null;
  notes: string | null;
  at: string;
};

export type DeskVisit = {
  code: string;
  day: string;
  slot: "morning" | "afternoon" | "sunset";
  partySize: number;
  status: "requested" | "confirmed" | "done" | "cancelled";
  customer: { name: string; phone: string | null };
  guide: { nameEn: string; nameAr: string } | null;
};

export type DeskOutbox = {
  id: string;
  purpose: "harvest_alert" | "order_update" | "visit_update";
  channel: "email" | "whatsapp";
  status: "draft" | "ready" | "sent" | "failed" | "blocked";
  reason: string | null;
  to: string;
  body: string;
  /** Opens the farmer's own WhatsApp or mail app with the message written. Null when it must not be sent. */
  sendLink: string | null;
  at: string;
};

export type DeskListing = {
  id: string;
  kind: Product["kind"];
  variety: string | null;
  /** The farmer's own photo of it, if he added one. */
  photoId: string | null;
  nameEn: string;
  nameAr: string;
  unitEn: string;
  unitAr: string;
  status: "draft" | "live" | "paused";
  priceFils: number;
  stock: number;
  byAgent: boolean;
};

export type DeskState = {
  farm: {
    id: string;
    slug: string;
    nameEn: string;
    nameAr: string;
    farmerName: string;
    isDemo: boolean;
    /** The farmer's own photo of the farm, if he added one. */
    coverPhotoId: string | null;
  };
  /** True on a demo farm: customers' contact details are left off this desk. */
  contactsHidden: boolean;
  agents: { online: boolean; model: string; email: boolean };
  messages: DeskMessage[];
  approvals: DeskApproval[];
  orders: DeskOrder[];
  visits: DeskVisit[];
  outbox: DeskOutbox[];
  listings: DeskListing[];
  followers: number;
};

const OPEN: OrderStatus[] = ["requested", "confirmed", "packed", "on_the_way"];

/** What a message looks like when the farmer sends it from his own phone. */
export function handWritten(body: string, actionUrl: string | null): string {
  return actionUrl ? `${body}\n\n${actionUrl}` : body;
}

export async function loadDesk(db: Db, farm: Farm): Promise<DeskState> {
  const [messageRows, approvals, orders, visits, outboxRows, listings, followers] = await Promise.all([
    db
      .select()
      .from(farmerMessages)
      .where(eq(farmerMessages.farmId, farm.id))
      .orderBy(desc(farmerMessages.createdAt))
      .limit(40),
    listPendingApprovals(db, farm.id),
    listOrdersForFarm(db, farm.id, 30),
    listVisitsForFarm(db, farm.id, 12),
    listOutbox(db, farm.id, 30),
    listAllProducts(db, farm.id),
    countActiveFollowers(db, farm.id),
  ]);

  const visitCustomers = new Map<string, { name: string; phone: string | null }>();
  for (const { visit } of visits) {
    if (visitCustomers.has(visit.customerId)) continue;
    const [customer] = await db.select().from(customers).where(eq(customers.id, visit.customerId)).limit(1);
    if (customer) visitCustomers.set(visit.customerId, { name: customer.name, phone: customer.phone });
  }

  // On a demo farm the desk is public: show who ordered only as "Salem E.", and no way to reach them.
  const hidden = farm.isDemo;
  const shownName = (name: string) => (hidden ? maskName(name) : name);

  const open = orders.filter((detail) => OPEN.includes(detail.order.status));
  const closed = orders.filter((detail) => !OPEN.includes(detail.order.status)).slice(0, 3);

  return {
    farm: {
      id: farm.id,
      slug: farm.slug,
      nameEn: farm.nameEn,
      nameAr: farm.nameAr,
      farmerName: farm.farmerName,
      isDemo: farm.isDemo,
      coverPhotoId: farm.coverPhotoId,
    },
    contactsHidden: hidden,
    agents: { online: agentsOnline(), model: modelId(), email: providerStatus().email },
    messages: messageRows.reverse().map((row) => ({
      id: row.id,
      role: row.role,
      via: row.via,
      text: row.text,
      agent: row.agent,
      at: row.createdAt.toISOString(),
    })),
    approvals: approvals.map((approval) => ({
      id: approval.id,
      kind: approval.kind,
      agent: approval.agent,
      questionAr: approval.questionAr,
      questionEn: approval.questionEn,
      at: approval.createdAt.toISOString(),
    })),
    orders: [...open, ...closed].map(({ order, items, customer }) => ({
      code: order.code,
      status: order.status,
      next: NEXT_STATUSES[order.status],
      fulfilment: order.fulfilment,
      payment: order.payment,
      totalFils: order.totalFils,
      items: items.map((item) => ({ nameEn: item.nameEn, nameAr: item.nameAr, qty: item.qty })),
      customer: {
        name: shownName(customer.name),
        phone: hidden ? null : customer.phone,
        // A demo customer has no real phone behind the number.
        whatsapp: customer.phone && !customer.isDemo && !hidden ? whatsappLink(customer.phone, "") : null,
        isDemo: customer.isDemo,
      },
      emirate: order.emirate,
      address: hidden ? null : order.address,
      notes: order.notes && hidden ? redactText(order.notes) : order.notes,
      at: order.createdAt.toISOString(),
    })),
    visits: visits
      .filter(({ visit }) => visit.status === "requested" || visit.status === "confirmed")
      .map(({ visit, guide }) => ({
        code: visit.code,
        day: visit.day,
        slot: visit.slot,
        partySize: visit.partySize,
        status: visit.status,
        customer: hidden
          ? { name: maskName(visitCustomers.get(visit.customerId)?.name), phone: null }
          : (visitCustomers.get(visit.customerId) ?? { name: "", phone: null }),
        guide: guide ? { nameEn: guide.nameEn, nameAr: guide.nameAr } : null,
      })),
    outbox: outboxRows
      .filter(({ message }) => message.status !== "draft")
      .map(({ message, customer }) => {
        const text = handWritten(message.body, message.actionUrl);
        const canSend = message.status === "ready" && customer && !customer.isDemo && !hidden;
        const sendLink = !canSend
          ? null
          : message.channel === "whatsapp" && customer.phone
            ? whatsappLink(customer.phone, text)
            : message.channel === "email" && customer.email
              ? `mailto:${customer.email}?subject=${encodeURIComponent(message.subject)}&body=${encodeURIComponent(text)}`
              : null;
        return {
          id: message.id,
          purpose: message.purpose,
          channel: message.channel,
          status: message.status,
          reason: message.reason,
          to: shownName(customer?.name ?? ""),
          body: message.body,
          sendLink,
          at: message.createdAt.toISOString(),
        };
      }),
    listings: listings.map((product) => ({
      id: product.id,
      kind: product.kind,
      variety: product.variety,
      photoId: product.photoId,
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      unitEn: product.unitEn,
      unitAr: product.unitAr,
      status: product.status,
      priceFils: product.priceFils,
      stock: product.stock,
      byAgent: product.updatedBy.startsWith("run_"),
    })),
    followers,
  };
}
