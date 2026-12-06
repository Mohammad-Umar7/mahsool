import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Chip } from "@/components/ui/chip";
import { getDb } from "@/lib/db/client";
import { getFarmBySlug } from "@/lib/db/queries/farms";
import { getVillage } from "@/lib/domain/liwa";
import { getDictionary, pick, resolveLocale } from "@/lib/i18n";
import { qrMatrix } from "@/lib/qr/matrix";
import { siteOrigin } from "@/lib/site";
import { FarmExperience } from "@/three/FarmExperience";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = resolveLocale(raw);
  const page = await getFarmBySlug(await getDb(), slug);
  if (!page) return {};
  return {
    title: pick(locale, page.farm.nameEn, page.farm.nameAr),
    description: pick(locale, page.farm.taglineEn, page.farm.taglineAr),
  };
}

export default async function FarmPage({ params }: { params: Params }) {
  const { locale: raw, slug } = await params;
  const locale = resolveLocale(raw);
  const t = getDictionary(locale);
  const page = await getFarmBySlug(await getDb(), slug);
  if (!page) notFound();

  const { farm, products } = page;
  const village = getVillage(farm.village);
  const villageName = village ? pick(locale, village.nameEn, village.nameAr) : farm.village;
  const dates = products.filter((product) => product.kind === "dates" && product.variety);
  const varieties = [...new Set(dates.map((product) => product.variety!))];
  const stallUrl = `${await siteOrigin()}/${locale}/s/${farm.stallCode}`;

  return (
    <>
      <FarmExperience
        farm={{
          id: farm.id,
          slug: farm.slug,
          nameEn: farm.nameEn,
          nameAr: farm.nameAr,
          village: villageName,
          offersVisits: farm.offersVisits,
        }}
        products={dates.map((product) => ({
          id: product.id,
          variety: product.variety,
          nameEn: product.nameEn,
          nameAr: product.nameAr,
          unitEn: product.unitEn,
          unitAr: product.unitAr,
          priceFils: product.priceFils,
          stock: product.stock,
        }))}
        scene={{
          seed: farm.sceneSeed,
          varieties: varieties.length > 0 ? varieties : ["khalas"],
          nameAr: farm.nameAr,
          nameEn: farm.nameEn,
          qr: qrMatrix(stallUrl),
          qrCaption: "mahsool",
          time: 0.74,
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="glass">{villageName} · {pick(locale, "Liwa", "ليوا")}</Chip>
          {farm.isDemo ? <Chip tone="glass" dot>{t.common.demo.chip}</Chip> : null}
        </div>
        <h1 className="display-xl mt-5 max-w-[14ch] text-white">{pick(locale, farm.nameEn, farm.nameAr)}</h1>
        <p className="lede mt-5 max-w-xl !text-white/80">{pick(locale, farm.taglineEn, farm.taglineAr)}</p>
      </FarmExperience>

      <section id="shop" className="shell py-24">
        <p className="eyebrow">{pick(locale, "The shop", "المتجر")}</p>
      </section>
    </>
  );
}
