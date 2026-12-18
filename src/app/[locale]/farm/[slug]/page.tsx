import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QrCode, Sprout } from "lucide-react";
import { Concierge } from "@/components/shop/concierge";
import { FollowForm } from "@/components/shop/follow-form";
import { ProductCard, type ShopProduct } from "@/components/shop/product-card";
import { StallSource } from "@/components/shop/stall-source";
import { VisitForm } from "@/components/shop/visit-form";
import { Chip } from "@/components/ui/chip";
import { Reveal } from "@/components/ui/reveal";
import { agentsOnline } from "@/lib/agents/model";
import { getDb } from "@/lib/db/client";
import { getFarmBySlug, listPriceGuideListings } from "@/lib/db/queries/farms";
import { bookableDays, MAX_PARTY, takenSlots } from "@/lib/db/queries/visits";
import { getVariety, STAGE_LABELS } from "@/lib/domain/dates";
import { buildPriceGuide, filsPerKg, priceStanding } from "@/lib/domain/price-guide";
import { getVillage } from "@/lib/domain/liwa";
import { fill, getDictionary, pick, resolveLocale } from "@/lib/i18n";
import { qrMatrix } from "@/lib/qr/matrix";
import { siteOrigin } from "@/lib/site";
import { formatAed } from "@/lib/utils/money";
import { FarmExperience } from "@/three/FarmExperience";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string }>;
type Search = Promise<{ from?: string }>;

const KIND_ORDER = ["dates", "syrup", "honey", "sweet", "craft", "other"] as const;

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

