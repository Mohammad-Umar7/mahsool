import { z } from "zod";
import { listAllProducts } from "@/lib/db/queries/farms";
import { bookableDays, MAX_PARTY, takenSlots, VISIT_SLOTS } from "@/lib/db/queries/visits";
import { DATE_VARIETIES, getVariety, matchVariety, STAGE_LABELS } from "@/lib/domain/dates";
import { getVillage } from "@/lib/domain/liwa";
import { filsToAed } from "@/lib/utils/money";
import { defineTool, type AnyTool } from "../types";

/**
 * The concierge's tools. Every one of them only reads. The two "suggest"
 * tools put a card on the visitor's screen; the visitor decides whether to tap it.
 */

const shopWindow = defineTool({
  name: "shop_window",
  description:
    "See what this farm has on sale right now: names, prices in AED, units, how many are left, and the farmer's own description. Also the delivery fee and whether the farm hosts visits. This is the only source of truth for prices and stock.",
  input: z.object({}),
  effect: "read",
  async run(_input, ctx) {
    const live = (await listAllProducts(ctx.db, ctx.farm.id)).filter((product) => product.status === "live");
    const village = getVillage(ctx.farm.village);
    return {
      ok: true,
      data: {
        farm: {
          name: ctx.farm.nameEn,
          nameAr: ctx.farm.nameAr,
          village: village?.nameEn ?? ctx.farm.village,
          story: ctx.farm.storyEn,
          palms: ctx.farm.palmCount,
          since: ctx.farm.foundedYear,
          deliveryAed: filsToAed(ctx.farm.deliveryFils),
          hostsVisits: ctx.farm.offersVisits,
          isDemo: ctx.farm.isDemo,
        },
        payment: "Cash on delivery or bank transfer, paid to the farm directly. No card is taken online.",
        listings: live.map((product) => ({
          id: product.id,
          name: product.nameEn,
          nameAr: product.nameAr,
          kind: product.kind,
          variety: product.variety,
          stage: product.stage,
          unit: product.unitEn,
          priceAed: filsToAed(product.priceFils),
          left: product.stock,
          description: product.descriptionEn,
          descriptionAr: product.descriptionAr,
        })),
      },
    };
  },
});

const varietyNotes = defineTool({
  name: "variety_notes",
  description:
    "Short, modest notes on a date variety (taste, texture) and on the three ripeness stages khalal, rutab and tamr. Use it when a visitor asks what a variety is like or which to choose.",
  input: z.object({ variety: z.string().max(40).optional().describe("Leave out to list every variety we have notes on.") }),
  effect: "read",
  async run(input) {
    const one = input.variety ? (getVariety(input.variety) ?? matchVariety(input.variety)) : undefined;
    const list = one ? [one] : DATE_VARIETIES;
    return {
      ok: true,
      data: {
        varieties: list.map((item) => ({ key: item.key, name: item.nameEn, nameAr: item.nameAr, note: item.noteEn, noteAr: item.noteAr })),
        stages: Object.entries(STAGE_LABELS).map(([key, label]) => ({ key, name: label.en, nameAr: label.ar, note: label.noteEn })),
        ...(input.variety && !one ? { unknown: `No notes on "${input.variety}". Say so rather than guess.` } : {}),
      },
    };
  },
});

const visitSlots = defineTool({
  name: "visit_slots",
  description:
    "Which days and time slots are still free for a visit to this farm in the next two weeks. One group per slot. A visit is a request: the farm calls to confirm.",
  input: z.object({}),
  effect: "read",
  async run(_input, ctx) {
    if (!ctx.farm.offersVisits) return { ok: true, data: { hostsVisits: false } };
    const taken = await takenSlots(ctx.db, ctx.farm.id);
    const days = bookableDays(14, ctx.now).map((day) => ({
      day,
      free: VISIT_SLOTS.filter((slot) => !taken.some((item) => item.day === day && item.slot === slot)),
    }));
    return {
      ok: true,
      data: {
        hostsVisits: true,
        maxPeople: MAX_PARTY,
        slots: { morning: "8 to 10 am", afternoon: "4 to 6 pm", sunset: "6 to 8 pm" },
        days: days.filter((day) => day.free.length > 0),
      },
    };
  },
});

const suggestBasket = defineTool({
  name: "suggest_basket",
  description:
    "Put a ready-made basket on the visitor's screen with an Add button. Use it once you know what they want, instead of listing instructions. It does not order anything: the visitor taps to add, then checks out themselves. Use listing ids from shop_window.",
  input: z.object({
    items: z.array(z.object({ productId: z.string(), qty: z.number().int().min(1).max(20) })).min(1).max(6),
    reason: z.string().max(140).describe("One short line shown above the basket, in the visitor's language."),
  }),
  effect: "read",
  async run(input, ctx) {
    const live = (await listAllProducts(ctx.db, ctx.farm.id)).filter((product) => product.status === "live");
    const items = [];
    for (const wanted of input.items) {
      const product = live.find((candidate) => candidate.id === wanted.productId);
      if (!product) return { ok: false, data: { error: `No listing on sale has the id ${wanted.productId}.` } };
      if (product.stock < wanted.qty) {
        return { ok: false, data: { error: `Only ${product.stock} left of ${product.nameEn}.`, left: product.stock } };
      }
      items.push({ productId: product.id, nameEn: product.nameEn, nameAr: product.nameAr, qty: wanted.qty, priceFils: product.priceFils });
    }
    ctx.cards.push({ type: "basket", reason: input.reason, items });
    const total = items.reduce((sum, item) => sum + item.priceFils * item.qty, 0);
    return {
      ok: true,
      data: { shown: true, subtotalAed: filsToAed(total), deliveryAed: filsToAed(ctx.farm.deliveryFils) },
      note: { en: "Suggested a basket to a visitor.", ar: "اقتُرحت سلة على زائر." },
    };
  },
});

const suggestVisit = defineTool({
  name: "suggest_visit",
  description:
    "Put a visit suggestion on the visitor's screen with a button that fills in the visit form for that day and slot. It does not book anything. Check visit_slots first.",
  input: z.object({
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    slot: z.enum(VISIT_SLOTS),
    partySize: z.number().int().min(1).max(MAX_PARTY),
  }),
  effect: "read",
  async run(input, ctx) {
    if (!ctx.farm.offersVisits) return { ok: false, data: { error: "This farm is not hosting visits right now." } };
    if (!bookableDays(14, ctx.now).includes(input.day)) {
      return { ok: false, data: { error: "That day is not in the next two weeks." } };
    }
    const taken = await takenSlots(ctx.db, ctx.farm.id);
    if (taken.some((item) => item.day === input.day && item.slot === input.slot)) {
      return { ok: false, data: { error: "That slot is already taken. Call visit_slots for the free ones." } };
    }
    ctx.cards.push({ type: "visit", day: input.day, slot: input.slot, partySize: input.partySize });
    return {
      ok: true,
      data: { shown: true },
      note: { en: "Suggested a visit slot to a visitor.", ar: "اقتُرح موعد زيارة على زائر." },
    };
  },
});

export const conciergeTools: AnyTool[] = [shopWindow, varietyNotes, visitSlots, suggestBasket, suggestVisit];
