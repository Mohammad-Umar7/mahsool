import { z } from "zod";
import { listActiveFollowers } from "@/lib/db/queries/customers";
import { emitEvent, finishEvent } from "@/lib/db/queries/events";
import { harvestUpdates, outbox } from "@/lib/db/schema";
import { getVariety, matchVariety } from "@/lib/domain/dates";
import { newId } from "@/lib/utils/ids";
import { guardBroadcast, guardMessageText, selectRecipients } from "../guardrails";
import { defineTool, type AnyTool } from "../types";

/** Where links in outbound messages point. Set NEXT_PUBLIC_SITE_URL on a real deployment. */
function publicOrigin(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

const recordHarvest = defineTool({
  name: "record_harvest",
  description:
    "Write a short harvest note for the farm's page when the farmer tells you something about the season: a variety is ripening, picking has started, a batch is packed. Keep it in his words, in both languages. This is news on the farm page; it does not message anyone.",
  input: z.object({
    variety: z.string().max(40).optional().describe("The date variety it is about, if any."),
    stage: z.enum(["khalal", "rutab", "tamr"]).optional(),
    noteEn: z.string().min(8).max(220),
    noteAr: z.string().min(8).max(220),
    readyInDays: z.number().int().min(0).max(120).optional().describe("Days until it is ready to buy, if the farmer said."),
  }),
  effect: "write",
  async run(input, ctx) {
    const variety = input.variety ? (getVariety(input.variety) ?? matchVariety(input.variety)) : undefined;
    const readyFrom =
      input.readyInDays === undefined ? null : new Date(ctx.now.getTime() + input.readyInDays * 24 * 60 * 60 * 1000);
    await ctx.db.insert(harvestUpdates).values({
      id: newId("harv"),
      farmId: ctx.farm.id,
      variety: variety?.key ?? null,
      stage: input.stage ?? null,
      noteEn: input.noteEn,
      noteAr: input.noteAr,
      readyFrom,
      runId: ctx.runId,
    });
    const event = await emitEvent(ctx.db, "harvest.announced", ctx.farm.id, { variety: variety?.key ?? null });
    await finishEvent(ctx.db, event.id, "done");
    return {
      ok: true,
      data: { recorded: true },
      note: { en: "Added a harvest note to the farm page.", ar: "أُضيف خبر المحصول إلى صفحة المزرعة." },
    };
  },
});

const alertAudience = defineTool({
  name: "alert_audience",
  description:
    "Count who could be written to about a harvest right now: followers who asked to hear, minus anyone who unsubscribed, demo customers, people with no contact on their chosen channel, and anyone already written to in the last 7 days. Call this before drafting an alert.",
  input: z.object({}),
  effect: "read",
  async run(_input, ctx) {
    const followers = await listActiveFollowers(ctx.db, ctx.farm.id);
    const audience = selectRecipients(followers, ctx.now);
    return {
      ok: true,
      data: {
        followers: followers.length,
        canBeWrittenTo: audience.eligible.length,
        skipped: audience.skipped,
        languages: {
          en: audience.eligible.filter((item) => item.customer.locale === "en").length,
          ar: audience.eligible.filter((item) => item.customer.locale === "ar").length,
        },
      },
    };
  },
});

const draftHarvestAlert = defineTool({
  name: "draft_harvest_alert",
  description:
    "Write the one message followers get when a harvest is ready, in both languages. It is not sent: the farmer hears it with the number of people and it leaves only if he says yes. Keep it short, warm and true to what the farmer said. Do not add links, phone numbers or discounts he did not offer; the reorder link and the unsubscribe link are added for you.",
  input: z.object({
    subjectEn: z.string().min(4).max(80),
    subjectAr: z.string().min(4).max(80),
    messageEn: z.string(),
    messageAr: z.string(),
  }),
  effect: "write",
  async run(input, ctx) {
    for (const text of [input.messageEn, input.messageAr]) {
      const verdict = await ctx.guard(guardMessageText(text));
      if (verdict.outcome === "block") return { ok: false, data: { error: verdict.reason.en } };
    }
    const audience = selectRecipients(await listActiveFollowers(ctx.db, ctx.farm.id), ctx.now);
    await ctx.guard({
      outcome: "allow",
      rule: "consent_only",
      reason: {
        en: `${audience.eligible.length} followers can be written to; skipped ${audience.skipped.demo} demo, ${audience.skipped.quiet} written to this week, ${audience.skipped.noContact} without a contact.`,
        ar: `يمكن مراسلة ${audience.eligible.length} متابع؛ استُثني ${audience.skipped.demo} تجريبي، و${audience.skipped.quiet} رُوسل هذا الأسبوع، و${audience.skipped.noContact} بلا وسيلة تواصل.`,
      },
    });
    const verdict = await ctx.guard(guardBroadcast(audience));
    if (verdict.outcome === "block") return { ok: false, data: { error: verdict.reason.en, skipped: audience.skipped } };

    const count = audience.eligible.length;
    const approval = await ctx.ask({
      kind: "broadcast",
      question: {
        en: `Send this to ${count} follower${count === 1 ? "" : "s"}? "${input.messageEn.trim()}"`,
        ar: `أرسل هذه الرسالة إلى ${count} متابع؟ «${input.messageAr.trim()}»`,
      },
      action: { type: "broadcast" },
    });

    const origin = publicOrigin();
    await ctx.db.insert(outbox).values(
      audience.eligible.map(({ follow, customer }) => {
        const locale = customer.locale;
        const stop =
          locale === "ar"
            ? `لإيقاف هذه الرسائل: ${origin}/ar/unsubscribe/${follow.token}`
            : `Stop these messages: ${origin}/en/unsubscribe/${follow.token}`;
        return {
          id: newId("out"),
          farmId: ctx.farm.id,
          customerId: customer.id,
          followId: follow.id,
          runId: ctx.runId,
          agent: ctx.agent,
          channel: follow.channel,
          purpose: "harvest_alert" as const,
          locale,
          subject: locale === "ar" ? input.subjectAr : input.subjectEn,
          body: `${(locale === "ar" ? input.messageAr : input.messageEn).trim()}\n\n${stop}`,
          actionUrl: `${origin}/${locale}/farm/${ctx.farm.slug}?from=alert#shop`,
          status: "draft" as const,
          approvalId: approval.id,
        };
      }),
    );
    return {
      ok: true,
      data: { status: "waiting_for_farmer", approvalId: approval.id, recipients: count, question: approval.questionAr },
      note: {
        en: `Drafted a harvest message for ${count} follower${count === 1 ? "" : "s"}; waiting for the farmer.`,
        ar: `جُهّزت رسالة المحصول لـ${count} متابع، بانتظار موافقة المزارع.`,
      },
    };
  },
});

export const seasonTools: AnyTool[] = [recordHarvest, alertAudience, draftHarvestAlert];
