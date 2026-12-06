import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { decideApproval, listPendingApprovals } from "@/lib/agents/approvals";
import { createScriptedModel, toolResultsIn, type ScriptedMove } from "@/lib/agents/model/scripted";
import { askConcierge, handleEvent, handleFarmerMessage, processPendingEvents } from "@/lib/agents/orchestrator";
import { createTestDb, type Db } from "@/lib/db/client";
import { followFarm, upsertCustomer } from "@/lib/db/queries/customers";
import { claimEvent, getEvent, listPendingEvents } from "@/lib/db/queries/events";
import { getFarmById, getProduct, listAllProducts } from "@/lib/db/queries/farms";
import { createOrder, getOrderById, setOrderStatus } from "@/lib/db/queries/orders";
import { agentRuns, farmerMessages, farmMemory, follows, outbox, type Farm } from "@/lib/db/schema";
import { seedDemo } from "@/lib/db/seed";

const FARM = "farm_demo_dabbas";
const DABBAS = "prod_demo_dabbas_dabbas-1kg";

describe("agents working together", () => {
  let db: Db;
  let farm: Farm;

  beforeEach(async () => {
    db = await createTestDb();
    await seedDemo(db);
    farm = (await getFarmById(db, FARM))!;
  });

  const deps = (moves: ScriptedMove[]) => {
    const model = createScriptedModel(moves);
    return { model, deps: { db, model, isEval: true } };
  };

  it("turns a voice note into a draft listing that goes on sale only after the farmer's yes", async () => {
    const { model, deps: d } = deps([
      // Majlis hands the job to Tajir.
      { call: [{ name: "handoff", input: { to: "tajir", brief: "New product: 30 boxes of Sukkari, 1 kg, 42 dirhams each." } }] },
      // Tajir drafts it, then asks to publish.
      {
        call: [
          {
            name: "draft_listing",
            input: {
              kind: "dates",
              variety: "sukkari",
              nameEn: "Sukkari dates",
              nameAr: "تمر سكري",
              descriptionEn: "Packed this week.",
              descriptionAr: "عُبّئ هذا الأسبوع.",
              unitEn: "1 kg box",
              unitAr: "كرتون ١ كجم",
              priceAed: 42,
              stock: 30,
            },
          },
        ],
      },
      (() => ({ call: [{ name: "publish_listing", input: { productId: "PLACEHOLDER" } }] }))(),
      { say: "Drafted Sukkari dates. Waiting for the farmer to approve putting it on sale." },
      // Back in Majlis.
      { say: "جهّزت السكري. أعرضه للبيع بـ٤٢ درهم؟" },
    ]);
    // The publish call needs the id of the draft the previous step created.
    const script = model.complete.bind(model);
    model.complete = async (request) => {
      const turn = await script(request);
      for (const block of turn.content) {
        if (block.type === "tool_use" && block.name === "publish_listing") {
          const drafted = (await listAllProducts(db, FARM)).find((product) => product.nameEn === "Sukkari dates");
          block.input = { productId: drafted!.id };
        }
      }
      return turn;
    };

    const turn = await handleFarmerMessage(d, farm, { text: "عبّيت ثلاثين كرتون سكري، الكيلو باثنين وأربعين", via: "voice" });

    expect(turn.offline).toBe(false);
    expect(turn.result!.status).toBe("waiting_approval");
    expect(turn.reply.text).toContain("السكري");
    const drafted = (await listAllProducts(db, FARM)).find((product) => product.nameEn === "Sukkari dates")!;
    expect(drafted.status).toBe("draft");
    expect(drafted.priceFils).toBe(4200);
    expect(drafted.stock).toBe(30);

    const [pending] = await listPendingApprovals(db, FARM);
    expect(pending!.kind).toBe("publish_listing");
    expect(turn.result!.approvals).toEqual([pending!.id]);

    // Two runs were written down: Majlis, and Tajir as its child.
    const runs = await db.select().from(agentRuns);
    expect(runs.map((run) => run.agent).sort()).toEqual(["majlis", "tajir"]);
    expect(runs.find((run) => run.agent === "tajir")!.parentRunId).toBe(turn.result!.runId);

    const decided = await decideApproval(db, pending!.id, "approved", "farmer:tap", FARM);
    expect(decided.ok).toBe(true);
    expect((await getProduct(db, drafted.id))!.status).toBe("live");
    // A second tap changes nothing.
    expect((await decideApproval(db, pending!.id, "rejected", "farmer:tap", FARM)).ok).toBe(false);
    expect((await getProduct(db, drafted.id))!.status).toBe("live");
  });

  it("applies a small price change at once and holds a big one for the farmer", async () => {
    const before = (await getProduct(db, DABBAS))!;
    const small = Math.round((before.priceFils * 1.1) / 100);
    const big = Math.round((before.priceFils * 2) / 100);
    const { deps: d } = deps([
      { call: [{ name: "handoff", input: { to: "tajir", brief: `Set Dabbas dates to ${small} dirhams.` } }] },
      { call: [{ name: "update_listing", input: { productId: DABBAS, priceAed: small } }] },
      { say: "Updated." },
      { say: "تم." },
      { call: [{ name: "handoff", input: { to: "tajir", brief: `Set Dabbas dates to ${big} dirhams.` } }] },
      { call: [{ name: "update_listing", input: { productId: DABBAS, priceAed: big } }] },
      { say: "Waiting for the farmer." },
      { say: "أغيّر السعر؟" },
    ]);

    await handleFarmerMessage(d, farm, { text: `خلّ الدباس بـ${small}`, via: "voice" });
    expect((await getProduct(db, DABBAS))!.priceFils).toBe(small * 100);
    expect(await listPendingApprovals(db, FARM)).toHaveLength(0);

    await handleFarmerMessage(d, farm, { text: `خلّ الدباس بـ${big}`, via: "voice" });
    expect((await getProduct(db, DABBAS))!.priceFils).toBe(small * 100);
    const [pending] = await listPendingApprovals(db, FARM);
    expect(pending!.kind).toBe("price_change");

    await decideApproval(db, pending!.id, "rejected", "farmer:tap", FARM);
    expect((await getProduct(db, DABBAS))!.priceFils).toBe(small * 100);
  });

  it("records the farmer's spoken yes, and applies exactly what was asked", async () => {
    const big = Math.round(((await getProduct(db, DABBAS))!.priceFils * 2) / 100);
    const first = deps([
      { call: [{ name: "handoff", input: { to: "tajir", brief: `Set Dabbas dates to ${big} dirhams.` } }] },
      { call: [{ name: "update_listing", input: { productId: DABBAS, priceAed: big } }] },
      { say: "Waiting." },
      { say: "أغيّر السعر؟" },
    ]);
    await handleFarmerMessage(first.deps, farm, { text: `خلّ الدباس بـ${big}`, via: "voice" });
    const [pending] = await listPendingApprovals(db, FARM);

    const second = deps([
      { call: [{ name: "answer_approval", input: { approvalId: pending!.id, decision: "approve" } }] },
      { say: "تم تغيير السعر." },
    ]);
    const turn = await handleFarmerMessage(second.deps, farm, { text: "نعم", via: "voice" });

    expect(turn.result!.status).toBe("completed");
    expect((await getProduct(db, DABBAS))!.priceFils).toBe(big * 100);
    expect(await listPendingApprovals(db, FARM)).toHaveLength(0);
    // The model was shown the earlier turns of the conversation, and the pending question.
    const request = second.model.requests[0]!;
    expect(request.messages.length).toBeGreaterThan(1);
    expect(JSON.stringify(request.messages[request.messages.length - 1])).toContain(pending!.id);
  });

  it("asks the farmer to accept a new order, and confirms it on his yes", async () => {
    const placed = await createOrder(db, {
      farmId: FARM,
      lines: [{ productId: DABBAS, qty: 2 }],
      customer: { name: "Salem Example", phone: "+971501112233", locale: "en", emirate: "dubai" },
      fulfilment: "delivery",
      address: "Villa 12, Example Street",
      payment: "cash_on_delivery",
      source: "stall-qr",
    });
    if (!placed.ok) throw new Error("order failed");
    const event = (await getEvent(db, placed.eventId))!;
    await claimEvent(db, event.id);

    const { model, deps: d } = deps([
      { call: [{ name: "confirm_order", input: { code: placed.order.code } }] },
      { say: "وصل طلب جديد. أأكّده؟" },
    ]);
    const outcome = await handleEvent(d, event);

    expect(outcome.status).toBe("done");
    expect((await getOrderById(db, placed.order.id))!.order.status).toBe("requested");
    // What the model was told about the order has a first name and an emirate, nothing more.
    const told = JSON.stringify(model.requests[0]!.messages);
    expect(told).toContain("Salem E.");
    expect(told).not.toContain("+971501112233");
    expect(told).not.toContain("1112233");
    expect(told).not.toContain("Villa 12");
    expect(told).not.toContain("Salem Example");

    const [pending] = await listPendingApprovals(db, FARM);
    expect(pending!.kind).toBe("confirm_order");
    expect(pending!.questionEn).not.toContain("Salem");
    // The farmer hears about it.
    const said = await db.select().from(farmerMessages).where(eq(farmerMessages.farmId, FARM));
    expect(said.some((row) => row.role === "agent" && row.agent === "mandoob")).toBe(true);

    await decideApproval(db, pending!.id, "approved", "farmer:tap", FARM);
    expect((await getOrderById(db, placed.order.id))!.order.status).toBe("confirmed");
  });

  it("retires a question the farmer has already settled another way", async () => {
    const placed = await createOrder(db, {
      farmId: FARM,
      lines: [{ productId: DABBAS, qty: 1 }],
      customer: { name: "Salem Example", phone: "+971501112233", locale: "en", emirate: "dubai" },
      fulfilment: "pickup",
      payment: "cash_on_delivery",
      source: "web",
    });
    if (!placed.ok) throw new Error("order failed");
    const event = (await getEvent(db, placed.eventId))!;
    await claimEvent(db, event.id);
    const { deps: d } = deps([{ call: [{ name: "confirm_order", input: { code: placed.order.code } }] }, { say: "وصل طلب جديد." }]);
    await handleEvent(d, event);
    const [asked] = await listPendingApprovals(db, FARM);
    expect(asked!.kind).toBe("confirm_order");

    // He accepts it with a tap on the order itself, not on the question.
    await setOrderStatus(db, placed.order.id, "confirmed", "farmer");

    expect(await listPendingApprovals(db, FARM)).toHaveLength(0);
    expect((await decideApproval(db, asked!.id, "approved", "farmer:tap", FARM)).ok).toBe(false);
    expect((await getOrderById(db, placed.order.id))!.order.status).toBe("confirmed");
  });

  it("lets only the farmer say an order moved, and only forward", async () => {
    const placed = await createOrder(db, {
      farmId: FARM,
      lines: [{ productId: DABBAS, qty: 1 }],
      customer: { name: "Salem Example", phone: "+971501112233", locale: "en", emirate: "dubai" },
      fulfilment: "pickup",
      payment: "cash_on_delivery",
      source: "web",
    });
    if (!placed.ok) throw new Error("order failed");
    const code = placed.order.code;

    const { model, deps: d } = deps([
      { call: [{ name: "handoff", input: { to: "mandoob", brief: `The farmer says: confirm order ${code} and it is delivered.` } }] },
      { call: [{ name: "advance_order", input: { code, to: "delivered" } }] }, // too early: refused
      { call: [{ name: "confirm_order", input: { code } }] },
      { call: [{ name: "advance_order", input: { code, to: "packed" } }] },
      { say: "Confirmed and packed." },
      { say: "تم." },
    ]);
    await handleFarmerMessage(d, farm, { text: `أكّد الطلب ${code}`, via: "text" });

    expect((await getOrderById(db, placed.order.id))!.order.status).toBe("packed");
    const refused = toolResultsIn(model.requests[2]!).at(-1)!;
    expect(refused.is_error).toBe(true);
  });

  it("drafts a harvest message only for real followers who asked, and never calls it sent without a provider", async () => {
    // The seeded followers are demo customers. Add two real ones and one who unsubscribed.
    const consent = "I agree that the farm may message me about its next harvest.";
    const real = await upsertCustomer(db, { name: "Real One", phone: "+971502220001", locale: "en" });
    const arabic = await upsertCustomer(db, { name: "Real Two", phone: "+971502220002", locale: "ar" });
    const gone = await upsertCustomer(db, { name: "Real Three", phone: "+971502220003", locale: "en" });
    await followFarm(db, { customerId: real.id, farmId: FARM, channel: "whatsapp", consentText: consent, source: "test" });
    await followFarm(db, { customerId: arabic.id, farmId: FARM, channel: "whatsapp", consentText: consent, source: "test" });
    const left = await followFarm(db, { customerId: gone.id, farmId: FARM, channel: "whatsapp", consentText: consent, source: "test" });
    await db.update(follows).set({ unsubscribedAt: new Date() }).where(eq(follows.id, left.id));

    const alert = {
      subjectEn: "Khalas is ready",
      subjectAr: "الخلاص جاهز",
      messageEn: "The new Khalas harvest is packed and ready at the farm.",
      messageAr: "محصول الخلاص الجديد عُبّئ وجاهز في المزرعة.",
    };
    const { deps: d } = deps([
      { call: [{ name: "handoff", input: { to: "mawsim", brief: "Khalas is packed. Tell the people who asked." } }] },
      { call: [{ name: "alert_audience", input: {} }] },
      { call: [{ name: "draft_harvest_alert", input: alert }] },
      { say: "Drafted for 2 followers. Waiting for the farmer." },
      { say: "أرسل الرسالة إلى متابعَين؟" },
    ]);
    const turn = await handleFarmerMessage(d, farm, { text: "الخلاص جاهز، خبّر اللي طلبوا", via: "voice" });
    expect(turn.result!.status).toBe("waiting_approval");

    const drafts = await db.select().from(outbox).where(eq(outbox.farmId, FARM));
    expect(drafts).toHaveLength(2);
    expect(drafts.every((row) => row.status === "draft")).toBe(true);
    expect(drafts.map((row) => row.customerId).sort()).toEqual([real.id, arabic.id].sort());
    const arabicDraft = drafts.find((row) => row.customerId === arabic.id)!;
    expect(arabicDraft.body).toContain("محصول الخلاص");
    expect(arabicDraft.body).toContain("/ar/unsubscribe/");
    expect(arabicDraft.actionUrl).toContain("/ar/farm/bayt-al-dabbas");

    const [pending] = await listPendingApprovals(db, FARM);
    expect(pending!.kind).toBe("broadcast");
    expect(pending!.questionEn).toContain("2 followers");

    const decided = await decideApproval(db, pending!.id, "approved", "farmer:tap", FARM);
    expect(decided.ok && decided.effect.en).toContain("0 sent, 2 ready");
    const after = await db.select().from(outbox).where(eq(outbox.farmId, FARM));
    expect(after.every((row) => row.status === "ready" && row.sentAt === null)).toBe(true);

    // The same people are not written to again this week.
    const again = deps([
      { call: [{ name: "handoff", input: { to: "mawsim", brief: "Tell them again." } }] },
      { call: [{ name: "draft_harvest_alert", input: alert }] },
      { say: "No one can be written to right now." },
      { say: "راسلناهم هذا الأسبوع." },
    ]);
    await handleFarmerMessage(again.deps, farm, { text: "خبّرهم مرة ثانية", via: "voice" });
    expect(await db.select().from(outbox).where(eq(outbox.farmId, FARM))).toHaveLength(2);
    expect(await listPendingApprovals(db, FARM)).toHaveLength(0);
  });

  it("drops the drafts when the farmer says no to a message", async () => {
    const real = await upsertCustomer(db, { name: "Real One", phone: "+971502220001", locale: "en" });
    await followFarm(db, { customerId: real.id, farmId: FARM, channel: "whatsapp", consentText: "I agree.", source: "test" });
    const { deps: d } = deps([
      { call: [{ name: "handoff", input: { to: "mawsim", brief: "Khalas is packed. Tell the people who asked." } }] },
      {
        call: [
          {
            name: "draft_harvest_alert",
            input: {
              subjectEn: "Khalas is ready",
              subjectAr: "الخلاص جاهز",
              messageEn: "The new Khalas harvest is packed and ready.",
              messageAr: "محصول الخلاص الجديد عُبّئ وجاهز.",
            },
          },
        ],
      },
      { say: "Waiting." },
      { say: "أرسلها؟" },
    ]);
    await handleFarmerMessage(d, farm, { text: "خبّرهم", via: "voice" });
    const [pending] = await listPendingApprovals(db, FARM);
    await decideApproval(db, pending!.id, "rejected", "farmer:tap", FARM);

    const rows = await db.select().from(outbox).where(eq(outbox.farmId, FARM));
    expect(rows.every((row) => row.status === "blocked")).toBe(true);
    const [follow] = await db.select().from(follows).where(and(eq(follows.customerId, real.id), eq(follows.farmId, FARM)));
    expect(follow!.lastMessagedAt).toBeNull();
  });

  it("keeps a preference the farmer mentions, and shows it to the agents next time", async () => {
    const first = deps([
      { call: [{ name: "remember", input: { topic: "Delivery days", fact: "Delivers to Abu Dhabi on Fridays only." } }] },
      { say: "حفظتها." },
    ]);
    await handleFarmerMessage(first.deps, farm, { text: "أنا أوصّل أبوظبي يوم الجمعة بس", via: "voice" });
    const [fact] = await db.select().from(farmMemory).where(eq(farmMemory.farmId, FARM));
    expect(fact!.topic).toBe("delivery days");

    const second = deps([{ say: "يوم الجمعة." }]);
    await handleFarmerMessage(second.deps, farm, { text: "متى أوصّل؟", via: "voice" });
    expect(JSON.stringify(second.model.requests[0]!.messages)).toContain("Fridays only");
  });

  it("says it is offline when there is no model, and picks the message up later", async () => {
    const turn = await handleFarmerMessage({ db, model: null }, farm, { text: "عبّيت عشرين كرتون خلاص", via: "voice" });
    expect(turn.offline).toBe(true);
    expect(turn.result).toBeNull();
    expect(turn.reply.via).toBe("system");
    expect(turn.reply.text).toContain("غير متصل");
    expect(await db.select().from(agentRuns)).toHaveLength(0);

    expect((await processPendingEvents({ db, model: null })).offline).toBe(true);
    const pending = await listPendingEvents(db);
    expect(pending.some((event) => event.type === "farmer.message")).toBe(true);

    const { model, deps: d } = deps([{ say: "وصلتني رسالتك." }]);
    const drained = await processPendingEvents(d);
    expect(drained.handled).toBeGreaterThan(0);
    expect(JSON.stringify(model.requests[0]!.messages)).toContain("عشرين كرتون خلاص");
  });

  it("lets the concierge suggest a basket, and gives it no way to change the shop", async () => {
    const { model, deps: d } = deps([
      { call: [{ name: "shop_window", input: {} }] },
      { call: [{ name: "suggest_basket", input: { items: [{ productId: DABBAS, qty: 2 }], reason: "A good gift." } }] },
      { say: "I've put two boxes of Dabbas on your screen." },
    ]);
    const turn = await askConcierge(d, farm, { message: "What should I bring as a gift?", locale: "en" });

    expect(turn.cards).toHaveLength(1);
    expect(turn.cards[0]).toMatchObject({ type: "basket", items: [{ productId: DABBAS, qty: 2 }] });
    expect(turn.reply).toContain("Dabbas");
    // Every tool the concierge is given only reads.
    expect(model.requests[0]!.tools.map((tool) => tool.name).sort()).toEqual(
      ["shop_window", "suggest_basket", "suggest_visit", "variety_notes", "visit_slots"].sort(),
    );
    // The thread is kept, without any contact detail.
    const next = deps([{ say: "Yes." }]);
    await askConcierge(next.deps, farm, { threadId: turn.threadId, message: "Is it sweet?", locale: "en" });
    expect(next.model.requests[0]!.messages).toHaveLength(3);
  });

  it("refuses a basket that asks for more than is in stock", async () => {
    const { model, deps: d } = deps([
      { call: [{ name: "suggest_basket", input: { items: [{ productId: DABBAS, qty: 20 }], reason: "x" } }] },
      { say: "Sorry." },
    ]);
    await db.update((await import("@/lib/db/schema")).products).set({ stock: 3 }).where(eq((await import("@/lib/db/schema")).products.id, DABBAS));
    const turn = await askConcierge(d, farm, { message: "20 boxes", locale: "en" });
    expect(turn.cards).toHaveLength(0);
    expect(toolResultsIn(model.requests[1]!)[0]!.is_error).toBe(true);
  });
});
