import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { GuideListing } from "@/lib/domain/price-guide";
import type { DbOrTx } from "../client";
import { farms, harvestUpdates, products, type Farm, type HarvestUpdate, type Product } from "../schema";

/**
 * What the browser may know about a farm. The farmer's phone and voice token
 * never leave the server.
 */
export type PublicFarm = Omit<Farm, "farmerPhone" | "voiceToken">;

export function toPublicFarm(farm: Farm): PublicFarm {
  const { farmerPhone: _phone, voiceToken: _token, ...rest } = farm;
  return rest;
}

export type FarmCard = PublicFarm & {
  productCount: number;
  fromFils: number | null;
  topProducts: Array<Pick<Product, "id" | "nameEn" | "nameAr" | "variety" | "kind" | "photoId">>;
};

export async function listFarms(db: DbOrTx): Promise<FarmCard[]> {
  const rows = await db.select().from(farms).where(eq(farms.status, "live")).orderBy(asc(farms.createdAt), asc(farms.slug));
  if (rows.length === 0) return [];

  const live = await db
    .select()
    .from(products)
    .where(and(inArray(products.farmId, rows.map((farm) => farm.id)), eq(products.status, "live")))
    .orderBy(asc(products.priceFils));

  return rows.map((farm) => {
    const mine = live.filter((product) => product.farmId === farm.id);
    return {
      ...toPublicFarm(farm),
      productCount: mine.length,
      fromFils: mine[0]?.priceFils ?? null,
      topProducts: mine.slice(0, 3).map((product) => ({
        id: product.id,
        nameEn: product.nameEn,
        nameAr: product.nameAr,
        variety: product.variety,
        kind: product.kind,
        photoId: product.photoId,
      })),
    };
  });
}

export type FarmPage = {
  farm: PublicFarm;
  products: Product[];
  harvest: HarvestUpdate[];
};

export async function getFarmBySlug(db: DbOrTx, slug: string): Promise<FarmPage | null> {
  const [farm] = await db.select().from(farms).where(eq(farms.slug, slug)).limit(1);
  if (!farm || farm.status !== "live") return null;
  return loadFarmPage(db, farm);
}

export async function getFarmByStallCode(db: DbOrTx, code: string): Promise<PublicFarm | null> {
  const [farm] = await db.select().from(farms).where(eq(farms.stallCode, code.toLowerCase())).limit(1);
  return farm ? toPublicFarm(farm) : null;
}

/** Server only: the full row, including private fields. */
export async function getFarmById(db: DbOrTx, id: string): Promise<Farm | null> {
  const [farm] = await db.select().from(farms).where(eq(farms.id, id)).limit(1);
  return farm ?? null;
}

/** Server only: resolve the farm behind a farmer's voice link. */
export async function getFarmByVoiceToken(db: DbOrTx, token: string): Promise<Farm | null> {
  if (!token) return null;
  const [farm] = await db.select().from(farms).where(eq(farms.voiceToken, token)).limit(1);
  return farm ?? null;
}

async function loadFarmPage(db: DbOrTx, farm: Farm): Promise<FarmPage> {
  const [items, harvest] = await Promise.all([
    db
      .select()
      .from(products)
      .where(and(eq(products.farmId, farm.id), eq(products.status, "live")))
      .orderBy(asc(products.kind), asc(products.priceFils)),
    db
      .select()
      .from(harvestUpdates)
      .where(eq(harvestUpdates.farmId, farm.id))
      .orderBy(desc(harvestUpdates.createdAt))
      .limit(3),
  ]);
  return { farm: toPublicFarm(farm), products: items, harvest };
}

/**
 * Live date listings on live farms, for the price guide. Only what the guide
 * needs: no names, no stock, nothing private.
 */
export async function listPriceGuideListings(db: DbOrTx): Promise<GuideListing[]> {
  return db
    .select({
      farmId: products.farmId,
      isDemo: farms.isDemo,
      variety: products.variety,
      weightGrams: products.weightGrams,
      priceFils: products.priceFils,
    })
    .from(products)
    .innerJoin(farms, eq(products.farmId, farms.id))
    .where(and(eq(farms.status, "live"), eq(products.status, "live"), eq(products.kind, "dates")));
}

/** Every product of a farm, including drafts. For the farmer and the agents. */
export async function listAllProducts(db: DbOrTx, farmId: string): Promise<Product[]> {
  return db.select().from(products).where(eq(products.farmId, farmId)).orderBy(asc(products.createdAt));
}

export async function getProduct(db: DbOrTx, id: string): Promise<Product | null> {
  const [product] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  return product ?? null;
}

export async function getProductsByIds(db: DbOrTx, ids: string[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  return db.select().from(products).where(inArray(products.id, ids));
}

/** Take stock for an order. Returns false, changing nothing, if there is not enough. */
export async function takeStock(db: DbOrTx, productId: string, qty: number): Promise<boolean> {
  const updated = await db
    .update(products)
    .set({ stock: sql`${products.stock} - ${qty}`, updatedAt: new Date() })
    .where(and(eq(products.id, productId), sql`${products.stock} >= ${qty}`))
    .returning({ id: products.id });
  return updated.length > 0;
}

export async function returnStock(db: DbOrTx, productId: string, qty: number): Promise<void> {
  await db
    .update(products)
    .set({ stock: sql`${products.stock} + ${qty}`, updatedAt: new Date() })
    .where(eq(products.id, productId));
}
