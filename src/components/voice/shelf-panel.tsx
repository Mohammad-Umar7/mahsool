"use client";

import { BellRing, Sparkles } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Chip } from "@/components/ui/chip";
import type { DeskListing } from "@/lib/agents/desk";
import { fill, pick } from "@/lib/i18n";
import { formatAed } from "@/lib/utils/money";

const TONE = { live: "palm", draft: "sun", paused: "neutral" } as const;

/** What is on the farm's shelf right now: the same listings visitors see, plus drafts. */
export function ShelfPanel({ listings, followers }: { listings: DeskListing[]; followers: number }) {
  const { t, locale } = useI18n();
  const copy = t.voice.shelf;
  return (
    <div className="grid gap-4">
      {followers > 0 ? (
        <p className="flex items-center gap-3 rounded-2xl bg-sun-100 px-4 py-3.5 text-[0.95rem] font-medium text-ink">
          <BellRing aria-hidden="true" className="h-5 w-5 shrink-0 text-sun-600" />
          {fill(copy.followers, { n: followers })}
        </p>
      ) : null}
      {listings.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line p-8 text-center leading-relaxed text-mute">{copy.empty}</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card">
          {listings.map((listing) => (
            <li key={listing.id} className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-display text-[1.05rem] font-medium text-ink">
                  <span className="truncate">{pick(locale, listing.nameEn, listing.nameAr)}</span>
                  {listing.byAgent ? (
                    <Sparkles aria-label={copy.byAgent} className="h-4 w-4 shrink-0 text-sun-600" />
                  ) : null}
                </p>
                <p className="mt-0.5 text-sm text-mute">
                  {pick(locale, listing.unitEn, listing.unitAr)} ·{" "}
                  {listing.stock > 0 ? fill(copy.stock, { n: listing.stock }) : copy.soldOut}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-display text-lg font-semibold">{formatAed(listing.priceFils, locale)}</span>
                <Chip tone={TONE[listing.status]} dot>
                  {copy.status[listing.status]}
                </Chip>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
