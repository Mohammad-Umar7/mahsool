"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Armchair,
  Check,
  Footprints,
  Hand,
  Moon,
  MousePointer2,
  ShoppingBag,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { useCart, useCartCount } from "@/lib/cart/store";
import { getVariety } from "@/lib/domain/dates";
import { fill, pick } from "@/lib/i18n";
import { cn } from "@/lib/utils/cn";
import { formatAed } from "@/lib/utils/money";
import type { Ambience } from "./audio/ambience";
import type { EngineEvent } from "./engine";
import { STATION_ORDER, type StationKey } from "./lib/layout";
import { useFarmEngine, type FarmSceneConfig } from "./use-farm-engine";
import { TIME_PRESETS, type TimePreset } from "./world/atmosphere";

export type WalkProduct = {
  id: string;
  variety: string | null;
  nameEn: string;
  nameAr: string;
  unitEn: string;
  unitAr: string;
  priceFils: number;
  stock: number;
};

export type WalkFarm = {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  village: string;
  offersVisits: boolean;
  deliveryFils: number;
  isDemo: boolean;
};

type Picked = { variety: string; palm: number; added: boolean };

const TIME_ICONS: Record<TimePreset, typeof Sun> = { dawn: Sunrise, day: Sun, golden: Sunset, night: Moon };
const TIME_ORDER: TimePreset[] = ["dawn", "day", "golden", "night"];

/**
 * The farm in 3D. It opens as a slow view over the grove behind the page's
 * headline; "Walk the farm" brings the visitor down to the gate, on foot.
 */
