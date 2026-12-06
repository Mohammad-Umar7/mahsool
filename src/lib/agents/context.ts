import { eq } from "drizzle-orm";
import type { DbOrTx } from "@/lib/db/client";
import { countActiveFollowers } from "@/lib/db/queries/customers";
import { listAllProducts } from "@/lib/db/queries/farms";
import { listOrdersForFarm } from "@/lib/db/queries/orders";
import { listVisitsForFarm } from "@/lib/db/queries/visits";
import { farmMemory, type Farm } from "@/lib/db/schema";
import { getVillage } from "@/lib/domain/liwa";
import { listPendingApprovals } from "./approvals";
import { orderView } from "./tools/orders";
import { listingView } from "./tools/shop";

/**
 * The state of one farm, written out for an agent at the start of a run.
 * It changes on every request, so it travels in the user turn and never in
 * the system prompt. It carries no phone number, email or address.
 */
export async function farmBrief(db: DbOrTx, farm: Farm, now: Date): Promise<string> {
  const [listings, orders, visits, pending, followers, memory] = await Promise.all([
    listAllProducts(db, farm.id),
    listOrdersForFarm(db, farm.id, 25),
    listVisitsForFarm(db, farm.id, 15),
    listPendingApprovals(db, farm.id),
    countActiveFollowers(db, farm.id),
    db.select().from(farmMemory).where(eq(farmMemory.farmId, farm.id)),
  ]);
  const village = getVillage(farm.village);
  const when = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);

  const lines: string[] = [
    `<farm_state>`,
    `Now: ${when}, UAE time.`,
    `Farm: ${farm.nameEn} (${farm.nameAr}), ${village?.nameEn ?? farm.village}, Liwa.${farm.isDemo ? " This is a demo farm with sample data." : ""}`,
    `Farmer is addressed as: ${farm.farmerName || "the farmer"}.`,
    `Delivery fee: AED ${farm.deliveryFils / 100}. Hosts visits: ${farm.offersVisits ? "yes" : "no"}.`,
    ``,
    `Listings (${listings.length}):`,
  ];
  if (listings.length === 0) lines.push("- none yet");
  for (const product of listings) {
    const view = listingView(product);
    lines.push(
      `- ${view.id} | ${view.nameEn} / ${view.nameAr} | AED ${view.priceAed} per ${view.unit} | ${view.stock} in stock | ${view.status}`,
    );
  }

  const open = orders.filter((detail) => !["delivered", "cancelled"].includes(detail.order.status));
  lines.push(``, `Open orders (${open.length}):`);
  if (open.length === 0) lines.push("- none");
  for (const detail of open) {
    const view = orderView(detail);
    const items = view.items.map((item) => `${item.qty} × ${item.name}`).join(", ");
    lines.push(
      `- ${view.code} | ${view.status} | ${items} | AED ${view.totalAed} | ${view.customer}${view.emirate ? `, ${view.emirate}` : ""} | ${view.fulfilment} | ${view.payment}${view.isDemo ? " | demo" : ""}`,
    );
  }

  const asked = visits.filter(({ visit }) => visit.status === "requested");
  lines.push(``, `Visit requests waiting (${asked.length}):`);
  if (asked.length === 0) lines.push("- none");
  for (const { visit } of asked) {
    lines.push(`- ${visit.code} | ${visit.day} ${visit.slot} | ${visit.partySize} people`);
  }

  lines.push(``, `Waiting for the farmer's yes (${pending.length}):`);
  if (pending.length === 0) lines.push("- nothing");
  for (const approval of pending) {
    lines.push(`- ${approval.id} | ${approval.kind} | ${approval.questionAr} | ${approval.questionEn}`);
  }

  lines.push(``, `Followers who asked for harvest news: ${followers}.`);
  if (memory.length > 0) {
    lines.push(``, `Remembered about this farm:`);
    for (const row of memory) lines.push(`- ${row.topic}: ${row.fact}`);
  }
  lines.push(`</farm_state>`);
  return lines.join("\n");
}
