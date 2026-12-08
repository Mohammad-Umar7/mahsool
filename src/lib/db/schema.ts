import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/* -------------------------------------------------------------------------- */
/* Farms and what they sell                                                    */
/* -------------------------------------------------------------------------- */

export const farms = pgTable(
  "farms",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    /** Village key from src/lib/domain/liwa.ts */
    village: text("village").notNull(),
    taglineEn: text("tagline_en").notNull().default(""),
    taglineAr: text("tagline_ar").notNull().default(""),
    storyEn: text("story_en").notNull().default(""),
    storyAr: text("story_ar").notNull().default(""),
    /** How the farmer wants to be addressed by the agent, e.g. "Abu Rashid". */
    farmerName: text("farmer_name").notNull().default(""),
    /** Private. Never sent to the browser or to the concierge. */
    farmerPhone: text("farmer_phone"),
    /** Secret in the farmer's voice link. Whoever holds the link speaks for the farm. */
    voiceToken: text("voice_token").notNull(),
    /** Short code printed as a QR on the stall. */
    stallCode: text("stall_code").notNull(),
    palmCount: integer("palm_count"),
    foundedYear: integer("founded_year"),
    /** Seed for the 3D grove so every farm looks different but stable. */
    sceneSeed: integer("scene_seed").notNull().default(1),
    deliveryFils: integer("delivery_fils").notNull().default(2500),
    offersVisits: boolean("offers_visits").notNull().default(true),
    isDemo: boolean("is_demo").notNull().default(false),
    status: text("status", { enum: ["draft", "live", "paused"] }).notNull().default("live"),
    /** The farmer's own photo of the farm, shown on its card. Null until he adds one. */
    coverPhotoId: text("cover_photo_id").references((): AnyPgColumn => photos.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("farms_slug_idx").on(table.slug),
    uniqueIndex("farms_voice_token_idx").on(table.voiceToken),
    uniqueIndex("farms_stall_code_idx").on(table.stallCode),
  ],
);

export const products = pgTable(
  "products",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["dates", "syrup", "honey", "craft", "sweet", "other"] })
      .notNull()
      .default("dates"),
    /** Variety key from src/lib/domain/dates.ts when kind is "dates". */
    variety: text("variety"),
    stage: text("stage", { enum: ["khalal", "rutab", "tamr"] }),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    descriptionEn: text("description_en").notNull().default(""),
    descriptionAr: text("description_ar").notNull().default(""),
    unitEn: text("unit_en").notNull().default("box"),
    unitAr: text("unit_ar").notNull().default("كرتون"),
    weightGrams: integer("weight_grams"),
    priceFils: integer("price_fils").notNull(),
    stock: integer("stock").notNull().default(0),
    status: text("status", { enum: ["draft", "live", "paused"] }).notNull().default("draft"),
    /** Who last changed the listing: an agent run, or a person. */
    updatedBy: text("updated_by").notNull().default("seed"),
    /** The farmer's own photo of this product. Null means the shop shows an illustration. */
    photoId: text("photo_id").references((): AnyPgColumn => photos.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("products_farm_idx").on(table.farmId)],
);

/**
 * A photo the farmer took himself: of one product, or of the farm.
 *
 * The picture is kept in the row as base64 text. A pilot's photos add up to a
 * few megabytes, and one database is one thing to back up and one thing to
 * deploy. When that stops being true they belong in object storage, and only
 * `src/lib/photos/store.ts` has to change.
 *
 * A row is never edited. A new photo is a new row with a new id, so the
 * address of a photo can be cached for good.
 */
export const photos = pgTable(
  "photos",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    mime: text("mime", { enum: ["image/jpeg"] }).notNull().default("image/jpeg"),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    /** Size of the picture itself, before base64. */
    bytes: integer("bytes").notNull(),
    data: text("data").notNull(),
    createdAt: createdAt(),
  },
  (table) => [index("photos_farm_idx").on(table.farmId)],
);

export const harvestUpdates = pgTable(
  "harvest_updates",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    variety: text("variety"),
    stage: text("stage", { enum: ["khalal", "rutab", "tamr"] }),
    noteEn: text("note_en").notNull().default(""),
    noteAr: text("note_ar").notNull().default(""),
    readyFrom: timestamp("ready_from", { withTimezone: true }),
    runId: text("run_id"),
    createdAt: createdAt(),
  },
  (table) => [index("harvest_farm_idx").on(table.farmId)],
);

export const guides = pgTable("guides", {
  id: text("id").primaryKey(),
  nameEn: text("name_en").notNull(),
  nameAr: text("name_ar").notNull(),
  village: text("village").notNull(),
  languages: jsonb("languages").$type<string[]>().notNull().default([]),
  bioEn: text("bio_en").notNull().default(""),
  bioAr: text("bio_ar").notNull().default(""),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: createdAt(),
});

