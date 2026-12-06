"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, ExternalLink, MessageCircleQuestion, Mic, QrCode } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Chip } from "@/components/ui/chip";
import { fill, pick } from "@/lib/i18n";
import { formatAed } from "@/lib/utils/money";

export type HostFarmView = {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  village: string;
  farmerName: string;
  isDemo: boolean;
  voiceToken: string;
  stallCode: string;
  listings: number;
  liveListings: number;
  orders: number;
  openOrders: number;
  revenueFils: number;
  followers: number;
  pendingApprovals: number;
};

/** One farm as the host sees it: how it is doing, and the two things to hand the farmer. */
export function FarmRow({ farm, origin, fresh }: { farm: HostFarmView; origin: string; fresh?: boolean }) {
  const { locale, t } = useI18n();
  const copy = t.ops.host.farms;
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const deskPath = `/ar/voice/${farm.voiceToken}`;

  async function copyDesk() {
    try {
      await navigator.clipboard.writeText(`${origin}${deskPath}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  const action =
    "inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-medium text-ink-2 transition hover:border-ink/30 hover:text-ink";

  return (
    <li className={`px-5 py-5 transition-colors ${fresh ? "bg-palm-100/50" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-display text-lg font-semibold text-ink">{pick(locale, farm.nameEn, farm.nameAr)}</span>
            {farm.isDemo ? <Chip tone="dune">{copy.demo}</Chip> : null}
            {farm.pendingApprovals > 0 ? (
              <Chip tone="sun">
                <MessageCircleQuestion aria-hidden="true" className="h-3 w-3" />
                {fill(copy.asks, { n: farm.pendingApprovals })}
              </Chip>
            ) : null}
          </p>
          <p className="mt-1 text-sm text-mute">
            {farm.farmerName} · {farm.village}
          </p>
        </div>
        <p className="font-display text-lg font-semibold tabular-nums text-ink">{formatAed(farm.revenueFils, locale)}</p>
      </div>

      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">
        <span>{fill(copy.live, { live: farm.liveListings, all: farm.listings })}</span>
        <span>{fill(copy.orders, { n: farm.orders, open: farm.openOrders })}</span>
        <span>{fill(copy.followers, { n: farm.followers })}</span>
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link href={`/${locale}/farm/${farm.slug}`} className={action}>
          <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          {copy.page}
        </Link>
        <Link href={deskPath} className={action}>
          <Mic aria-hidden="true" className="h-3.5 w-3.5" />
          {copy.desk}
        </Link>
        <button type="button" onClick={copyDesk} className={action}>
          {copied ? <Check aria-hidden="true" className="h-3.5 w-3.5 text-palm-600" /> : <Copy aria-hidden="true" className="h-3.5 w-3.5" />}
          {copied ? copy.copied : copy.copyDesk}
        </button>
        <button type="button" onClick={() => setShowQr((open) => !open)} aria-expanded={showQr} className={action}>
          <QrCode aria-hidden="true" className="h-3.5 w-3.5" />
          {copy.qr}
        </button>
      </div>

      {showQr ? (
        <div className="mt-4 flex flex-wrap items-center gap-5 rounded-2xl bg-paper p-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- an SVG made on the server for this farm */}
          <img src={`/api/qr/${farm.stallCode}`} alt={copy.qr} width={148} height={148} className="rounded-xl border border-line bg-white" />
          <div className="min-w-0 text-sm">
            <p className="font-mono text-ink" dir="ltr">
              {origin}/ar/s/{farm.stallCode}
            </p>
            <a href={`/api/qr/${farm.stallCode}`} target="_blank" rel="noreferrer" className="mt-2 inline-block font-medium text-palm-700 underline underline-offset-4">
              SVG
            </a>
          </div>
        </div>
      ) : null}
    </li>
  );
}