export function FarmExperience({
  farm,
  products,
  scene,
  children,
}: {
  farm: WalkFarm;
  products: WalkProduct[];
  scene: FarmSceneConfig;
  /** The headline shown over the view from above. */
  children?: ReactNode;
}) {
  const { t, locale } = useI18n();
  const copy = t.walk;
  const [mode, setMode] = useState<"aerial" | "walk">("aerial");
  const [moving, setMoving] = useState(false);
  const [station, setStation] = useState<StationKey | null>(null);
  const [seated, setSeated] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [time, setTime] = useState<TimePreset>("golden");
  const [sound, setSound] = useState(false);
  const [hint, setHint] = useState(false);
  const [touch, setTouch] = useState(false);
  const ambience = useRef<Ambience | null>(null);
  const cartCount = useCartCount();
  const addToCart = useCart((state) => state.add);

  const onEvent = useCallback((event: EngineEvent) => {
    switch (event.type) {
      case "mode":
        setMode(event.mode);
        setMoving(event.moving);
        if (event.mode === "walk" && !event.moving) setHint(true);
        break;
      case "station":
        setStation(event.key);
        break;
      case "seated":
        setSeated(event.seated);
        break;
      case "interacted":
        window.setTimeout(() => setHint(false), 2600);
        break;
      case "pick": {
        const palm = Number(event.key.split("-")[0]) + 1;
        engineRef.current?.pickBunch(event.key);
        setPicked({ variety: event.variety, palm, added: false });
        break;
      }
      default:
        break;
    }
    // engineRef is stable; the handler is read through a ref inside the hook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { canvasRef, engineRef, status } = useFarmEngine(scene, onEvent);
  const walking = mode === "walk";

  useEffect(() => setTouch(window.matchMedia("(pointer: coarse)").matches), []);

  // While walking the scene owns the screen: no page scroll, no site header.
  useEffect(() => {
    if (!walking) return;
    const root = document.documentElement;
    root.dataset.walking = "true";
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    window.scrollTo({ top: 0 });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") engineRef.current?.exitWalk();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      delete root.dataset.walking;
      root.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [walking, engineRef]);

  // Sound follows the walker: louder water near the basin, crickets at night.
  useEffect(() => {
    if (!sound) return;
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const engine = engineRef.current;
      if (engine && ambience.current) ambience.current.update(engine.soundState(), Math.min(0.1, (now - last) / 1000));
      last = now;
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [sound, engineRef]);

  useEffect(
    () => () => {
      ambience.current?.dispose();
      ambience.current = null;
    },
    [],
  );

  const toggleSound = async () => {
    const next = !sound;
    setSound(next);
    if (next && !ambience.current) {
      const { Ambience: AmbienceClass } = await import("./audio/ambience");
      ambience.current = new AmbienceClass();
    }
    await ambience.current?.setEnabled(next);
  };

  const chooseTime = (preset: TimePreset) => {
    setTime(preset);
    engineRef.current?.setTime(TIME_PRESETS[preset]);
  };

  const leave = (anchor?: string) => {
    engineRef.current?.exitWalk();
    setPicked(null);
    if (anchor) {
      window.setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth" }), 500);
    }
  };

  const variety = picked ? getVariety(picked.variety) : undefined;
  const product = picked
    ? (products.find((item) => item.variety === picked.variety && item.stock > 0) ??
      products.find((item) => item.variety === picked.variety))
    : undefined;

  const addPicked = () => {
    if (!product || !picked) return;
    addToCart({
      productId: product.id,
      farmId: farm.id,
      farmSlug: farm.slug,
      farmNameEn: farm.nameEn,
      farmNameAr: farm.nameAr,
      farmDeliveryFils: farm.deliveryFils,
      farmIsDemo: farm.isDemo,
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      unitEn: product.unitEn,
      unitAr: product.unitAr,
      priceFils: product.priceFils,
      maxQty: product.stock,
    });
    setPicked({ ...picked, added: true });
  };

  const stationCopy = station ? copy.stations[station] : null;
  const farmName = pick(locale, farm.nameEn, farm.nameAr);

  return (
    <section
      className={cn(
        "relative flex min-h-[100svh] flex-col justify-end overflow-hidden bg-oasis-950 text-white",
        walking || moving ? "z-[80]" : "",
      )}
    >
      {/* Poster: what you see until the scene is drawn, or if it cannot be. */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #1d2748 0%, #4a3a63 26%, #b65a42 52%, #f0a35a 66%, #c9763a 67%, #7a3d1c 100%)",
        }}
      />

      <div className={cn(walking || moving ? "fixed inset-0 z-[80]" : "absolute inset-0")}>
        <canvas
          ref={canvasRef}
          aria-label={copy.stylised}
          tabIndex={walking ? 0 : -1}
          className={cn(
            "h-full w-full touch-none outline-none transition-opacity duration-1000",
            status === "ready" ? "opacity-100" : "opacity-0",
            walking ? "cursor-grab" : "pointer-events-none",
          )}
        />

        {/* ----------------------------------------------------------------- */}
        {/* On foot                                                            */}
        {/* ----------------------------------------------------------------- */}
        <AnimatePresence>
          {walking && !moving ? (
            <motion.div
              key="walk-ui"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-5"
            >
              {/* Top bar */}
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => leave()}
                  className="pointer-events-auto inline-flex h-11 items-center gap-2 rounded-full border border-white/20 bg-oasis-950/55 px-4 text-sm font-medium text-white backdrop-blur-md transition hover:bg-oasis-950/75"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                  <span className="hidden sm:inline">{copy.exit}</span>
                  <span className="sm:hidden">{farmName}</span>
                </button>

                <div className="pointer-events-auto flex items-center gap-2">
                  <div
                    role="radiogroup"
                    aria-label={copy.time.label}
                    className="flex items-center rounded-full border border-white/20 bg-oasis-950/55 p-1 backdrop-blur-md"
                  >
                    {TIME_ORDER.map((preset) => {
                      const Icon = TIME_ICONS[preset];
                      const active = preset === time;
                      return (
                        <button
                          key={preset}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          aria-label={copy.time[preset]}
                          title={copy.time[preset]}
                          onClick={() => chooseTime(preset)}
                          className={cn(
                            "grid h-9 w-9 place-items-center rounded-full transition",
                            active ? "bg-sun-500 text-ink" : "text-white/75 hover:bg-white/10 hover:text-white",
                          )}
                        >
                          <Icon aria-hidden="true" className="h-4 w-4" />
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleSound()}
                    aria-pressed={sound}
                    aria-label={sound ? copy.sound.off : copy.sound.on}
                    title={sound ? copy.sound.off : copy.sound.on}
                    className="grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-oasis-950/55 text-white backdrop-blur-md transition hover:bg-oasis-950/75"
                  >
                    {sound ? <Volume2 aria-hidden="true" className="h-4 w-4" /> : <VolumeX aria-hidden="true" className="h-4 w-4" />}
                  </button>
                  <Link
                    href={`/${locale}/cart`}
                    aria-label={`${copy.basket} (${cartCount})`}
                    className="relative grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-oasis-950/55 text-white backdrop-blur-md transition hover:bg-oasis-950/75"
                  >
                    <ShoppingBag aria-hidden="true" className="h-4 w-4" />
                    {cartCount > 0 ? (
                      <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-sun-500 px-1 text-[0.7rem] font-semibold text-ink">
                        {cartCount}
                      </span>
                    ) : null}
                  </Link>
                </div>
              </div>

              {/* Bottom: what you are looking at, then where you can go */}
              <div className="flex flex-col items-start gap-3">
                <AnimatePresence mode="wait">
                  {picked ? (
                    <motion.div
                      key="picked"
                      initial={{ opacity: 0, y: 16, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      className="pointer-events-auto w-full max-w-sm rounded-3xl border border-white/15 bg-oasis-950/80 p-5 text-white shadow-lift backdrop-blur-xl"
                    >
                      <div className="flex items-start gap-4">
                        <span
                          aria-hidden="true"
                          className="mt-1 grid h-12 w-12 shrink-0 place-items-center rounded-2xl"
                          style={{ background: variety?.color ?? "#b5651d" }}
                        >
                          <Hand className="h-5 w-5 text-white" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs text-white/60">{fill(copy.picked.fromPalm, { palm: picked.palm })}</p>
                          <h3 className="font-display text-xl font-semibold leading-snug">
                            {fill(copy.picked.title, {
                              variety: variety ? pick(locale, variety.nameEn, variety.nameAr) : picked.variety,
                            })}
                          </h3>
                          {variety ? (
                            <p className="mt-1 text-sm leading-relaxed text-white/75">
                              {pick(locale, variety.noteEn, variety.noteAr)}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      {product ? (
                        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-white/[0.07] px-4 py-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{pick(locale, product.nameEn, product.nameAr)}</p>
                            <p className="text-xs text-white/60">{pick(locale, product.unitEn, product.unitAr)}</p>
                          </div>
                          <p className="shrink-0 font-display text-lg font-semibold text-sun-400">
                            {formatAed(product.priceFils, locale)}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-4 text-sm text-white/65">{copy.picked.noProduct}</p>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {product && product.stock > 0 ? (
                          picked.added ? (
                            <Link
                              href={`/${locale}/cart`}
                              className="inline-flex h-11 items-center gap-2 rounded-full bg-palm-500 px-5 text-sm font-medium text-white"
                            >
                              <Check aria-hidden="true" className="h-4 w-4" />
                              {copy.picked.added} · {copy.picked.viewBasket}
                            </Link>
                          ) : (
                            <Button variant="sun" onClick={addPicked}>
                              {copy.picked.add}
                            </Button>
                          )
                        ) : product ? (
                          <p className="text-sm text-white/65">{copy.picked.soldOut}</p>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setPicked(null)}
                          className="inline-flex h-11 items-center rounded-full px-4 text-sm text-white/80 transition hover:bg-white/10 hover:text-white"
                        >
                          {copy.picked.keep}
                        </button>
                      </div>
                    </motion.div>
                  ) : stationCopy && station ? (
                    <motion.div
                      key={`station-${station}-${seated}`}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                      className="pointer-events-auto w-full max-w-sm rounded-3xl border border-white/15 bg-oasis-950/70 p-5 text-white shadow-lift backdrop-blur-xl"
                    >
                      <h3 className="font-display text-xl font-semibold leading-snug">
                        {fill(stationCopy.title, { farm: farmName })}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-white/80">
                        {seated ? copy.seated : fill(stationCopy.body, { village: farm.village, farm: farmName })}
                      </p>
                      {station === "majlis" || station === "stall" ? (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {station === "majlis" ? (
                            <Button
                              variant="sun"
                              size="sm"
                              onClick={() => (seated ? engineRef.current?.standUp() : engineRef.current?.sit())}
                            >
                              <Armchair aria-hidden="true" className="h-4 w-4" />
                              {seated ? copy.actions.stand : copy.actions.sit}
                            </Button>
                          ) : null}
                          {station === "majlis" && farm.offersVisits ? (
                            <Button variant="glass" size="sm" onClick={() => leave("visit")}>
                              {copy.actions.bookVisit}
                            </Button>
                          ) : null}
                          {station === "stall" ? (
                            <Button variant="sun" size="sm" onClick={() => leave("shop")}>
                              {copy.actions.seeShop}
                            </Button>
                          ) : null}
                        </div>
                      ) : null}
                    </motion.div>
                  ) : hint ? (
                    <motion.ul
                      key="hint"
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.5 }}
                      className="flex flex-col gap-2 rounded-3xl border border-white/15 bg-oasis-950/65 p-4 text-sm text-white/90 backdrop-blur-xl"
                    >
                      <li className="flex items-center gap-3">
                        <MousePointer2 aria-hidden="true" className="h-4 w-4 text-sun-400" />
                        {copy.hint.look}
                      </li>
                      <li className="flex items-center gap-3">
                        <Footprints aria-hidden="true" className="h-4 w-4 text-sun-400" />
                        {touch ? copy.hint.walkTouch : copy.hint.walkKeys}
                      </li>
                      <li className="flex items-center gap-3">
                        <Hand aria-hidden="true" className="h-4 w-4 text-sun-400" />
                        {copy.hint.pick}
                      </li>
                    </motion.ul>
                  ) : null}
                </AnimatePresence>

                <nav
                  aria-label={copy.stops}
                  className="pointer-events-auto -mx-3 flex w-[calc(100%+1.5rem)] gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:w-auto sm:px-0 [&::-webkit-scrollbar]:hidden"
                >
                  {STATION_ORDER.map((key, index) => {
                    const active = key === station;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setPicked(null);
                          engineRef.current?.goTo(key);
                        }}
                        aria-current={active ? "location" : undefined}
                        className={cn(
                          "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium backdrop-blur-md transition",
                          active
                            ? "border-sun-500 bg-sun-500 text-ink"
                            : "border-white/20 bg-oasis-950/55 text-white hover:bg-oasis-950/75",
                        )}
                      >
                        <span
                          className={cn(
                            "font-mono text-[0.7rem]",
                            active ? "text-ink/60" : "text-white/50",
                          )}
                        >
                          {index + 1}
                        </span>
                        {copy.stations[key].name}
                      </button>
                    );
                  })}
                </nav>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* ------------------------------------------------------------------- */}
      {/* From above: the page's own headline, and the way in                  */}
      {/* ------------------------------------------------------------------- */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgb(8_17_13/0.88)_0%,rgb(8_17_13/0.5)_26%,rgb(8_17_13/0.08)_52%,transparent_78%,rgb(8_17_13/0.28)_100%)] transition-opacity duration-700",
          walking || moving ? "opacity-0" : "opacity-100",
        )}
      />
      <div
        className={cn(
          "shell relative pb-12 pt-32 transition-[opacity,transform] duration-700 md:pb-16",
          walking || moving ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100",
        )}
        // Hidden from assistive tech and from tabbing while the walk owns the screen.
        inert={walking || moving}
      >
        {children}
        <div className="mt-8 flex flex-wrap items-center gap-4">
          {status === "failed" ? (
            <p className="max-w-md text-sm text-white/70">{copy.failed}</p>
          ) : (
            <Button
              variant="sun"
              size="lg"
              disabled={status !== "ready"}
              onClick={() => engineRef.current?.enterWalk()}
            >
              <Footprints aria-hidden="true" className="h-5 w-5" />
              {status === "ready" ? copy.enter : copy.loading}
            </Button>
          )}
          {status !== "failed" ? <p className="max-w-xs text-sm text-white/65">{copy.enterHint}</p> : null}
        </div>
        <p className="mt-8 text-xs text-white/40">{copy.stylised}</p>
      </div>
    </section>
  );
}
