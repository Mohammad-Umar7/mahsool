"use client";

import { useState } from "react";
import { CalendarDays, MapPin, MessageCircle, Phone } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Chip } from "@/components/ui/chip";
import type { DeskOrder, DeskVisit } from "@/lib/agents/desk";
import type { OrderStatus } from "@/lib/db/schema";
import { getEmirateName } from "@/lib/domain/liwa";
import { fill, pick } from "@/lib/i18n";
import { cn } from "@/lib/utils/cn";
import { formatAed } from "@/lib/utils/money";

const STATUS_TONE: Record<OrderStatus, "sun" | "sky" | "palm" | "dune" | "neutral"> = {
  requested: "sun",
  confirmed: "sky",
  packed: "palm",
  on_the_way: "dune",
  delivered: "neutral",
  cancelled: "neutral",
};

const contactButton =
  "inline-flex h-11 items-center gap-2 rounded-full border border-line bg-card px-4 text-[0.95rem] font-medium text-ink transition hover:border-ink/30";

function OrderCard({ order, onMove }: { order: DeskOrder; onMove: (code: string, to: OrderStatus) => Promise<boolean> }) {
  const { t, locale } = useI18n();
  const copy = t.voice.orders;
  const [busy, setBusy] = useState<OrderStatus | null>(null);
  const [sureCancel, setSureCancel] = useState(false);
  const closed = order.status === "delivered" || order.status === "cancelled";

  const move = async (to: OrderStatus) => {
    if (busy) return;
    if (to === "cancelled" && !sureCancel) {
      setSureCancel(true);
      return;
    }
    setBusy(to);
    await onMove(order.code, to);
    setBusy(null);
    setSureCancel(false);
  };

  return (
    <article className={cn("rounded-3xl border border-line bg-card p-5", closed ? "opacity-60" : "shadow-soft")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-sm font-medium tracking-wide text-ink-2" dir="ltr">
            {order.code}
          </span>
          <Chip tone={STATUS_TONE[order.status]} dot>
            {copy.status[order.status]}
          </Chip>
        </div>
        <span className="font-display text-lg font-semibold">{formatAed(order.totalFils, locale)}</span>
      </div>

      <ul className="mt-3 text-[1.02rem] leading-relaxed text-ink">
        {order.items.map((item) => (
          <li key={`${item.nameEn}-${item.qty}`}>
            <span className="font-semibold">{item.qty} ×</span> {pick(locale, item.nameEn, item.nameAr)}
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mute">
        <span className="font-medium text-ink-2">{order.customer.name}</span>
        {order.customer.isDemo ? <Chip>{copy.demoCustomer}</Chip> : null}
        <span>
          {order.fulfilment === "pickup"
            ? copy.pickup
            : `${copy.delivery}${order.emirate ? ` · ${getEmirateName(order.emirate, locale)}` : ""}`}
        </span>
        <span>{order.payment === "bank_transfer" ? copy.transfer : copy.cash}</span>
      </div>
      {order.address ? (
        <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-ink-2">
          <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-mute" />
          <span dir="auto">{order.address}</span>
        </p>
      ) : null}
      {order.notes ? (
        <p className="mt-2 rounded-2xl bg-paper px-3.5 py-2.5 text-sm leading-relaxed text-ink-2" dir="auto">
          {order.notes}
        </p>
      ) : null}

      {!closed ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {order.customer.phone ? (
            <a className={contactButton} href={`tel:${order.customer.phone}`}>
              <Phone aria-hidden="true" className="h-4 w-4" />
              {copy.call}
            </a>
          ) : null}
          {order.customer.whatsapp ? (
            <a className={contactButton} href={order.customer.whatsapp} target="_blank" rel="noreferrer">
              <MessageCircle aria-hidden="true" className="h-4 w-4" />
              {copy.whatsapp}
            </a>
          ) : null}
          <span className="grow" />
          {order.next.map((to) => {
            const cancel = to === "cancelled";
            return (
              <button
                key={to}
                type="button"
                onClick={() => move(to)}
                disabled={busy !== null}
                className={cn(
                  "h-11 rounded-full px-5 font-display text-[0.95rem] font-medium transition active:scale-[0.97] disabled:opacity-50",
                  cancel
                    ? sureCancel
                      ? "bg-danger text-white"
                      : "text-mute hover:bg-ink/[0.06] hover:text-ink"
                    : "bg-ink text-paper hover:bg-oasis-800",
                )}
              >
                {cancel && sureCancel ? `${copy.move.cancelled}${locale === "ar" ? "؟" : "?"}` : copy.move[to as keyof typeof copy.move]}
              </button>
            );
          })}
        </div>
      ) : null}
    </article>
  );
}

function VisitRow({ visit }: { visit: DeskVisit }) {
  const { t, locale } = useI18n();
  const copy = t.voice.orders;
  const day = new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    numberingSystem: "latn",
  }).format(new Date(`${visit.day}T00:00:00Z`));
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3.5">
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-medium text-ink">
          <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-palm-600" />
          {day}
        </p>
        <p className="mt-0.5 text-sm text-mute">
          {visit.customer.name} · {fill(copy.visitLine, { n: visit.partySize, slot: copy.slots[visit.slot] })}
          {visit.guide ? ` · ${fill(copy.guide, { name: pick(locale, visit.guide.nameEn, visit.guide.nameAr) })}` : ""}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Chip tone={visit.status === "confirmed" ? "palm" : "sun"} dot>
          {visit.status === "confirmed" ? copy.visitStatus.confirmed : copy.visitStatus.requested}
        </Chip>
        {visit.customer.phone ? (
          <a
            className="grid h-10 w-10 place-items-center rounded-full border border-line text-ink transition hover:border-ink/30"
            href={`tel:${visit.customer.phone}`}
            aria-label={copy.call}
          >
            <Phone aria-hidden="true" className="h-4 w-4" />
          </a>
        ) : null}
      </div>
    </li>
  );
}

/** Open orders with everything the farmer needs to deliver them, and the visits he has been asked for. */
export function OrdersPanel({
  orders,
  visits,
  onMove,
  contactsHidden,
}: {
  orders: DeskOrder[];
  visits: DeskVisit[];
  onMove: (code: string, to: OrderStatus) => Promise<boolean>;
  /** A demo desk is public, so it carries nobody's phone or address. */
  contactsHidden?: boolean;
}) {
  const { t } = useI18n();
  const copy = t.voice.orders;
  return (
    <div className="grid gap-4">
      {contactsHidden ? (
        <p role="note" className="rounded-2xl bg-dune-100/70 px-4 py-3 text-sm leading-relaxed text-dune-700">
          {copy.contactsHidden}
        </p>
      ) : null}
      {orders.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line p-8 text-center leading-relaxed text-mute">{copy.empty}</p>
      ) : (
        orders.map((order) => <OrderCard key={order.code} order={order} onMove={onMove} />)
      )}
      {visits.length > 0 ? (
        <section className="mt-2">
          <h3 className="eyebrow mb-3">{copy.visits}</h3>
          <ul className="grid gap-2">
            {visits.map((visit) => (
              <VisitRow key={visit.code} visit={visit} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
