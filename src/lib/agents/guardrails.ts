import type { ActiveFollower } from "@/lib/db/queries/customers";
import type { Product } from "@/lib/db/schema";
import { priceChangePct } from "@/lib/utils/money";
import type { Audience, Bilingual, GuardVerdict } from "./types";

/**
 * The rules the agents cannot talk their way around. Each one is plain code
 * that runs before a tool changes anything, and each decision is written into
 * the run's trace whether it allowed, paused or refused the action.
 */

/** A live price may move this much without asking the farmer. */
export const PRICE_CHANGE_LIMIT_PCT = 25;
/** A follower hears from a farm at most once in this many days. */
export const FOLLOWER_QUIET_DAYS = 7;
export const MAX_PRICE_FILS = 500_000;
export const MAX_STOCK = 5_000;
export const MAX_MESSAGE_CHARS = 600;
/** Runs one farm may start in an hour, so a stuck loop or a prank cannot burn the budget. */
export const RUNS_PER_HOUR = 60;

const allow = (rule: string, en: string, ar: string): GuardVerdict => ({ outcome: "allow", rule, reason: { en, ar } });
const pause = (rule: string, en: string, ar: string): GuardVerdict => ({
  outcome: "needs_approval",
  rule,
  reason: { en, ar },
});
const block = (rule: string, en: string, ar: string): GuardVerdict => ({ outcome: "block", rule, reason: { en, ar } });

/** A visitor's conversation can read the shop. It can never change it. */
export function guardAudience(audience: Audience, effect: "read" | "write"): GuardVerdict {
  if (effect === "write" && audience === "visitor") {
    return block("visitor_read_only", "A visitor cannot change the shop.", "الزائر لا يغيّر شيئاً في المتجر.");
  }
  return allow("visitor_read_only", "Allowed for this audience.", "مسموح لهذا الطرف.");
}

export function guardPrice(priceFils: number): GuardVerdict {
  if (!Number.isInteger(priceFils) || priceFils <= 0) {
    return block("price_sane", "A price must be above zero.", "السعر يجب أن يكون أكبر من صفر.");
  }
  if (priceFils > MAX_PRICE_FILS) {
    return block("price_sane", "That price is above AED 5,000 per unit.", "السعر أعلى من ٥٠٠٠ درهم للوحدة.");
  }
  return allow("price_sane", "The price is within range.", "السعر ضمن الحدود.");
}

export function guardStock(stock: number): GuardVerdict {
  if (!Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK) {
    return block("stock_sane", "Stock must be between 0 and 5,000.", "الكمية يجب أن تكون بين صفر و٥٠٠٠.");
  }
  return allow("stock_sane", "The stock count is within range.", "الكمية ضمن الحدود.");
}

/** A draft can be priced freely. A price visitors can already see needs a yes to move far. */
export function guardPriceChange(product: Pick<Product, "status" | "priceFils">, toFils: number): GuardVerdict {
  const pct = Math.abs(priceChangePct(product.priceFils, toFils));
  if (product.status !== "live" || pct <= PRICE_CHANGE_LIMIT_PCT) {
    return allow(
      "price_change_limit",
      `Price change of ${Math.round(pct)}% is within the ${PRICE_CHANGE_LIMIT_PCT}% limit.`,
      `تغيير السعر ${Math.round(pct)}٪ ضمن حد ${PRICE_CHANGE_LIMIT_PCT}٪.`,
    );
  }
  return pause(
    "price_change_limit",
    `A live price moving ${Math.round(pct)}% needs the farmer's yes.`,
    `تغيير سعر معروض بنسبة ${Math.round(pct)}٪ يحتاج موافقة المزارع.`,
  );
}

/** Nothing goes on sale for the first time without the farmer saying so. */
export function guardPublish(product: Pick<Product, "status" | "stock">): GuardVerdict {
  if (product.status === "live") return allow("first_publish", "Already on sale.", "معروض من قبل.");
  if (product.stock <= 0) {
    return block("first_publish", "There is no stock to sell yet.", "لا توجد كمية للبيع بعد.");
  }
  if (product.status === "paused") {
    return allow("first_publish", "It was on sale before; putting it back.", "كان معروضاً من قبل، ويعود للعرض.");
  }
  return pause("first_publish", "A new listing needs the farmer's yes.", "المنتج الجديد يحتاج موافقة المزارع.");
}

/** The agent writes the words; the system adds the links. A message with its own link or contact is refused. */
export function guardMessageText(text: string): GuardVerdict {
  const body = text.trim();
  if (body.length < 12) return block("message_text", "The message is too short.", "الرسالة قصيرة جداً.");
  if (body.length > MAX_MESSAGE_CHARS) {
    return block("message_text", `Keep a message under ${MAX_MESSAGE_CHARS} characters.`, "الرسالة أطول من المسموح.");
  }
  if (/https?:\/\/|www\.|wa\.me/i.test(body)) {
    return block("message_text", "Links are added by the system, not written by the agent.", "الروابط يضيفها النظام.");
  }
  if (/(?:\+|00)?\d[\d\s().-]{8,}\d/.test(body) || /[\w.+-]+@[\w-]+\.[\w.-]+/.test(body)) {
    return block("message_text", "A message may not carry a phone number or an email.", "لا أرقام ولا بريد في الرسالة.");
  }
  return allow("message_text", "The message text is acceptable.", "نص الرسالة مقبول.");
}

export type Audience4Alert = {
  eligible: ActiveFollower[];
  skipped: { demo: number; quiet: number; noContact: number };
};

