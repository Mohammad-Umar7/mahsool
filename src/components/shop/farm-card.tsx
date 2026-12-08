import Link from "next/link";
import { ArrowUpRight, Camera } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import type { FarmCard as FarmCardData } from "@/lib/db/queries/farms";
import { getVillage } from "@/lib/domain/liwa";
import { farmCardPicture, leadProduct } from "@/lib/domain/pictures";
import { fill, pick, type Dictionary, type Locale } from "@/lib/i18n";
import { formatAed } from "@/lib/utils/money";
import { FarmPhoto } from "./farm-photo";
import { Picture } from "./picture";
import { ProductArt } from "./product-art";

export function FarmCard({ farm, locale, t }: { farm: FarmCardData; locale: Locale; t: Dictionary }) {
  const copy = t.shop.farms;
  const village = getVillage(farm.village);
  const lead = leadProduct(farm.topProducts);
  const farmName = pick(locale, farm.nameEn, farm.nameAr);
  // The farmer's own photo first. A demo farm has a scene; any other farm shows what it sells.
  const cover = farmCardPicture(farm);
  const sizes = "(min-width: 1024px) 28vw, (min-width: 768px) 50vw, 100vw";
  const zoom = "transition-transform duration-700 ease-out group-hover:scale-[1.05]";
  return (
    <Link
      href={`/${locale}/farm/${farm.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-soft transition-[transform,box-shadow] duration-500 hover:-translate-y-1 hover:shadow-lift"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        {cover ? (
          <>
            {cover.type === "photo" ? (
              <FarmPhoto photoId={cover.photoId} alt={`${t.common.pictures.photoAlt}: ${farmName}`} sizes={sizes} className={zoom} />
            ) : (
              <Picture pictureKey={cover.key} alt={`${t.common.pictures.alt}: ${farmName}`} sizes={sizes} className={zoom} />
            )}
            {/* Keeps the chips readable on a bright picture. */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/35 to-transparent" />
          </>
        ) : lead ? (
          <ProductArt id={lead.id} kind={lead.kind} variety={lead.variety} className={`h-full w-full ${zoom}`} />
        ) : (
          <div className="h-full w-full bg-paper-2" />
        )}
        <div className="absolute inset-x-3 top-3 flex flex-wrap gap-2">
          <Chip tone="dark">{village ? pick(locale, village.nameEn, village.nameAr) : farm.village}</Chip>
          {farm.isDemo ? <Chip tone="glass" className="!bg-ink/40">{t.common.demo.chip}</Chip> : null}
        </div>
        {cover?.type === "photo" ? (
          <Chip tone="glass" className="absolute bottom-3 start-3 !bg-ink/50">
            <Camera aria-hidden="true" className="h-3 w-3" />
            {t.common.pictures.farmPhoto}
          </Chip>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="display-md">{farmName}</h3>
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
