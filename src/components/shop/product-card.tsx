"use client";

import { Camera, Check, Plus } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Chip } from "@/components/ui/chip";
import { useCart, useCartHydrated } from "@/lib/cart/store";
import { STAGE_LABELS, type DateStage } from "@/lib/domain/dates";
import { fill, pick } from "@/lib/i18n";
import { cn } from "@/lib/utils/cn";
import { productPicture } from "@/lib/domain/pictures";
import type { PriceStanding } from "@/lib/domain/price-guide";
import { formatAed } from "@/lib/utils/money";
import { FarmPhoto } from "./farm-photo";
import { Picture } from "./picture";
import { ProductArt } from "./product-art";

export type ShopProduct = {
  id: string;
  kind: "dates" | "syrup" | "honey" | "craft" | "sweet" | "other";
  variety: string | null;
  stage: DateStage | null;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  unitEn: string;
  unitAr: string;
  priceFils: number;
  stock: number;
  byAgent: boolean;
  /** The farmer's own photo of it, when he added one. */
  photoId: string | null;
  /** Where its price per kilo sits among other farms' prices for the same date. */
  guide?: ProductPriceGuide | null;
};

export type ProductPriceGuide = {
  perKgFils: number;
  minFilsPerKg: number;
  maxFilsPerKg: number;
  farms: number;
  standing: PriceStanding;
  /** True when the range comes from demo farms. */
  demo: boolean;
};

export type ShopFarm = { id: string; slug: string; nameEn: string; nameAr: string; deliveryFils: number; isDemo: boolean };

export function ProductCard({ product, farm }: { product: ShopProduct; farm: ShopFarm }) {
  const { t, locale } = useI18n();
  const copy = t.shop.farm;
  const hydrated = useCartHydrated();
  const inCart = useCart((state) => state.lines.find((line) => line.productId === product.id)?.qty ?? 0);
  const add = useCart((state) => state.add);
  const qty = hydrated ? inCart : 0;
  const soldOut = product.stock <= 0;
  const full = qty >= product.stock;
  const name = pick(locale, product.nameEn, product.nameAr);
  const picture = productPicture(product);
  const sizes = "(min-width: 1024px) 28vw, (min-width: 640px) 50vw, 100vw";
  const pictureClass = cn(
    "transition-transform duration-700 ease-out group-hover:scale-[1.04]",
    soldOut ? "opacity-50 grayscale" : "",
  );

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-soft transition-[transform,box-shadow] duration-500 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative aspect-[4/3] overflow-hidden">
        {picture ? (
          <>
            {picture.type === "photo" ? (
              <FarmPhoto photoId={picture.photoId} alt={`${t.common.pictures.photoAlt}: ${name}`} sizes={sizes} className={pictureClass} />
            ) : (
              <Picture pictureKey={picture.key} alt={`${t.common.pictures.alt}: ${name}`} sizes={sizes} className={pictureClass} />
            )}
            {/* Keeps the chips readable on a bright picture. */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/30 to-transparent" />
          </>
        ) : (
          <ProductArt id={product.id} kind={product.kind} variety={product.variety} className={cn("h-full w-full", pictureClass)} />
        )}
        <div className="absolute inset-x-3 top-3 flex flex-wrap gap-2">
          {product.stage ? <Chip tone="dark">{pick(locale, STAGE_LABELS[product.stage].en, STAGE_LABELS[product.stage].ar)}</Chip> : null}
          {!soldOut && product.stock <= 8 ? <Chip tone="sun">{fill(copy.left, { n: product.stock })}</Chip> : null}
        </div>
        {picture?.type === "photo" ? (
          // Says which pictures are the farm's own, so the rest can honestly be called illustrations.
          <Chip tone="glass" className="absolute bottom-3 start-3 !bg-ink/50">
            <Camera aria-hidden="true" className="h-3 w-3" />
            {t.common.pictures.farmPhoto}
          </Chip>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-xl font-semibold leading-snug">{name}</h3>
        <p className="mt-1.5 line-clamp-2 min-h-[2.75rem] text-sm leading-relaxed text-mute">
          {pick(locale, product.descriptionEn, product.descriptionAr)}
        </p>
        <p className="mt-3 text-xs text-mute">{product.byAgent ? copy.listedByAgent : copy.listedByFarmer}</p>

        {product.guide ? <PriceGuideNote guide={product.guide} /> : null}

        <div className="mt-5 flex items-end justify-between gap-3">
          <div>
            <p className="whitespace-nowrap font-display text-2xl font-semibold tracking-tight">{formatAed(product.priceFils, locale)}</p>
            <p className="text-sm text-mute">{pick(locale, product.unitEn, product.unitAr)}</p>
          </div>
          <button
            type="button"
            disabled={soldOut || full}
            onClick={() =>
              add({
                productId: product.id,
                farmId: farm.id,
                farmSlug: farm.slug,
                farmNameEn: farm.nameEn,
                farmNameAr: farm.nameAr,
                farmDeliveryFils: farm.deliveryFils,
                farmIsDemo: farm.isDemo,
                nameEn: product.nameEn,
                nameAr: product.nameAr,
                unitEn: product.unitEn,
                unitAr: product.unitAr,
                priceFils: product.priceFils,
                maxQty: product.stock,
              })
            }
            aria-label={`${copy.add}: ${name}`}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition active:scale-[0.97]",
              soldOut
                ? "bg-ink/[0.06] text-mute"
                : qty > 0
                  ? "bg-palm-600 text-white hover:bg-palm-500"
                  : "bg-ink text-paper hover:bg-oasis-800",
              full && !soldOut ? "opacity-70" : "",
            )}
          >
            {soldOut ? (
              copy.soldOut
            ) : qty > 0 ? (
              <>
                <Check aria-hidden="true" className="h-4 w-4" />
                {copy.added} · {qty}
              </>
            ) : (
              <>
                <Plus aria-hidden="true" className="h-4 w-4" />
                {copy.add}
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

/** The price guide under a date listing: its price per kilo against the range on Mahsool. */
function PriceGuideNote({ guide }: { guide: ProductPriceGuide }) {
  const { t, locale } = useI18n();
  const copy = t.shop.farm;
  return (
    <div className="mt-4 rounded-2xl bg-ink/[0.04] p-3 text-sm leading-relaxed">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium text-ink">{fill(copy.perKg, { price: formatAed(guide.perKgFils, locale) })}</span>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-xs font-medium",
            guide.standing === "high" ? "bg-sun-100 text-ink" : "bg-palm-600/10 text-palm-600",
          )}
        >
          {copy.standing[guide.standing]}
        </span>
      </p>
      <p className="mt-1 text-mute">
        {fill(copy.guide, {
          min: formatAed(guide.minFilsPerKg, locale),
          max: formatAed(guide.maxFilsPerKg, locale),
          n: guide.farms,
        })}{" "}
        {guide.demo ? copy.guideDemo : null}
      </p>
    </div>
  );
}
