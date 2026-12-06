import type { Metadata } from "next";
import { OrderTimeline } from "@/components/shop/order-timeline";
import { LinkButton } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { getDb } from "@/lib/db/client";
import { getOrderByCode } from "@/lib/db/queries/orders";
import { EMIRATES } from "@/lib/domain/liwa";
import { fill, getDictionary, pick, resolveLocale } from "@/lib/i18n";
import { formatAed } from "@/lib/utils/money";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; code: string }>;

export const metadata: Metadata = { robots: { index: false } };

export default async function OrderPage({ params }: { params: Params }) {
  const { locale: raw, code } = await params;
  const locale = resolveLocale(raw);
  const t = getDictionary(locale);
  const copy = t.shop.order;
  const detail = await getOrderByCode(await getDb(), code);

  if (!detail) {
    return (
      <div className="shell flex min-h-[70svh] flex-col items-start justify-center gap-6 pb-24 pt-32">
        <h1 className="display-lg">{copy.notFound}</h1>
        <LinkButton href={`/${locale}/farms`} variant="primary" size="lg" arrow>
          {t.shop.cart.emptyCta}
        </LinkButton>
      </div>
    );
  }

  const { order, items, events, farm } = detail;
  const farmName = pick(locale, farm.nameEn, farm.nameAr);
  const emirate = EMIRATES.find((item) => item.key === order.emirate);

  return (
    <div className="shell pb-24 pt-32 md:pt-40">
      <div className="flex flex-wrap items-center gap-3">
        <p className="eyebrow">{copy.eyebrow}</p>
        {order.isDemo ? <Chip tone="sun">{copy.demo}</Chip> : null}
      </div>
      <h1 className="display-lg mt-4 font-mono tracking-tight" dir="ltr">
        {order.code}
      </h1>
      <p className="lede mt-4 max-w-xl">
        {fill(copy.thanks, { farm: farmName })} {order.status === "requested" ? copy.next : ""}
      </p>

      <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_24rem]">
        <section className="rounded-3xl border border-line bg-card p-6 sm:p-9">
          <OrderTimeline status={order.status} fulfilment={order.fulfilment} trail={events} locale={locale} t={t} />
          <p className="mt-8 border-t border-line pt-5 text-sm text-mute">{copy.keep}</p>
        </section>

        <aside className="h-fit rounded-3xl border border-line bg-card p-6">
          <h2 className="font-display text-lg font-semibold">{copy.items}</h2>
          <ul className="mt-4 space-y-3 border-y border-line py-4 text-[0.95rem]">
            {items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span>
                  <span className="font-mono text-sm text-mute">{item.qty} ×</span> {pick(locale, item.nameEn, item.nameAr)}
                </span>
                <span className="shrink-0 font-medium">{formatAed(item.unitPriceFils * item.qty, locale)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 text-[0.95rem]">
            <div className="flex justify-between">
              <dt className="text-mute">{t.shop.cart.delivery}</dt>
              <dd>{formatAed(order.deliveryFils, locale)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 font-display text-xl font-semibold">
              <dt>{copy.total}</dt>
              <dd>{formatAed(order.totalFils, locale)}</dd>
            </div>
          </dl>
          <p className="mt-5 rounded-2xl bg-paper p-4 text-sm text-ink-2">{copy.pay[order.payment]}</p>
          <p className="mt-4 text-sm text-mute">
            {order.fulfilment === "pickup"
              ? copy.pickup
              : `${copy.deliverTo}: ${[emirate ? pick(locale, emirate.en, emirate.ar) : null, order.address].filter(Boolean).join(" · ")}`}
          </p>
          <LinkButton href={`/${locale}/farm/${farm.slug}`} variant="outline" className="mt-6 w-full">
            {copy.backToFarm}
          </LinkButton>
        </aside>
      </div>
    </div>
  );
}