/* -------------------------------------------------------------------------- */
/* Visitors, with consent recorded next to every contact detail                */
/* -------------------------------------------------------------------------- */

export const customers = pgTable(
  "customers",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    phone: text("phone"),
    email: text("email"),
    locale: text("locale", { enum: ["en", "ar"] }).notNull().default("en"),
    emirate: text("emirate"),
    /** Demo customers can never be messaged, whatever else is set. */
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: createdAt(),
  },
  (table) => [index("customers_phone_idx").on(table.phone), index("customers_email_idx").on(table.email)],
);

export const follows = pgTable(
  "follows",
  {
    id: text("id").primaryKey(),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    channel: text("channel", { enum: ["email", "whatsapp"] }).notNull(),
    /** The exact sentence the visitor agreed to, kept as proof of consent. */
    consentText: text("consent_text").notNull(),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull().defaultNow(),
    unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
    /** Secret in the one-tap unsubscribe link. */
    token: text("token").notNull(),
    lastMessagedAt: timestamp("last_messaged_at", { withTimezone: true }),
    source: text("source").notNull().default("web"),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("follows_token_idx").on(table.token),
    index("follows_farm_idx").on(table.farmId),
    uniqueIndex("follows_unique_idx").on(table.customerId, table.farmId, table.channel),
  ],
);

/* -------------------------------------------------------------------------- */
/* Orders and farm visits                                                      */
/* -------------------------------------------------------------------------- */

export const ORDER_STATUSES = [
  "requested",
  "confirmed",
  "packed",
  "on_the_way",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    /** Short human code like MH-7K2Q, shown to the visitor and the farmer. */
    code: text("code").notNull(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id),
    status: text("status", { enum: ORDER_STATUSES }).notNull().default("requested"),
    fulfilment: text("fulfilment", { enum: ["delivery", "pickup"] }).notNull().default("delivery"),
    emirate: text("emirate"),
    address: text("address"),
    notes: text("notes"),
    subtotalFils: integer("subtotal_fils").notNull(),
    deliveryFils: integer("delivery_fils").notNull().default(0),
    totalFils: integer("total_fils").notNull(),
    /** Money changes hands on delivery or by transfer. Nothing is charged here. */
    payment: text("payment", { enum: ["cash_on_delivery", "bank_transfer"] })
      .notNull()
      .default("cash_on_delivery"),
    /** "stall-qr", "reorder-link", "web", "concierge" */
    source: text("source").notNull().default("web"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("orders_code_idx").on(table.code),
    index("orders_farm_idx").on(table.farmId),
    index("orders_customer_idx").on(table.customerId),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    qty: integer("qty").notNull(),
    unitPriceFils: integer("unit_price_fils").notNull(),
  },
  (table) => [index("order_items_order_idx").on(table.orderId)],
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: text("status", { enum: ORDER_STATUSES }).notNull(),
    noteEn: text("note_en").notNull().default(""),
    noteAr: text("note_ar").notNull().default(""),
    /** "customer", "farmer", "host", or an agent key. */
    actor: text("actor").notNull().default("system"),
    createdAt: createdAt(),
  },
  (table) => [index("order_events_order_idx").on(table.orderId)],
);

export const visits = pgTable(
  "visits",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id),
    guideId: text("guide_id").references(() => guides.id),
    /** ISO date, YYYY-MM-DD, in UAE time. */
    day: text("day").notNull(),
    slot: text("slot", { enum: ["morning", "afternoon", "sunset"] }).notNull(),
    partySize: integer("party_size").notNull().default(2),
    notes: text("notes"),
    status: text("status", { enum: ["requested", "confirmed", "done", "cancelled"] })
      .notNull()
      .default("requested"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex("visits_code_idx").on(table.code), index("visits_farm_idx").on(table.farmId)],
);

/* -------------------------------------------------------------------------- */
/* The agent system: events in, runs and steps logged, approvals and outbox    */
/* -------------------------------------------------------------------------- */

export const AGENT_KEYS = ["majlis", "tajir", "mudheef", "mawsim", "mandoob"] as const;
export type AgentKey = (typeof AGENT_KEYS)[number];