export default async function FarmPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { locale: raw, slug } = await params;
  const { from } = await searchParams;
  const locale = resolveLocale(raw);
  const t = getDictionary(locale);
  const copy = t.shop.farm;
  const db = await getDb();
  const page = await getFarmBySlug(db, slug);
  if (!page) notFound();

  const { farm, products, harvest } = page;
  const farmName = pick(locale, farm.nameEn, farm.nameAr);
  const village = getVillage(farm.village);
  const villageName = village ? pick(locale, village.nameEn, village.nameAr) : farm.village;
  const dates = products.filter((product) => product.kind === "dates" && product.variety);
  const varieties = [...new Set(dates.map((product) => product.variety!))];
  const stallUrl = `${await siteOrigin()}/${locale}/s/${farm.stallCode}`;
  const taken = farm.offersVisits ? await takenSlots(db, farm.id) : [];
  const fromStall = from === "stall";
  const priceGuide = buildPriceGuide(await listPriceGuideListings(db), { demo: farm.isDemo });
  const guideFor = (product: (typeof products)[number]) => {
    const range = product.variety ? priceGuide.get(product.variety) : undefined;
    if (!range || !product.weightGrams || product.weightGrams <= 0) return null;
    const perKgFils = filsPerKg(product.priceFils, product.weightGrams);
    return { ...range, perKgFils, standing: priceStanding(perKgFils, range), demo: farm.isDemo };
  };

  const shopFarm = {
    id: farm.id,
    slug: farm.slug,
    nameEn: farm.nameEn,
    nameAr: farm.nameAr,
    deliveryFils: farm.deliveryFils,
    isDemo: farm.isDemo,
  };
  const groups = KIND_ORDER.map((kind) => ({
    kind,
    items: products
      .filter((product) => product.kind === kind)
      .map(
        (product): ShopProduct => ({
          id: product.id,
          kind: product.kind,
          variety: product.variety,
          stage: product.stage,
          nameEn: product.nameEn,
          nameAr: product.nameAr,
          descriptionEn: product.descriptionEn,
          descriptionAr: product.descriptionAr,
          unitEn: product.unitEn,
          unitAr: product.unitAr,
          priceFils: product.priceFils,
          stock: product.stock,
          byAgent: product.updatedBy.startsWith("run_"),
          photoId: product.photoId,
          guide: product.kind === "dates" ? guideFor(product) : null,
        }),
      ),
  })).filter((group) => group.items.length > 0);

  const facts = [
    farm.palmCount ? fill(copy.palms, { n: farm.palmCount }) : null,
    farm.foundedYear ? fill(copy.since, { year: farm.foundedYear }) : null,
    fill(copy.delivery, { price: formatAed(farm.deliveryFils, locale) }),
  ].filter((fact): fact is string => Boolean(fact));

  return (
    <>
      {fromStall ? <StallSource code={farm.stallCode} /> : null}
      <Concierge
        farm={shopFarm}
        online={agentsOnline()}
        products={products.map((product) => ({
          id: product.id,
          nameEn: product.nameEn,
          nameAr: product.nameAr,
          unitEn: product.unitEn,
          unitAr: product.unitAr,
          priceFils: product.priceFils,
          stock: product.stock,
        }))}
      />
      <FarmExperience
        farm={{ ...shopFarm, village: villageName, offersVisits: farm.offersVisits }}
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
          <Chip tone="glass">
            {villageName} · {pick(locale, "Liwa", "ليوا")}
          </Chip>
          {farm.isDemo ? (
            <Chip tone="glass" dot>
              {t.common.demo.chip}
            </Chip>
          ) : null}
        </div>
        <h1 className="display-xl mt-5 max-w-[14ch] text-white">{farmName}</h1>
        <p className="lede mt-5 max-w-xl !text-white/80">{pick(locale, farm.taglineEn, farm.taglineAr)}</p>
      </FarmExperience>

      {fromStall ? (
        <div className="bg-sun-100">
          <p className="shell flex items-center gap-3 py-4 text-[0.95rem] font-medium text-ink">
            <QrCode aria-hidden="true" className="h-5 w-5 shrink-0 text-sun-600" />
            {fill(copy.scanned, { farm: farmName })}
          </p>
        </div>
      ) : null}

      {/* The shop ------------------------------------------------------------ */}
      <section id="shop" className="shell scroll-mt-20 py-20 md:py-28">
        <Reveal>
          <p className="eyebrow">{copy.shopEyebrow}</p>
          <h2 className="display-lg mt-4 max-w-[16ch]">{copy.shopTitle}</h2>
          <p className="lede mt-5 max-w-xl">{copy.shopBody}</p>
        </Reveal>

        {groups.length === 0 ? (
          <p className="mt-12 rounded-3xl border border-dashed border-line p-10 text-mute">{copy.noProducts}</p>
        ) : (
          groups.map((group) => (
            <div key={group.kind} className="mt-14">
              {groups.length > 1 ? <h3 className="mb-6 font-display text-xl font-semibold">{t.shop.kinds[group.kind]}</h3> : null}
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((product, index) => (
                  <Reveal key={product.id} delay={Math.min(index, 5) * 0.06} className="h-full">
                    <ProductCard product={product} farm={shopFarm} />
                  </Reveal>
                ))}
              </div>
            </div>
          ))
        )}
        {groups.length > 0 ? (
          <p className="mt-10 text-sm text-mute">
            {products.some((product) => product.photoId) ? t.common.pictures.noteMixed : t.common.pictures.note}
          </p>
        ) : null}
      </section>

      {/* The family ---------------------------------------------------------- */}
      <section className="border-y border-line bg-card">
        <div className="shell grid gap-10 py-20 md:grid-cols-[1.4fr_1fr] md:py-28">
          <Reveal>
            <p className="eyebrow">{copy.storyEyebrow}</p>
            <p className="mt-6 font-display text-[clamp(1.4rem,2.6vw,2.2rem)] font-medium leading-[1.3] tracking-tight text-ink">
              {pick(locale, farm.storyEn, farm.storyAr)}
            </p>
            {farm.farmerName ? (
              <p className="mt-6 text-mute">
                {copy.farmer}: <span className="font-medium text-ink">{farm.farmerName}</span>
              </p>
            ) : null}
          </Reveal>
          <Reveal delay={0.15} className="md:pt-10">
            <ul className="divide-y divide-line border-y border-line">
              {facts.map((fact) => (
                <li key={fact} className="py-4 font-display text-xl font-semibold">
                  {fact}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* Harvest notes ------------------------------------------------------- */}
      {harvest.length > 0 ? (
        <section className="shell py-20 md:py-28">
          <Reveal>
            <p className="eyebrow">{copy.harvestEyebrow}</p>
            <h2 className="display-md mt-4">{copy.harvestTitle}</h2>
          </Reveal>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {harvest.map((update, index) => {
              const variety = getVariety(update.variety);
              return (
                <Reveal key={update.id} delay={index * 0.08}>
                  <article className="h-full rounded-3xl border border-line bg-card p-6">
                    <div className="flex items-center gap-2 text-palm-600">
                      <Sprout aria-hidden="true" className="h-5 w-5" />
                      <span className="text-sm font-medium">
                        {[
                          variety ? pick(locale, variety.nameEn, variety.nameAr) : null,
                          update.stage ? pick(locale, STAGE_LABELS[update.stage].en, STAGE_LABELS[update.stage].ar) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </div>
                    <p className="mt-4 text-[1.05rem] leading-relaxed">{pick(locale, update.noteEn, update.noteAr)}</p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Visit and follow ---------------------------------------------------- */}
      <section className="bg-paper-2">
        <div className="shell grid gap-6 py-20 md:py-28 lg:grid-cols-2">
          {farm.offersVisits ? (
            <Reveal>
              <div id="visit" className="h-full scroll-mt-24 rounded-3xl border border-line bg-card p-6 sm:p-9">
                <p className="eyebrow">{copy.visitEyebrow}</p>
                <h2 className="display-md mt-4">{copy.visitTitle}</h2>
                <p className="mt-3 text-mute">{copy.visitBody}</p>
                <p className="mt-3 mb-7 rounded-2xl bg-palm-600/10 px-4 py-3 text-sm font-medium text-palm-600">{copy.visitCost}</p>
                <VisitForm farmId={farm.id} days={bookableDays(14)} taken={taken} maxParty={MAX_PARTY} />
              </div>
            </Reveal>
          ) : null}
          <Reveal delay={0.1}>
            <div id="follow" className="h-full scroll-mt-24 rounded-3xl border border-line bg-card p-6 sm:p-9">
              <p className="eyebrow">{copy.followEyebrow}</p>
              <h2 className="display-md mt-4">{copy.followTitle}</h2>
              <p className="mt-3 mb-7 text-mute">{copy.followBody}</p>
              <FollowForm farmId={farm.id} farmName={farmName} source={fromStall ? "stall-qr" : "farm_page"} />
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
