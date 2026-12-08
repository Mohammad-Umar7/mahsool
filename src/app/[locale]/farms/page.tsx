import type { Metadata } from "next";
import { FarmCard } from "@/components/shop/farm-card";
import { LiwaMap } from "@/components/shop/liwa-map";
import { Reveal } from "@/components/ui/reveal";
import { getDb } from "@/lib/db/client";
import { listFarms } from "@/lib/db/queries/farms";
import { farmCardPicture, showsFarmPhoto } from "@/lib/domain/pictures";
import { getDictionary, resolveLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = getDictionary(resolveLocale((await params).locale));
  return { title: t.shop.farms.title, description: t.shop.farms.body };
}

export default async function FarmsPage({ params }: { params: Params }) {
  const locale = resolveLocale((await params).locale);
  const t = getDictionary(locale);
  const copy = t.shop.farms;
  const farms = await listFarms(await getDb());

  return (
    <div className="shell pb-24 pt-32 md:pt-40">
      <Reveal>
        <p className="eyebrow">{copy.eyebrow}</p>
        <h1 className="display-lg mt-4 max-w-[16ch]">{copy.title}</h1>
        <p className="lede mt-5 max-w-2xl">{copy.body}</p>
      </Reveal>

      <Reveal delay={0.15} className="mt-12">
        <LiwaMap farms={farms} locale={locale} note={copy.mapNote} />
      </Reveal>

      {farms.length === 0 ? (
        <p className="mt-12 rounded-3xl border border-dashed border-line p-10 text-mute">{copy.empty}</p>
      ) : (
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {farms.map((farm, index) => (
            <Reveal key={farm.id} delay={index * 0.08} className="h-full">
              <FarmCard farm={farm} locale={locale} t={t} />
            </Reveal>
          ))}
        </div>
      )}
      {farms.length > 0 ? (
        <p className="mt-8 text-sm text-mute">
          {farms.some((farm) => farm.isDemo) ? `${t.common.demo.long} ` : null}
          {showsFarmPhoto(farms.map(farmCardPicture)) ? t.common.pictures.noteMixed : t.common.pictures.note}
        </p>
      ) : null}
    </div>
  );
}