/**
 * Who may be written to about a harvest: people who asked, who have not
 * unsubscribed, who are real, who can be reached on the channel they chose,
 * and who have not heard from this farm in the last week.
 */
export function selectRecipients(followers: ActiveFollower[], now: Date): Audience4Alert {
  const quietMs = FOLLOWER_QUIET_DAYS * 24 * 60 * 60 * 1000;
  const result: Audience4Alert = { eligible: [], skipped: { demo: 0, quiet: 0, noContact: 0 } };
  for (const follower of followers) {
    const { follow, customer } = follower;
    if (follow.unsubscribedAt) continue;
    if (customer.isDemo) result.skipped.demo += 1;
    else if (follow.channel === "email" ? !customer.email : !customer.phone) result.skipped.noContact += 1;
    else if (follow.lastMessagedAt && now.getTime() - follow.lastMessagedAt.getTime() < quietMs) {
      result.skipped.quiet += 1;
    } else result.eligible.push(follower);
  }
  return result;
}

/** A message to many people always waits for the farmer. */
export function guardBroadcast(audience: Audience4Alert): GuardVerdict {
  if (audience.eligible.length === 0) {
    return block(
      "consent_only",
      "No one who asked to hear from this farm can be written to right now.",
      "لا يوجد متابع يمكن مراسلته الآن.",
    );
  }
  return pause(
    "broadcast_needs_yes",
    `A message to ${audience.eligible.length} followers needs the farmer's yes.`,
    `رسالة إلى ${audience.eligible.length} متابع تحتاج موافقة المزارع.`,
  );
}

export function guardRunBudget(runsLastHour: number): GuardVerdict {
  if (runsLastHour >= RUNS_PER_HOUR) {
    return block("run_budget", "Too many agent runs this hour. Try again shortly.", "طلبات كثيرة هذه الساعة. حاول بعد قليل.");
  }
  return allow("run_budget", "Within the hourly run budget.", "ضمن حد التشغيل في الساعة.");
}

/** The rules, in the words shown in the agent room. */
export const GUARDRAILS: Array<{ key: string; title: Bilingual; body: Bilingual }> = [
  {
    key: "first_publish",
    title: { en: "Nothing goes on sale without a yes", ar: "لا شيء يُعرض للبيع بلا موافقة" },
    body: {
      en: "The agent drafts a listing. The farmer hears it and says yes before visitors can see it.",
      ar: "الوكيل يجهّز المنتج، والمزارع يسمعه ويوافق قبل أن يراه الزوار.",
    },
  },
  {
    key: "price_change_limit",
    title: { en: "Big price moves wait for the farmer", ar: "تغيير السعر الكبير ينتظر المزارع" },
    body: {
      en: `A live price can move up to ${PRICE_CHANGE_LIMIT_PCT}% on the farmer's word. More than that is asked again, out loud.`,
      ar: `السعر المعروض يتحرك حتى ${PRICE_CHANGE_LIMIT_PCT}٪، وما زاد يُسأل عنه المزارع مرة أخرى.`,
    },
  },
  {
    key: "consent_only",
    title: { en: "Only people who asked are written to", ar: "لا نراسل إلا من طلب" },
    body: {
      en: `Harvest messages go only to followers who ticked the box, at most once every ${FOLLOWER_QUIET_DAYS} days, with one-tap unsubscribe.`,
      ar: `رسائل المحصول لمن وافق فقط، مرة كل ${FOLLOWER_QUIET_DAYS} أيام على الأكثر، مع إلغاء بضغطة.`,
    },
  },
  {
    key: "broadcast_needs_yes",
    title: { en: "The farmer approves every message to many", ar: "المزارع يوافق على كل رسالة جماعية" },
    body: {
      en: "The agent writes the message and counts who would get it. It leaves only when the farmer agrees.",
      ar: "الوكيل يكتب الرسالة ويعدّ من ستصلهم، ولا تخرج إلا بموافقة المزارع.",
    },
  },
  {
    key: "visitor_read_only",
    title: { en: "Visitors can ask, never change", ar: "الزائر يسأل ولا يغيّر" },
    body: {
      en: "The concierge reads the shop and suggests a basket. It has no tool that changes a price, a stock count or an order.",
      ar: "المضيّف يقرأ المتجر ويقترح سلة، وليست له أداة تغيّر سعراً أو كمية أو طلباً.",
    },
  },
  {
    key: "no_contact_details",
    title: { en: "The model never sees a phone number", ar: "النموذج لا يرى رقم هاتف" },
    body: {
      en: "Tools give the agents first names and emirates only. Phones, emails and addresses stay in the database.",
      ar: "الأدوات تعطي الوكلاء الاسم الأول والإمارة فقط. الأرقام والعناوين تبقى في قاعدة البيانات.",
    },
  },
  {
    key: "demo_never_messaged",
    title: { en: "Demo customers are never messaged", ar: "العملاء التجريبيون لا يُراسَلون" },
    body: {
      en: "Sample customers are flagged, shown as demo everywhere, and skipped by every outbound message.",
      ar: "العملاء التجريبيون معلَّمون، ويظهرون كتجريبيين، وتتخطاهم كل رسالة.",
    },
  },
  {
    key: "outbox_honest",
    title: { en: "Sent means sent", ar: "أُرسلت تعني أُرسلت" },
    body: {
      en: "A message is marked sent only when a provider accepted it. Otherwise it waits as ready for the farmer to send by hand.",
      ar: "لا تُعلَّم الرسالة مُرسلة إلا إذا قبلها مزوّد. وإلا تبقى جاهزة ليرسلها المزارع بيده.",
    },
  },
];
