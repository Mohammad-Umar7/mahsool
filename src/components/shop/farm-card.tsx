import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import type { FarmCard as FarmCardData } from "@/lib/db/queries/farms";
import { getVillage } from "@/lib/domain/liwa";
import { fill, pick, type Dictionary, type Locale } from "@/lib/i18n";
import { formatAed } from "@/lib/utils/money";
import { ProductArt } from "./product-art";

export function FarmCard({ farm, locale, t }: { farm: FarmCardData; locale: Locale; t: Dictionary }) {
  const copy = t.shop.farms;
  const village = getVillage(farm.village);
  const lead = farm.topProducts.find((product) => product.kind === "dates") ?? farm.topProducts[0];
  return (
    <Link
      href={`/${locale}/farm/${farm.slug}`}
      className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-soft transition-[transform,box-shadow] duration-500 hover:-translate-y-1 hover:shadow-lift"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        {lead ? (
          <ProductArt
            id={lead.id}
            kind={lead.kind}
            variety={lead.variety}
            className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.05]"
          />
        ) : (
          <div className="h-full w-full bg-paper-2" />
        )}
        <div className="absolute inset-x-3 top-3 flex flex-wrap gap-2">
          <Chip tone="dark">{village ? pick(locale, village.nameEn, village.nameAr) : farm.village}</Chip>
          {farm.isDemo ? <Chip tone="glass" className="!bg-ink/40">{t.common.demo.chip}</Chip> : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="display-md">{pick(locale, farm.nameEn, farm.nameAr)}</h3>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-paper transition-transform duration-300 group-hover:rotate-45 rtl:-scale-x-100">
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2 text-[0.95rem] leading-relaxed text-mute">{pick(locale, farm.taglineEn, farm.taglineAr)}</p>
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-6 text-sm text-ink-2">
          {farm.fromFils !== null ? <span className="font-medium">{fill(copy.from, { price: formatAed(farm.fromFils, locale) })}</span> : null}
          <span className="text-mute">{fill(copy.products, { n: farm.productCount })}</span>
        </div>
      </div>
    </Link>
  );
}