export const EVENT_TYPES = [
  "farmer.message",
  "order.created",
  "harvest.announced",
  "stock.low",
  "visit.requested",
  "approval.decided",
  "daily.brief",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const farmerMessages = pgTable(
  "farmer_messages",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    /** "farmer" speaks, "agent" answers. */
    role: text("role", { enum: ["farmer", "agent"] }).notNull(),
    /** How the farmer's words reached us. */
    via: text("via", { enum: ["voice", "text", "system"] }).notNull().default("text"),
    text: text("text").notNull(),
    agent: text("agent", { enum: AGENT_KEYS }),
    runId: text("run_id"),
    createdAt: createdAt(),
  },
  (table) => [index("farmer_messages_farm_idx").on(table.farmId)],
);

export const events = pgTable(
  "events",
  {
    id: text("id").primaryKey(),
    type: text("type", { enum: EVENT_TYPES }).notNull(),
    farmId: text("farm_id").references(() => farms.id, { onDelete: "cascade" }),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status", { enum: ["pending", "running", "done", "failed", "skipped"] })
      .notNull()
      .default("pending"),
    error: text("error"),
    createdAt: createdAt(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
  },
  (table) => [index("events_status_idx").on(table.status), index("events_farm_idx").on(table.farmId)],
);

export const agentRuns = pgTable(
  "agent_runs",
  {
    id: text("id").primaryKey(),
    agent: text("agent", { enum: AGENT_KEYS }).notNull(),
    farmId: text("farm_id").references(() => farms.id, { onDelete: "cascade" }),
    eventId: text("event_id"),
    /** A run started by another agent's hand-off points back to it. */
    parentRunId: text("parent_run_id"),
    status: text("status", {
      enum: ["running", "completed", "waiting_approval", "failed", "stopped"],
    })
      .notNull()
      .default("running"),
    model: text("model").notNull().default(""),
    /** One line, safe to show in public: no names, phones or addresses. */
    summaryEn: text("summary_en").notNull().default(""),
    summaryAr: text("summary_ar").notNull().default(""),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    stepCount: integer("step_count").notNull().default(0),
    error: text("error"),
    isEval: boolean("is_eval").notNull().default(false),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [index("agent_runs_farm_idx").on(table.farmId), index("agent_runs_started_idx").on(table.startedAt)],
);

export const STEP_KINDS = [
  "input",
  "thinking",
  "say",
  "tool_call",
  "tool_result",
  "guardrail",
  "approval",
  "handoff",
  "error",
] as const;
export type StepKind = (typeof STEP_KINDS)[number];

export const agentSteps = pgTable(
  "agent_steps",
  {
    id: text("id").primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => agentRuns.id, { onDelete: "cascade" }),
    idx: integer("idx").notNull(),
    kind: text("kind", { enum: STEP_KINDS }).notNull(),
    /** Tool name, guardrail name, or the agent handed off to. */
    name: text("name"),
    text: text("text"),
    data: jsonb("data").$type<Record<string, unknown>>(),
    ok: boolean("ok").notNull().default(true),
    ms: integer("ms"),
    createdAt: createdAt(),
  },
  (table) => [index("agent_steps_run_idx").on(table.runId, table.idx)],
);

export const APPROVAL_KINDS = [
  "publish_listing",
  "price_change",
  "broadcast",
  "confirm_order",
  "cancel_order",
  "confirm_visit",
] as const;
export type ApprovalKind = (typeof APPROVAL_KINDS)[number];

export const approvals = pgTable(
  "approvals",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    runId: text("run_id"),
    agent: text("agent", { enum: AGENT_KEYS }).notNull(),
    kind: text("kind", { enum: APPROVAL_KINDS }).notNull(),
    /** What the farmer is asked, in plain words. Arabic is what he hears. */
    questionAr: text("question_ar").notNull(),
    questionEn: text("question_en").notNull(),
    /** The exact change that will be applied on "yes". */
    action: jsonb("action").$type<Record<string, unknown>>().notNull(),
    status: text("status", { enum: ["pending", "approved", "rejected", "expired"] })
      .notNull()
      .default("pending"),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [index("approvals_farm_idx").on(table.farmId, table.status)],
);

export const outbox = pgTable(
  "outbox",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id").references(() => farms.id, { onDelete: "cascade" }),
    customerId: text("customer_id").references(() => customers.id, { onDelete: "cascade" }),
    followId: text("follow_id"),
    orderId: text("order_id"),
    runId: text("run_id"),
    agent: text("agent", { enum: AGENT_KEYS }),
    channel: text("channel", { enum: ["email", "whatsapp"] }).notNull(),
    purpose: text("purpose", { enum: ["harvest_alert", "order_update", "visit_update"] }).notNull(),
    locale: text("locale", { enum: ["en", "ar"] }).notNull().default("en"),
    subject: text("subject").notNull().default(""),
    body: text("body").notNull(),
    /** Link the message carries, e.g. a one-tap reorder. */
    actionUrl: text("action_url"),
    /**
     * draft: written, waiting for the farmer's yes.
     * ready: approved, but no delivery provider is connected.
     * sent: handed to a provider that accepted it.
     * blocked: a guardrail refused it; see reason.
     */
    status: text("status", { enum: ["draft", "ready", "sent", "failed", "blocked"] })
      .notNull()
      .default("draft"),
    reason: text("reason"),
    approvalId: text("approval_id"),
    createdAt: createdAt(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (table) => [index("outbox_farm_idx").on(table.farmId), index("outbox_status_idx").on(table.status)],
);

/** Small facts an agent learned about a farm and may use again. */
export const farmMemory = pgTable(
  "farm_memory",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    topic: text("topic").notNull(),
    fact: text("fact").notNull(),
    runId: text("run_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [uniqueIndex("farm_memory_topic_idx").on(table.farmId, table.topic)],
);

/** Visitor conversations with the concierge. No contact details are stored here. */
export const conciergeThreads = pgTable(
  "concierge_threads",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    locale: text("locale", { enum: ["en", "ar"] }).notNull().default("en"),
    messages: jsonb("messages")
      .$type<Array<{ role: "user" | "assistant"; text: string; at: string }>>()
      .notNull()
      .default([]),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("concierge_threads_farm_idx").on(table.farmId)],
);

/* -------------------------------------------------------------------------- */
/* Relations                                                                   */
/* -------------------------------------------------------------------------- */

export const farmsRelations = relations(farms, ({ many }) => ({
  products: many(products),
  orders: many(orders),
  follows: many(follows),
  harvestUpdates: many(harvestUpdates),
}));

export const productsRelations = relations(products, ({ one }) => ({
  farm: one(farms, { fields: [products.farmId], references: [farms.id] }),
}));

export const harvestUpdatesRelations = relations(harvestUpdates, ({ one }) => ({
  farm: one(farms, { fields: [harvestUpdates.farmId], references: [farms.id] }),
}));

export const customersRelations = relations(customers, ({ many }) => ({
  orders: many(orders),
  follows: many(follows),
}));

export const followsRelations = relations(follows, ({ one }) => ({
  customer: one(customers, { fields: [follows.customerId], references: [customers.id] }),
  farm: one(farms, { fields: [follows.farmId], references: [farms.id] }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  farm: one(farms, { fields: [orders.farmId], references: [farms.id] }),
  customer: one(customers, { fields: [orders.customerId], references: [customers.id] }),
  items: many(orderItems),
  events: many(orderEvents),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
}));

export const orderEventsRelations = relations(orderEvents, ({ one }) => ({
  order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
}));

export const visitsRelations = relations(visits, ({ one }) => ({
  farm: one(farms, { fields: [visits.farmId], references: [farms.id] }),
  customer: one(customers, { fields: [visits.customerId], references: [customers.id] }),
  guide: one(guides, { fields: [visits.guideId], references: [guides.id] }),
}));

export const agentRunsRelations = relations(agentRuns, ({ many, one }) => ({
  steps: many(agentSteps),
  farm: one(farms, { fields: [agentRuns.farmId], references: [farms.id] }),
}));

export const agentStepsRelations = relations(agentSteps, ({ one }) => ({
  run: one(agentRuns, { fields: [agentSteps.runId], references: [agentRuns.id] }),
}));

export const approvalsRelations = relations(approvals, ({ one }) => ({
  farm: one(farms, { fields: [approvals.farmId], references: [farms.id] }),
}));

export const outboxRelations = relations(outbox, ({ one }) => ({
  farm: one(farms, { fields: [outbox.farmId], references: [farms.id] }),
  customer: one(customers, { fields: [outbox.customerId], references: [customers.id] }),
}));

/* -------------------------------------------------------------------------- */
/* Row types                                                                   */
/* -------------------------------------------------------------------------- */

export type Farm = typeof farms.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Photo = typeof photos.$inferSelect;
export type HarvestUpdate = typeof harvestUpdates.$inferSelect;
export type Guide = typeof guides.$inferSelect;
export type Customer = typeof customers.$inferSelect;
export type Follow = typeof follows.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type OrderEvent = typeof orderEvents.$inferSelect;
export type Visit = typeof visits.$inferSelect;
export type FarmerMessage = typeof farmerMessages.$inferSelect;
export type AgentEvent = typeof events.$inferSelect;
export type AgentRun = typeof agentRuns.$inferSelect;
export type AgentStep = typeof agentSteps.$inferSelect;
export type Approval = typeof approvals.$inferSelect;
export type OutboxMessage = typeof outbox.$inferSelect;
export type FarmMemory = typeof farmMemory.$inferSelect;
export type ConciergeThread = typeof conciergeThreads.$inferSelect;
