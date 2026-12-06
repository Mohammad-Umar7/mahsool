"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { RunFeed } from "@/components/ops/run-feed";
import type { PublicRun } from "@/lib/agents/trace";
import { formatAed } from "@/lib/utils/money";
import { AddFarm } from "./add-farm";
import { FarmRow, type HostFarmView } from "./farm-row";
import { HostActions } from "./host-actions";

export type HostView = {
  farms: HostFarmView[];
  totals: {
    realFarms: number;
    realOrders: number;
    revenueFils: number;
    followers: number;
    visits: number;
    runs24h: number;
    waitingEvents: number;
  };
  sources: Array<{ source: string; orders: number }>;
};

/** Everything the team running the pilot needs on one page. */
export function HostDashboard({ view, runs, origin }: { view: HostView; runs: PublicRun[]; origin: string }) {
  const { locale, t } = useI18n();
  const copy = t.ops.host;
  const router = useRouter();
  const [fresh, setFresh] = useState<string | null>(null);

  const tiles: Array<{ label: string; value: string; strong?: boolean }> = [
    { label: copy.totals.realFarms, value: String(view.totals.realFarms), strong: true },
    { label: copy.totals.realOrders, value: String(view.totals.realOrders), strong: true },
    { label: copy.totals.revenue, value: formatAed(view.totals.revenueFils, locale), strong: true },
    { label: copy.totals.followers, value: String(view.totals.followers) },
    { label: copy.totals.visits, value: String(view.totals.visits) },
    { label: copy.totals.runs, value: String(view.totals.runs24h) },
    { label: copy.totals.waiting, value: String(view.totals.waitingEvents) },
  ];
  const mostOrders = Math.max(1, ...view.sources.map((source) => source.orders));

  return (
    <div className="space-y-14">
      {/* The numbers that count for the pilot ---------------------------------- */}
      <section>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
          {tiles.map((tile) => (
            <div key={tile.label} className={`rounded-3xl border p-5 ${tile.strong ? "border-oasis-950 bg-oasis-950 text-white" : "border-line bg-card"}`}>
              <dt className={`text-[0.8rem] leading-snug ${tile.strong ? "text-white/60" : "text-mute"}`}>{tile.label}</dt>
              <dd className="mt-3 font-display text-2xl font-semibold tabular-nums">{tile.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-mute">{copy.demoNote}</p>
      </section>

      {/* Where the real orders came from --------------------------------------- */}
      <section className="rounded-3xl border border-line bg-card p-6 md:p-8">
        <h3 className="font-display text-xl font-semibold text-ink">{copy.sources}</h3>
        {view.sources.length === 0 ? (
          <p className="mt-3 text-mute">{copy.noSources}</p>
        ) : (
          <ul className="mt-5 space-y-3">
            {view.sources.map((source) => (
              <li key={source.source} className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-3 text-sm">
                <span className="font-mono text-ink-2" dir="ltr">
                  {source.source}
                </span>
                <span className="h-2.5 overflow-hidden rounded-full bg-ink/[0.06]">
                  <span className="block h-full rounded-full bg-palm-600" style={{ width: `${(source.orders / mostOrders) * 100}%` }} />
                </span>
                <span className="text-end font-medium tabular-nums text-ink">{source.orders}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* The farms -------------------------------------------------------------- */}
      <section>
        <h3 className="font-display text-xl font-semibold text-ink">{copy.farms.title}</h3>
        <p className="mt-2 flex max-w-2xl items-start gap-2 text-sm leading-relaxed text-dune-700">
          <ShieldAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          {copy.farms.deskWarning}
        </p>
        <ul className="mt-5 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card">
          {view.farms.map((farm) => (
            <FarmRow key={farm.id} farm={farm} origin={origin} fresh={farm.slug === fresh} />
          ))}
        </ul>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <AddFarm
          onCreated={(slug) => {
            setFresh(slug);
            router.refresh();
          }}
        />
        <HostActions onChanged={() => router.refresh()} />
      </section>

      {/* Full traces ------------------------------------------------------------ */}
      <section>
        <h3 className="font-display text-xl font-semibold text-ink">{copy.traces}</h3>
        <p className="mt-2 text-sm text-mute">{copy.tracesNote}</p>
        <div className="mt-6 max-w-4xl">
          <RunFeed initial={runs} />
        </div>
      </section>
    </div>
  );
}
