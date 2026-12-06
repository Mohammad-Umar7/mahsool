"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useHref, useI18n } from "@/components/i18n-provider";
import { LinkButton } from "@/components/ui/button";
import { cartSubtotalFils, useCart, useCartHydrated } from "@/lib/cart/store";
import { fill, pick } from "@/lib/i18n";
import { formatAed } from "@/lib/utils/money";

export function CartView() {
  const { t, locale } = useI18n();
  const href = useHref();
  const copy = t.shop.cart;
  const hydrated = useCartHydrated();
  const lines = useCart((state) => state.lines);
  const setQty = useCart((state) => state.setQty);
  const remove = useCart((state) => state.remove);

  if (!hydrated) return <div className="h-64 animate-pulse rounded-3xl bg-ink/[0.04]" aria-hidden="true" />;

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-start gap-6 rounded-3xl border border-line bg-card p-10">
        <ShoppingBag aria-hidden="true" className="h-10 w-10 text-mute" />
        <p className="display-md">{copy.empty}</p>
        <LinkButton href={href("/farms")} variant="primary" size="lg" arrow>
          {copy.emptyCta}
        </LinkButton>
      </div>
    );
  }

  const first = lines[0]!;
  const subtotal = cartSubtotalFils(lines);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div>
        <p className="mb-4 text-sm text-mute">
          <Link href={href(`/farm/${first.farmSlug}`)} className="font-medium text-ink underline-offset-4 hover:underline">
            {fill(copy.from, { farm: pick(locale, first.farmNameEn, first.farmNameAr) })}
          </Link>
          <span className="mx-2">·</span>
          {copy.oneFarm}
        </p>
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card">
          {lines.map((line) => (
            <li key={line.productId} className="flex flex-wrap items-center gap-4 p-5">
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-semibold leading-snug">{pick(locale, line.nameEn, line.nameAr)}</p>
                <p className="text-sm text-mute">
                  {formatAed(line.priceFils, locale)} · {pick(locale, line.unitEn, line.unitAr)}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-full border border-line p-1" role="group" aria-label={copy.qty}>
                <button
                  type="button"
                  onClick={() => setQty(line.productId, line.qty - 1)}
                  aria-label="−"
                  className="grid h-9 w-9 place-items-center rounded-full transition hover:bg-ink/[0.06]"
                >
                  <Minus aria-hidden="true" className="h-4 w-4" />
                </button>
                <span className="w-8 text-center font-mono text-sm" aria-live="polite">
                  {line.qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty(line.productId, line.qty + 1)}
                  disabled={line.qty >= line.maxQty}
                  aria-label="+"
                  className="grid h-9 w-9 place-items-center rounded-full transition hover:bg-ink/[0.06] disabled:opacity-30"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
              <p className="w-24 text-end font-display text-lg font-semibold">{formatAed(line.priceFils * line.qty, locale)}</p>
              <button
                type="button"
                onClick={() => remove(line.productId)}
                aria-label={`${copy.remove}: ${pick(locale, line.nameEn, line.nameAr)}`}
                className="grid h-9 w-9 place-items-center rounded-full text-mute transition hover:bg-danger/10 hover:text-danger"
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <aside className="h-fit rounded-3xl border border-line bg-card p-6 lg:sticky lg:top-24">
        <dl className="space-y-3 text-[0.95rem]">
          <div className="flex justify-between">
            <dt className="text-mute">{copy.subtotal}</dt>
            <dd className="font-medium">{formatAed(subtotal, locale)}</dd>
          </div>
        </dl>
        <p className="mt-3 text-sm text-mute">{copy.deliveryNote}</p>
        <LinkButton href={href("/checkout")} variant="sun" size="lg" arrow className="mt-6 w-full">
          {copy.checkout}
        </LinkButton>
        <Link
          href={href(`/farm/${first.farmSlug}#shop`)}
          className="mt-4 block text-center text-sm text-mute underline-offset-4 hover:text-ink hover:underline"
        >
          {copy.keepShopping}
        </Link>
      </aside>
    </div>
  );
}
