import { ScanLine } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import type { FarmCard } from "@/lib/db/queries/farms";
import { fill, pick, type Dictionary, type Locale } from "@/lib/i18n";
import { formatAed } from "@/lib/utils/money";

/**
 * The card that stands on the stall table, and the phone that scanned it.
 * The code is the farm's real one: scanning this screen opens the farm.
 */
export function ScanDemo({ farm, locale, t }: { farm: FarmCard; locale: Locale; t: Dictionary }) {
  const copy = t.home.scan;
  const name = pick(locale, farm.nameEn, farm.nameAr);
  return (
    <div className="mx-auto w-full max-w-sm">
      <div className="relative pb-24 pe-10">
        {/* The table card ------------------------------------------------------- */}
        <div className="-rotate-3 rounded-[2rem] border border-line bg-card p-6 pb-10 text-center shadow-lift">
          <p className="eyebrow">{copy.stall}</p>
          <p lang="ar" dir="rtl" className="mt-3 font-display text-2xl font-semibold text-ink">
            {farm.nameAr}
          </p>
          <p className="text-sm text-mute" dir="ltr">
            {farm.nameEn}
          </p>
          <Chip tone="sun" className="mt-4">
            <ScanLine aria-hidden="true" className="h-3.5 w-3.5" />
            {copy.phoneHint}
          </Chip>
          {/* eslint-disable-next-line @next/next/no-img-element -- an SVG drawn on the server for this farm */}
          <img
            src={`/api/qr/${farm.stallCode}`}
            alt={fill(copy.realNote, { farm: name })}
            width={200}
            height={200}
            loading="lazy"
            className="mx-auto mt-4 h-44 w-44 rounded-2xl border border-line bg-white p-1"
          />
        </div>

        {/* The phone that scanned it ---------------------------------------------- */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 end-0 w-[46%] rotate-6 overflow-hidden rounded-[1.7rem] border-[5px] border-ink bg-paper shadow-lift"
        >
          <div
            className="flex h-20 items-end p-3"
            style={{ background: "linear-gradient(180deg, #4a3a63 0%, #b65a42 55%, #f0a35a 100%)" }}
          >
            <p className="font-display text-[0.8rem] font-semibold leading-tight text-white">{name}</p>
          </div>
          <ul className="space-y-2 p-3">
            {farm.topProducts.slice(0, 3).map((product) => (
              <li key={product.id} className="flex items-center gap-2">
                <span
                  className="h-6 w-6 shrink-0 rounded-lg"
                  style={{ background: "radial-gradient(circle at 32% 28%, #c98a3c 0%, #8a4a1c 55%, #4f2710 100%)" }}
                />
                <span className="min-w-0 flex-1 truncate text-[0.62rem] font-medium text-ink">
                  {pick(locale, product.nameEn, product.nameAr)}
                </span>
              </li>
            ))}
          </ul>
          {farm.fromFils !== null ? (
            <p className="mx-3 mb-3 rounded-full bg-ink py-1.5 text-center text-[0.6rem] font-medium text-paper">
              {fill(t.shop.farms.from, { price: formatAed(farm.fromFils, locale) })}
            </p>
          ) : null}
        </div>
      </div>
      <p className="mt-6 text-center text-xs leading-relaxed text-mute">{fill(copy.realNote, { farm: name })}</p>
    </div>
  );
}
