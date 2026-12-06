import type { ReactNode } from "react";
import { LinkButton } from "@/components/ui/button";
import { Reveal, RevealWords } from "@/components/ui/reveal";
import type { Dictionary, Locale } from "@/lib/i18n";

/**
 * The opening screen. The scene (a live 3D view of Liwa) sits behind the copy;
 * the gradient underneath is the poster that shows until WebGL is ready, and
 * on devices that cannot draw it at all.
 */
export function Hero({
  locale,
  t,
  scene,
  farmHref,
}: {
  locale: Locale;
  t: Dictionary;
  scene?: ReactNode;
  farmHref: string;
}) {
  const copy = t.home.hero;
  return (
    <section className="relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden bg-oasis-950 text-white">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20"
        style={{
          background:
            "linear-gradient(180deg, #1d2748 0%, #4a3a63 26%, #b65a42 52%, #f0a35a 66%, #c9763a 67%, #7a3d1c 100%)",
        }}
      />
      <div className="absolute inset-0 -z-10">{scene}</div>
      {/* Keeps the headline readable over the bright horizon. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-[5] bg-gradient-to-t from-oasis-950/85 via-oasis-950/25 to-oasis-950/30"
      />

      <div className="shell relative pb-14 pt-32 md:pb-20">
        <Reveal delay={0.1}>
          <p className="eyebrow !text-white/70">{copy.eyebrow}</p>
        </Reveal>
        <h1 className="display-xl mt-5 max-w-[15ch] text-white">
          <RevealWords text={copy.title} delay={0.25} />
        </h1>
        <Reveal delay={0.9}>
          <p className="lede mt-7 max-w-xl !text-white/80">{copy.sub}</p>
        </Reveal>
        <Reveal delay={1.1}>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <LinkButton href={farmHref} variant="sun" size="lg" arrow>
              {copy.primary}
            </LinkButton>
            <LinkButton href={`/${locale}/ops`} variant="glass" size="lg">
              {copy.secondary}
            </LinkButton>
          </div>
        </Reveal>
        <Reveal delay={1.4}>
          <p className="mt-10 text-xs text-white/45">{copy.sceneNote}</p>
        </Reveal>
      </div>
    </section>
  );
}
