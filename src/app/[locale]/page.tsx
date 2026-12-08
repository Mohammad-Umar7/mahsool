import { AgentMajlis } from "@/components/home/agent-majlis";
import { ComebackDemo } from "@/components/home/comeback-demo";
import { Hero } from "@/components/home/hero";
import { HeroScene } from "@/components/home/hero-scene";
import { ScanDemo } from "@/components/home/scan-demo";
import { VoiceDemo } from "@/components/home/voice-demo";
import { FarmCard } from "@/components/shop/farm-card";
import { LinkButton } from "@/components/ui/button";
import { Reveal, RevealWords } from "@/components/ui/reveal";
import { getDb } from "@/lib/db/client";
import { listFarms } from "@/lib/db/queries/farms";
import { demoDeskPath } from "@/lib/domain/demo";
import { farmCardPicture, showsFarmPhoto } from "@/lib/domain/pictures";
import { getDictionary, pick, resolveLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = resolveLocale((await params).locale);
  const t = getDictionary(locale);
  const copy = t.home;
  const farms = await listFarms(await getDb());

  // The farm the page leans on: the first one with something on its shelf.
  const lead = farms.find((farm) => farm.productCount > 0) ?? farms[0] ?? null;
  const leadHref = lead ? `/${locale}/farm/${lead.slug}` : `/${locale}/farms`;
  const varieties = lead ? [...new Set(lead.topProducts.map((product) => product.variety).filter((v): v is string => Boolean(v)))] : [];
  const shown = [...farms].sort((a, b) => Number(b.productCount > 0) - Number(a.productCount > 0)).slice(0, 3);

  return (
    <>
      <Hero
        locale={locale}
        t={t}
        farmHref={leadHref}
        scene={
          lead ? (
            <HeroScene
              seed={lead.sceneSeed}
              varieties={varieties.length > 0 ? varieties : ["khalas"]}
              nameAr={lead.nameAr}
              nameEn={lead.nameEn}
            />
          ) : null
        }
      />

      {/* 01 · The farmer ------------------------------------------------------- */}
      <section id="how" className="scroll-mt-20 py-24 md:py-36">
        <div className="shell grid items-center gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-20">
          <div>
            <Reveal>
              <p className="eyebrow">{copy.voice.eyebrow}</p>
            </Reveal>
            <h2 className="display-lg mt-4 max-w-[14ch]">
              <RevealWords text={copy.voice.title} delay={0.1} />
            </h2>
            <Reveal delay={0.35}>
              <p className="lede mt-6 max-w-xl">{copy.voice.body}</p>
            </Reveal>
            <Reveal delay={0.5}>
              <LinkButton href={demoDeskPath(locale)} variant="outline" size="lg" arrow className="mt-9">
                {copy.voice.try}
              </LinkButton>
            </Reveal>
          </div>
          <Reveal delay={0.2}>
            <VoiceDemo />
          </Reveal>
        </div>
      </section>

      {/* 02 · The visitor ------------------------------------------------------ */}
      {lead ? (
        <section className="border-y border-line bg-card py-24 md:py-36">
          <div className="shell grid items-center gap-14 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
            <Reveal className="order-2 lg:order-1">
              <ScanDemo farm={lead} locale={locale} t={t} />
            </Reveal>
            <div className="order-1 lg:order-2">
              <Reveal>
                <p className="eyebrow">{copy.scan.eyebrow}</p>
              </Reveal>
              <h2 className="display-lg mt-4 max-w-[15ch]">
                <RevealWords text={copy.scan.title} delay={0.1} />
              </h2>
              <Reveal delay={0.35}>
                <p className="lede mt-6 max-w-xl">{copy.scan.body}</p>
              </Reveal>
              <Reveal delay={0.5}>
                <LinkButton href={leadHref} size="lg" arrow className="mt-9">
                  {copy.scan.cta}
                </LinkButton>
              </Reveal>
            </div>
          </div>
        </section>
      ) : null}

      {/* 03 · After they leave -------------------------------------------------- */}
      <section className="py-24 md:py-36">
        <div className="shell grid items-center gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-20">
          <div>
            <Reveal>
              <p className="eyebrow">{copy.comeback.eyebrow}</p>
            </Reveal>
            <h2 className="display-lg mt-4 max-w-[16ch]">
              <RevealWords text={copy.comeback.title} delay={0.1} />
            </h2>
            <Reveal delay={0.35}>
              <p className="lede mt-6 max-w-xl">{copy.comeback.body}</p>
            </Reveal>
          </div>
          <ComebackDemo t={t} farmName={lead ? pick(locale, lead.nameEn, lead.nameAr) : t.common.brand.name} />
        </div>
      </section>

      {/* 04 · The system --------------------------------------------------------- */}
      <section className="bg-oasis-950 py-24 text-white md:py-36">
        <div className="shell">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal>
              <p className="eyebrow !text-white/50">{copy.agents.eyebrow}</p>
            </Reveal>
            <h2 className="display-lg mt-4">
              <RevealWords text={copy.agents.title} delay={0.1} />
            </h2>
            <Reveal delay={0.35}>
              <p className="lede mx-auto mt-6 max-w-xl !text-white/70">{copy.agents.body}</p>
            </Reveal>
          </div>
          <div className="mt-14">
            <AgentMajlis />
          </div>
          <Reveal delay={0.2}>
            <div className="mt-12 flex justify-center">
              <LinkButton href={`/${locale}/ops`} variant="sun" size="lg" arrow>
                {copy.agents.cta}
              </LinkButton>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 05 · Liwa ----------------------------------------------------------------- */}
      {shown.length > 0 ? (
        <section className="py-24 md:py-36">
          <div className="shell">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <Reveal>
                  <p className="eyebrow">{copy.farms.eyebrow}</p>
                </Reveal>
                <h2 className="display-lg mt-4">
                  <RevealWords text={copy.farms.title} delay={0.1} />
                </h2>
                <Reveal delay={0.3}>
                  <p className="lede mt-5 max-w-xl">{copy.farms.body}</p>
                </Reveal>
              </div>
              <Reveal delay={0.3}>
                <LinkButton href={`/${locale}/farms`} variant="outline" arrow>
                  {copy.farms.cta}
                </LinkButton>
              </Reveal>
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {shown.map((farm, index) => (
                <Reveal key={farm.id} delay={index * 0.1} className="h-full">
                  <FarmCard farm={farm} locale={locale} t={t} />
                </Reveal>
              ))}
            </div>
            <p className="mt-8 text-sm text-mute">
              {shown.some((farm) => farm.isDemo) ? `${t.common.demo.long} ` : null}
              {showsFarmPhoto(shown.map(farmCardPicture)) ? t.common.pictures.noteMixed : t.common.pictures.note}
            </p>
          </div>
        </section>
      ) : null}

      {/* Closing ------------------------------------------------------------------- */}
      <section
        className="relative isolate overflow-hidden py-28 text-white md:py-40"
        style={{ background: "linear-gradient(180deg, #1d2748 0%, #4a3a63 34%, #b65a42 72%, #f0a35a 100%)" }}
      >
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-oasis-950/35" />
        <div className="shell text-center">
          <h2 className="display-xl mx-auto max-w-[18ch]">
            <RevealWords text={copy.closing.title} />
          </h2>
          <Reveal delay={0.5}>
            <p className="lede mx-auto mt-6 !text-white/80">{copy.closing.body}</p>
          </Reveal>
          <Reveal delay={0.7}>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <LinkButton href={leadHref} variant="sun" size="lg" arrow>
                {copy.closing.cta}
              </LinkButton>
              <LinkButton href={demoDeskPath(locale)} variant="glass" size="lg">
                {copy.closing.desk}
              </LinkButton>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
