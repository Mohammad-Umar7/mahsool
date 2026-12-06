import { and, count, eq, gte, inArray, sql } from "drizzle-orm";
import { newId, newStallCode, newToken } from "@/lib/utils/ids";
import type { Db, DbOrTx } from "../client";
import {
  agentRuns,
  approvals,
  events,
  farms,
  follows,
  orders,
  products,
  visits,
  type Farm,
} from "../schema";
import { seedDemo } from "../seed";

/* -------------------------------------------------------------------------- */
/* Bringing a real farm on                                                      */
/* -------------------------------------------------------------------------- */

export type NewFarm = {
  nameEn: string;
  nameAr: string;
  village: string;
  farmerName: string;
  farmerPhone?: string | null;
  taglineEn?: string;
  taglineAr?: string;
  storyEn?: string;
  storyAr?: string;
  palmCount?: number | null;
  foundedYear?: number | null;
  deliveryFils?: number;
  offersVisits?: boolean;
};

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    // Drop the accents that NFKD splits off, so "ā" becomes "a" and not a dash.
    .replace(/\p{M}+/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

async function freeSlug(db: DbOrTx, wanted: string): Promise<string> {
  const base = wanted || "farm";
  for (let attempt = 1; attempt < 50; attempt += 1) {
    const slug = attempt === 1 ? base : `${base}-${attempt}`;
    const [taken] = await db.select({ id: farms.id }).from(farms).where(eq(farms.slug, slug)).limit(1);
    if (!taken) return slug;
  }
  return `${base}-${newStallCode()}`;
}

/**
 * Add a real farm. It gets a private voice link for the farmer and a short
 * code for the QR on the stall. It starts with an empty shelf: the farmer
 * fills it by talking.
 */
export async function createFarm(db: Db, input: NewFarm): Promise<Farm> {
  const slug = await freeSlug(db, slugify(input.nameEn));
  const [farm] = await db
    .insert(farms)
    .values({
      id: newId("farm"),
      slug,
      nameEn: input.nameEn.trim(),
      nameAr: input.nameAr.trim(),
      village: input.village,
      farmerName: input.farmerName.trim(),
      farmerPhone: input.farmerPhone ?? null,
      taglineEn: input.taglineEn?.trim() ?? "",
      taglineAr: input.taglineAr?.trim() ?? "",
      storyEn: input.storyEn?.trim() ?? "",
      storyAr: input.storyAr?.trim() ?? "",
      palmCount: input.palmCount ?? null,
      foundedYear: input.foundedYear ?? null,
      deliveryFils: input.deliveryFils ?? 2500,
      offersVisits: input.offersVisits ?? true,
      voiceToken: newToken(),
      stallCode: newStallCode(),
      // Every farm gets its own grove in the 3D scene, and keeps it.
      sceneSeed: 1 + Math.floor(Math.random() * 9000),
      isDemo: false,
      status: "live",
    })
    .returning();
  return farm!;
}

/* -------------------------------------------------------------------------- */
/* Putting the demo farms back as they were                                     */
/* -------------------------------------------------------------------------- */

/** Remove everything visitors and agents did to the demo farms, and seed them again. Real farms are untouched. */
export async function resetDemo(db: Db): Promise<number> {
  const demo = (await db.select({ id: farms.id }).from(farms).where(eq(farms.isDemo, true))).map((row) => row.id);
  if (demo.length > 0) {
    await db.transaction(async (tx) => {
      // Orders and visits point at farms without a cascade, so they go first.
      await tx.delete(orders).where(inArray(orders.farmId, demo));
      await tx.delete(visits).where(inArray(visits.farmId, demo));
      // Listings, harvest notes, follows, messages, runs, approvals and the outbox go with the farm.
      await tx.delete(farms).where(inArray(farms.id, demo));
    });
  }
  await seedDemo(db);
  return demo.length;
}

/* -------------------------------------------------------------------------- */
/* What the host sees                                                           */
/* -------------------------------------------------------------------------- */

export type HostFarm = {
  farm: Farm;
  listings: number;
  liveListings: number;
  orders: number;
  openOrders: number;
  revenueFils: number;
  followers: number;
  pendingApprovals: number;
};

export type HostOverview = {
  farms: HostFarm[];
  totals: {
    farms: number;
    realFarms: number;
    orders: number;
    realOrders: number;
    revenueFils: number;
    followers: number;
    visits: number;
    runs24h: number;
    waitingEvents: number;
  };
  sources: Array<{ source: string; orders: number }>;
};

const OPEN = ["requested", "confirmed", "packed", "on_the_way"] as const;

export async function hostOverview(db: Db, now: Date = new Date()): Promise<HostOverview> {
  const allFarms = await db.select().from(farms).orderBy(farms.isDemo, farms.createdAt);
  const [productRows, orderRows, followRows, approvalRows, visitRows, runRows, eventRows, sourceRows] = await Promise.all([
    db
      .select({ farmId: products.farmId, status: products.status, n: count() })
      .from(products)
      .groupBy(products.farmId, products.status),
    db
      .select({
        farmId: orders.farmId,
        status: orders.status,
        isDemo: orders.isDemo,
        n: count(),
        total: sql<number>`coalesce(sum(${orders.totalFils}), 0)::int`,
      })
      .from(orders)
      .groupBy(orders.farmId, orders.status, orders.isDemo),
    db
      .select({ farmId: follows.farmId, n: count() })
      .from(follows)
      .where(sql`${follows.unsubscribedAt} is null`)
      .groupBy(follows.farmId),
    db
      .select({ farmId: approvals.farmId, n: count() })
      .from(approvals)
      .where(eq(approvals.status, "pending"))
      .groupBy(approvals.farmId),
    db.select({ n: count() }).from(visits),
    db
      .select({ n: count() })
      .from(agentRuns)
      .where(and(gte(agentRuns.startedAt, new Date(now.getTime() - 24 * 60 * 60 * 1000)), eq(agentRuns.isEval, false))),
    db.select({ n: count() }).from(events).where(eq(events.status, "pending")),
    db
      .select({ farmId: orders.farmId, source: orders.source, n: count() })
      .from(orders)
      .where(eq(orders.isDemo, false))
      .groupBy(orders.farmId, orders.source),
  ]);

  // An order only counts as real when a real farm received it.
  const demoFarms = new Set(allFarms.filter((farm) => farm.isDemo).map((farm) => farm.id));
  const realOrderRows = orderRows.filter((row) => !row.isDemo && !demoFarms.has(row.farmId));
  const bySource = new Map<string, number>();
  for (const row of sourceRows) {
    if (demoFarms.has(row.farmId)) continue;
    bySource.set(row.source, (bySource.get(row.source) ?? 0) + row.n);
  }

  const perFarm = allFarms.map((farm): HostFarm => {
    const mine = orderRows.filter((row) => row.farmId === farm.id);
    const counted = mine.filter((row) => row.status !== "cancelled");
    return {
      farm,
      listings: productRows.filter((row) => row.farmId === farm.id).reduce((sum, row) => sum + row.n, 0),
      liveListings: productRows.find((row) => row.farmId === farm.id && row.status === "live")?.n ?? 0,
      orders: mine.reduce((sum, row) => sum + row.n, 0),
      openOrders: mine.filter((row) => (OPEN as readonly string[]).includes(row.status)).reduce((sum, row) => sum + row.n, 0),
      revenueFils: counted.reduce((sum, row) => sum + Number(row.total), 0),
      followers: followRows.find((row) => row.farmId === farm.id)?.n ?? 0,
      pendingApprovals: approvalRows.find((row) => row.farmId === farm.id)?.n ?? 0,
    };
  });

  return {
    farms: perFarm,
    totals: {
      farms: allFarms.length,
      realFarms: allFarms.filter((farm) => !farm.isDemo).length,
      orders: orderRows.reduce((sum, row) => sum + row.n, 0),
      realOrders: realOrderRows.reduce((sum, row) => sum + row.n, 0),
      revenueFils: realOrderRows.filter((row) => row.status !== "cancelled").reduce((sum, row) => sum + Number(row.total), 0),
      followers: followRows.reduce((sum, row) => sum + row.n, 0),
      visits: visitRows[0]?.n ?? 0,
      runs24h: runRows[0]?.n ?? 0,
      waitingEvents: eventRows[0]?.n ?? 0,
    },
    sources: [...bySource].map(([source, n]) => ({ source, orders: n })).sort((a, b) => b.orders - a.orders),
  };
}
