import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { listAllProducts } from "@/lib/db/queries/farms";
import { products, type Product } from "@/lib/db/schema";
import { getVariety, matchVariety } from "@/lib/domain/dates";
import { newId } from "@/lib/utils/ids";
import { aedToFils, filsToAed, formatAed } from "@/lib/utils/money";
import { guardPrice, guardPriceChange, guardPublish, guardStock } from "../guardrails";
import { defineTool, type AnyTool, type ToolContext, type ToolResult } from "../types";

/** What an agent is told about a listing. */
export function listingView(product: Product) {
  return {
    id: product.id,
    nameEn: product.nameEn,
    nameAr: product.nameAr,
    kind: product.kind,
    variety: product.variety,
    stage: product.stage,
    unit: product.unitEn,
    priceAed: filsToAed(product.priceFils),
    stock: product.stock,
    status: product.status,
  };
}

async function ownProduct(ctx: ToolContext, productId: string): Promise<Product | null> {
  const [product] = await ctx.db
    .select()
    .from(products)
    .where(and(eq(products.id, productId), eq(products.farmId, ctx.farm.id)))
    .limit(1);
  return product ?? null;
}

const missing = (productId: string): ToolResult => ({
  ok: false,
  data: { error: `This farm has no listing with id ${productId}. Call list_listings to see the ids.` },
});

const listListings = defineTool({
  name: "list_listings",
  description:
    "List everything this farm sells, including drafts and paused listings, with ids, prices in AED, stock and status. Call this before changing a listing so you have the right id.",
  input: z.object({}),
  effect: "read",
  async run(_input, ctx) {
    const all = await listAllProducts(ctx.db, ctx.farm.id);
    return { ok: true, data: { listings: all.map(listingView) } };
  },
});

const draftListing = defineTool({
  name: "draft_listing",
  description:
    "Create a new listing as a draft. Visitors cannot see a draft. Write the name and description in both English and Arabic, in the farmer's own modest words: no health claims and nothing he did not say. After drafting, call publish_listing, which asks the farmer before it goes on sale.",
  input: z.object({
    kind: z.enum(["dates", "syrup", "honey", "craft", "sweet", "other"]),
    variety: z
      .string()
      .max(40)
      .optional()
      .describe("For dates: the variety as the farmer said it, e.g. khalas, dabbas, lulu, خلاص. Leave out if not dates."),
    stage: z.enum(["khalal", "rutab", "tamr"]).optional().describe("Ripeness stage for dates, if the farmer said."),
    nameEn: z.string().min(2).max(60),
    nameAr: z.string().min(2).max(60),
    descriptionEn: z.string().max(240),
    descriptionAr: z.string().max(240),
    unitEn: z.string().min(1).max(30).describe('How one unit is sold, e.g. "1 kg box" or "500 ml bottle".'),
    unitAr: z.string().min(1).max(30),
    weightGrams: z.number().int().positive().max(50_000).optional(),
    priceAed: z.number().positive().describe("Price of one unit in dirhams, as the farmer said it."),
    stock: z.number().int().min(0).describe("How many units are packed and ready."),
  }),
  effect: "write",
  async run(input, ctx) {
    const priceFils = aedToFils(input.priceAed);
    for (const verdict of [guardPrice(priceFils), guardStock(input.stock)]) {
      if ((await ctx.guard(verdict)).outcome === "block") return { ok: false, data: { error: verdict.reason.en } };
    }
    const variety = input.variety ? (getVariety(input.variety) ?? matchVariety(input.variety)) : undefined;
    const [created] = await ctx.db
      .insert(products)
      .values({
        id: newId("prod"),
        farmId: ctx.farm.id,
        kind: input.kind,
        variety: variety?.key ?? null,
        stage: input.stage ?? null,
        nameEn: input.nameEn,
        nameAr: input.nameAr,
        descriptionEn: input.descriptionEn,
        descriptionAr: input.descriptionAr,
        unitEn: input.unitEn,
        unitAr: input.unitAr,
        weightGrams: input.weightGrams ?? null,
        priceFils,
        stock: input.stock,
        status: "draft",
        updatedBy: ctx.runId,
      })
      .returning();
    return {
      ok: true,
      data: { listing: listingView(created!), next: "Call publish_listing to ask the farmer to put it on sale." },
      note: { en: `Drafted a listing: ${created!.nameEn}.`, ar: `جُهّز منتج: ${created!.nameAr}.` },
    };
  },
});

