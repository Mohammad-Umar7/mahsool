"use client";

import { cn } from "@/lib/utils/cn";
import { useFarmEngine } from "@/three/use-farm-engine";

/** Late afternoon, when the dunes turn orange. Matches TIME_PRESETS.golden in the engine. */
const GOLDEN_HOUR = 0.74;

/**
 * The same farm a visitor can walk through, seen from the air and left to
 * circle slowly. It is only a backdrop here: it takes no clicks, loads after
 * the page is usable, and stops drawing when it scrolls away.
 */
export function HeroScene({
  seed,
  varieties,
  nameAr,
  nameEn,
}: {
  seed: number;
  varieties: string[];
  nameAr: string;
  nameEn: string;
}) {
  const { canvasRef, status } = useFarmEngine({ seed, varieties, nameAr, nameEn, time: GOLDEN_HOUR }, () => {});
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      tabIndex={-1}
      className={cn(
        "pointer-events-none block h-full w-full transition-opacity duration-[1800ms] ease-out",
        status === "ready" ? "opacity-100" : "opacity-0",
      )}
    />
  );
}
