import type { Metadata } from "next";
import { HostDashboard, type HostView } from "@/components/host/host-dashboard";
import { HostLogin } from "@/components/host/host-login";
import { listRuns } from "@/lib/agents/trace";
import { getDb } from "@/lib/db/client";
import { hostOverview } from "@/lib/db/queries/host";
import { getVillage } from "@/lib/domain/liwa";
import { hostEnabled, isHost } from "@/lib/host/session";
import { getDictionary, pick, resolveLocale } from "@/lib/i18n";
import { siteOrigin } from "@/lib/site";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = getDictionary(resolveLocale((await params).locale));
  return { title: t.ops.host.title, robots: { index: false, follow: false } };
}

export default async function HostPage({ params }: { params: Params }) {
  const locale = resolveLocale((await params).locale);
  const copy = getDictionary(locale).ops.host;
  const open = hostEnabled();
  const signedIn = open && (await isHost());

  if (!signedIn) {
    return (
      <div className="shell pb-24 pt-32 md:pt-40">
        <p className="eyebrow text-center">{copy.eyebrow}</p>
        <h1 className="display-md mx-auto mt-4 max-w-[18ch] text-center">{copy.title}</h1>
        {open ? (
          <HostLogin />
        ) : (
          <p className="mx-auto mt-8 max-w-md rounded-3xl border border-dashed border-line p-6 text-center leading-relaxed text-mute">{copy.locked}</p>
        )}
      </div>
    );
  }

  const db = await getDb();
  const [overview, runs, origin] = await Promise.all([hostOverview(db), listRuns(db, { limit: 30, full: true }), siteOrigin()]);

  // Only what the page shows crosses to the browser: no phone numbers, no stories.
  const view: HostView = {
    farms: overview.farms.map(({ farm, ...numbers }) => {
      const village = getVillage(farm.village);
      return {
        id: farm.id,
        slug: farm.slug,
        nameEn: farm.nameEn,
        nameAr: farm.nameAr,
        village: village ? pick(locale, village.nameEn, village.nameAr) : farm.village,
        farmerName: farm.farmerName,
        isDemo: farm.isDemo,
        voiceToken: farm.voiceToken,
        stallCode: farm.stallCode,
        ...numbers,
      };
    }),
    totals: overview.totals,
    sources: overview.sources,
  };

  return (
    <div className="shell pb-24 pt-32 md:pt-40">
      <p className="eyebrow">{copy.eyebrow}</p>
      <h1 className="display-lg mt-4 max-w-[20ch]">{copy.heading}</h1>
      <div className="mt-12">
        <HostDashboard view={view} runs={runs} origin={origin} />
      </div>
    </div>
  );
}
