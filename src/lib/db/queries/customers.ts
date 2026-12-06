import { and, eq, isNull } from "drizzle-orm";
import type { Locale } from "@/lib/i18n/config";
import { newId, newToken } from "@/lib/utils/ids";
import type { DbOrTx } from "../client";
import { customers, follows, type Customer, type Follow } from "../schema";

export type CustomerInput = {
  name: string;
  phone?: string | null;
  email?: string | null;
  locale: Locale;
  emirate?: string | null;
};

/**
 * Find a visitor by phone (or email), or create them. Details given now
 * replace older ones, so a corrected name or address sticks.
 */
export async function upsertCustomer(db: DbOrTx, input: CustomerInput): Promise<Customer> {
  const phone = input.phone?.trim() || null;
  const email = input.email?.trim().toLowerCase() || null;

  let existing: Customer | undefined;
  if (phone) {
    [existing] = await db.select().from(customers).where(eq(customers.phone, phone)).limit(1);
  }
  if (!existing && email) {
    [existing] = await db.select().from(customers).where(eq(customers.email, email)).limit(1);
  }

  if (existing) {
    const [updated] = await db
      .update(customers)
      .set({
        name: input.name.trim() || existing.name,
        phone: phone ?? existing.phone,
        email: email ?? existing.email,
        locale: input.locale,
        emirate: input.emirate ?? existing.emirate,
      })
      .where(eq(customers.id, existing.id))
      .returning();
    return updated ?? existing;
  }

  const [created] = await db
    .insert(customers)
    .values({
      id: newId("cust"),
      name: input.name.trim(),
      phone,
      email,
      locale: input.locale,
      emirate: input.emirate ?? null,
    })
    .returning();
  return created!;
}

export type FollowInput = {
  customerId: string;
  farmId: string;
  channel: "email" | "whatsapp";
  /** The sentence shown next to the checkbox the visitor ticked. */
  consentText: string;
  source: string;
};

/** Record consent to hear about a farm's harvest. Following again re-activates an old follow. */
export async function followFarm(db: DbOrTx, input: FollowInput): Promise<Follow> {
  const [existing] = await db
    .select()
    .from(follows)
    .where(
      and(
        eq(follows.customerId, input.customerId),
        eq(follows.farmId, input.farmId),
        eq(follows.channel, input.channel),
      ),
    )
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(follows)
      .set({ unsubscribedAt: null, consentText: input.consentText, consentAt: new Date() })
      .where(eq(follows.id, existing.id))
      .returning();
    return updated ?? existing;
  }

  const [created] = await db
    .insert(follows)
    .values({
      id: newId("fol"),
      customerId: input.customerId,
      farmId: input.farmId,
      channel: input.channel,
      consentText: input.consentText,
      token: newToken(),
      source: input.source,
    })
    .returning();
  return created!;
}

/** One-tap unsubscribe. Returns the follow if the token was valid. */
export async function unsubscribeByToken(db: DbOrTx, token: string): Promise<Follow | null> {
  if (!token) return null;
  const [updated] = await db
    .update(follows)
    .set({ unsubscribedAt: new Date() })
    .where(eq(follows.token, token))
    .returning();
  return updated ?? null;
}

export type ActiveFollower = { follow: Follow; customer: Customer };

/** People who said yes and have not unsubscribed. The only audience an agent may write to. */
export async function listActiveFollowers(db: DbOrTx, farmId: string): Promise<ActiveFollower[]> {
  const rows = await db
    .select({ follow: follows, customer: customers })
    .from(follows)
    .innerJoin(customers, eq(follows.customerId, customers.id))
    .where(and(eq(follows.farmId, farmId), isNull(follows.unsubscribedAt)));
  return rows;
}

export async function countActiveFollowers(db: DbOrTx, farmId: string): Promise<number> {
  return (await listActiveFollowers(db, farmId)).length;
}
