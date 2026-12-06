import { z } from "zod";
import { locales } from "@/lib/i18n/config";

const text = (max: number) => z.string().trim().max(max);

export const localeSchema = z.enum(locales);

export const orderRequestSchema = z.object({
  farmId: text(64).min(1),
  lines: z
    .array(z.object({ productId: text(64).min(1), qty: z.number().int().min(1).max(99) }))
    .min(1)
    .max(30),
  customer: z.object({
    name: text(80).min(2),
    phone: text(24).min(7),
    email: text(120).optional().nullable(),
    emirate: text(32),
  }),
  fulfilment: z.enum(["delivery", "pickup"]),
  address: text(300).optional().nullable(),
  notes: text(400).optional().nullable(),
  payment: z.enum(["cash_on_delivery", "bank_transfer"]),
  source: text(40).optional().nullable(),
  follow: z.object({ channel: z.enum(["email", "whatsapp"]) }).optional().nullable(),
  locale: localeSchema,
});

export const visitRequestSchema = z.object({
  farmId: text(64).min(1),
  day: text(10),
  slot: z.enum(["morning", "afternoon", "sunset"]),
  partySize: z.number().int().min(1).max(20),
  notes: text(300).optional().nullable(),
  customer: z.object({ name: text(80).min(2), phone: text(24).min(7) }),
  locale: localeSchema,
});

export const followRequestSchema = z.object({
  farmId: text(64).min(1),
  name: text(80).min(2),
  channel: z.enum(["email", "whatsapp"]),
  contact: text(120).min(5),
  consent: z.literal(true),
  source: text(40).optional().nullable(),
  locale: localeSchema,
});

export type OrderRequest = z.infer<typeof orderRequestSchema>;
export type VisitRequest = z.infer<typeof visitRequestSchema>;
export type FollowRequest = z.infer<typeof followRequestSchema>;