const updateListing = defineTool({
  name: "update_listing",
  description:
    "Change a listing's price, stock count, name or description. Give only the fields that change. A live price that moves more than 25% is not applied: the farmer is asked first, and you should tell him so.",
  input: z.object({
    productId: z.string(),
    priceAed: z.number().positive().optional(),
    stock: z.number().int().min(0).optional().describe("The new total in stock. To add or remove a few, use adjust_stock."),
    nameEn: z.string().min(2).max(60).optional(),
    nameAr: z.string().min(2).max(60).optional(),
    descriptionEn: z.string().max(240).optional(),
    descriptionAr: z.string().max(240).optional(),
  }),
  effect: "write",
  async run(input, ctx) {
    const product = await ownProduct(ctx, input.productId);
    if (!product) return missing(input.productId);

    const change: Partial<Product> = {};
    let waiting: { approvalId: string; question: string } | null = null;

    if (input.stock !== undefined) {
      const verdict = await ctx.guard(guardStock(input.stock));
      if (verdict.outcome === "block") return { ok: false, data: { error: verdict.reason.en } };
      change.stock = input.stock;
    }
    if (input.priceAed !== undefined) {
      const priceFils = aedToFils(input.priceAed);
      const sane = await ctx.guard(guardPrice(priceFils));
      if (sane.outcome === "block") return { ok: false, data: { error: sane.reason.en } };
      const verdict = await ctx.guard(guardPriceChange(product, priceFils));
      if (verdict.outcome === "needs_approval") {
        const approval = await ctx.ask({
          kind: "price_change",
          question: {
            en: `Change ${product.nameEn} from ${formatAed(product.priceFils, "en")} to ${formatAed(priceFils, "en")}?`,
            ar: `أغيّر سعر ${product.nameAr} من ${formatAed(product.priceFils, "ar")} إلى ${formatAed(priceFils, "ar")}؟`,
          },
          action: { type: "price_change", productId: product.id, priceFils },
        });
        waiting = { approvalId: approval.id, question: approval.questionAr };
      } else {
        change.priceFils = priceFils;
      }
    }
    if (input.nameEn) change.nameEn = input.nameEn;
    if (input.nameAr) change.nameAr = input.nameAr;
    if (input.descriptionEn !== undefined) change.descriptionEn = input.descriptionEn;
    if (input.descriptionAr !== undefined) change.descriptionAr = input.descriptionAr;

    let current = product;
    if (Object.keys(change).length > 0) {
      const [updated] = await ctx.db
        .update(products)
        .set({ ...change, updatedBy: ctx.runId, updatedAt: new Date() })
        .where(eq(products.id, product.id))
        .returning();
      current = updated!;
    }
    return {
      ok: true,
      data: {
        listing: listingView(current),
        ...(waiting ? { priceChange: "waiting_for_farmer", ...waiting } : {}),
      },
      note: waiting
        ? { en: `Asked the farmer about a price change on ${product.nameEn}.`, ar: `سُئل المزارع عن تغيير سعر ${product.nameAr}.` }
        : { en: `Updated ${product.nameEn}.`, ar: `حُدّث ${product.nameAr}.` },
    };
  },
});

const adjustStock = defineTool({
  name: "adjust_stock",
  description:
    'Add to or take from a listing\'s stock, for when the farmer says "I packed 20 more" or "five boxes went to a neighbour". Use a negative number to remove.',
  input: z.object({ productId: z.string(), delta: z.number().int() }),
  effect: "write",
  async run(input, ctx) {
    const product = await ownProduct(ctx, input.productId);
    if (!product) return missing(input.productId);
    const next = product.stock + input.delta;
    const verdict = await ctx.guard(guardStock(next));
    if (verdict.outcome === "block") return { ok: false, data: { error: verdict.reason.en, stock: product.stock } };
    const [updated] = await ctx.db
      .update(products)
      .set({ stock: next, updatedBy: ctx.runId, updatedAt: new Date() })
      .where(eq(products.id, product.id))
      .returning();
    return {
      ok: true,
      data: { listing: listingView(updated!) },
      note: { en: `Stock of ${product.nameEn} is now ${next}.`, ar: `كمية ${product.nameAr} الآن ${next}.` },
    };
  },
});

const publishListing = defineTool({
  name: "publish_listing",
  description:
    "Put a listing on sale. A new draft is not published straight away: the farmer is asked, and it goes live when he says yes. A paused listing goes back on sale at once.",
  input: z.object({ productId: z.string() }),
  effect: "write",
  async run(input, ctx) {
    const product = await ownProduct(ctx, input.productId);
    if (!product) return missing(input.productId);
    const verdict = await ctx.guard(guardPublish(product));
    if (verdict.outcome === "block") return { ok: false, data: { error: verdict.reason.en } };
    if (verdict.outcome === "needs_approval") {
      const approval = await ctx.ask({
        kind: "publish_listing",
        question: {
          en: `Put ${product.nameEn} on sale: ${formatAed(product.priceFils, "en")} per ${product.unitEn}, ${product.stock} in stock?`,
          ar: `أعرض ${product.nameAr} للبيع: ${formatAed(product.priceFils, "ar")} لكل ${product.unitAr}، والكمية ${product.stock}؟`,
        },
        action: { type: "publish_listing", productId: product.id },
      });
      return {
        ok: true,
        data: { status: "waiting_for_farmer", approvalId: approval.id, question: approval.questionAr },
        note: { en: `Asked the farmer to publish ${product.nameEn}.`, ar: `طُلبت موافقة المزارع على عرض ${product.nameAr}.` },
      };
    }
    if (product.status !== "live") {
      await ctx.db
        .update(products)
        .set({ status: "live", updatedBy: ctx.runId, updatedAt: new Date() })
        .where(eq(products.id, product.id));
    }
    return {
      ok: true,
      data: { status: "live" },
      note: { en: `${product.nameEn} is back on sale.`, ar: `عاد ${product.nameAr} للبيع.` },
    };
  },
});

const pauseListing = defineTool({
  name: "pause_listing",
  description: "Take a listing off sale without deleting it, for when the farmer has run out or wants to stop selling it for now.",
  input: z.object({ productId: z.string() }),
  effect: "write",
  async run(input, ctx) {
    const product = await ownProduct(ctx, input.productId);
    if (!product) return missing(input.productId);
    await ctx.db
      .update(products)
      .set({ status: "paused", updatedBy: ctx.runId, updatedAt: new Date() })
      .where(eq(products.id, product.id));
    return {
      ok: true,
      data: { status: "paused" },
      note: { en: `${product.nameEn} is off sale.`, ar: `أُوقف عرض ${product.nameAr}.` },
    };
  },
});

export const shopTools: AnyTool[] = [listListings, draftListing, updateListing, adjustStock, publishListing, pauseListing];
