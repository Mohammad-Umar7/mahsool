/**
 * Plain names for what the agents do, shown next to each step on screen.
 * No server code here, so client components can use it.
 */
type Label = { en: string; ar: string };

export const TOOL_LABELS: Record<string, Label> = {
  handoff: { en: "handing the job over", ar: "إحالة المهمة" },
  answer_approval: { en: "recording your answer", ar: "تسجيل جوابك" },
  remember: { en: "making a note", ar: "تدوين ملاحظة" },
  farm_state: { en: "checking the farm", ar: "مراجعة حال المزرعة" },
  list_listings: { en: "reading the shelf", ar: "قراءة الرف" },
  draft_listing: { en: "writing a listing", ar: "كتابة عرض" },
  update_listing: { en: "updating a listing", ar: "تحديث عرض" },
  adjust_stock: { en: "counting the stock", ar: "حساب الكمية" },
  publish_listing: { en: "putting it on sale", ar: "العرض للبيع" },
  pause_listing: { en: "taking it off sale", ar: "إيقاف البيع" },
  list_orders: { en: "reading the orders", ar: "قراءة الطلبات" },
  confirm_order: { en: "accepting an order", ar: "قبول طلب" },
  advance_order: { en: "moving an order along", ar: "تحريك طلب" },
  cancel_order: { en: "cancelling an order", ar: "إلغاء طلب" },
  write_order_update: { en: "writing to the customer", ar: "الكتابة للعميل" },
  list_visits: { en: "reading the visit requests", ar: "قراءة طلبات الزيارة" },
  confirm_visit: { en: "confirming a visit", ar: "تأكيد زيارة" },
  record_harvest: { en: "writing harvest news", ar: "كتابة خبر المحصول" },
  alert_audience: { en: "counting who asked to hear", ar: "عدّ من طلب أن يسمع" },
  draft_harvest_alert: { en: "drafting the harvest message", ar: "تجهيز رسالة المحصول" },
  shop_window: { en: "looking at the shop", ar: "النظر في المتجر" },
  variety_notes: { en: "reading about the dates", ar: "القراءة عن التمور" },
  visit_slots: { en: "checking free visit times", ar: "مراجعة أوقات الزيارة" },
  suggest_basket: { en: "suggesting a basket", ar: "اقتراح سلة" },
  suggest_visit: { en: "suggesting a visit", ar: "اقتراح زيارة" },
};

export const RULE_LABELS: Record<string, Label> = {
  visitor_read_only: { en: "Visitors can only read", ar: "الزائر يقرأ فقط" },
  price_sane: { en: "Price makes sense", ar: "السعر معقول" },
  stock_sane: { en: "Stock makes sense", ar: "الكمية معقولة" },
  price_change_limit: { en: "Big price moves need a yes", ar: "تغيير السعر الكبير يحتاج موافقة" },
  first_publish: { en: "Nothing on sale without a yes", ar: "لا بيع بلا موافقة" },
  message_text: { en: "Message is clean", ar: "نص الرسالة سليم" },
  no_contact_details: { en: "No links or numbers in messages", ar: "لا روابط ولا أرقام في الرسائل" },
  consent_only: { en: "Only people who asked", ar: "لمن طلب فقط" },
  demo_never_messaged: { en: "Demo customers are never messaged", ar: "العملاء التجريبيون لا يُراسَلون" },
  broadcast_needs_yes: { en: "Messages to many need a yes", ar: "الرسالة الجماعية تحتاج موافقة" },
  outbox_honest: { en: "Never says sent unless sent", ar: "لا نقول أُرسلت إلا إذا أُرسلت" },
  run_budget: { en: "Hourly limit", ar: "حد الساعة" },
};

export function toolLabel(name: string | null, locale: "en" | "ar"): string {
  if (!name) return "";
  return TOOL_LABELS[name]?.[locale] ?? name.replace(/_/g, " ");
}

export function ruleLabel(name: string | null, locale: "en" | "ar"): string {
  if (!name) return "";
  return RULE_LABELS[name]?.[locale] ?? name.replace(/_/g, " ");
}
