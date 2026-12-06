"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Mic, RotateCcw, ShieldCheck } from "lucide-react";
import { AgentBadge } from "@/components/agents/agent-badge";
import { useI18n } from "@/components/i18n-provider";
import { Chip } from "@/components/ui/chip";
import { cn } from "@/lib/utils/cn";

const EASE = [0.16, 1, 0.3, 1] as const;

/* The shape of a short spoken sentence: two bursts with a breath between. */
const WAVE = [0.3, 0.55, 0.8, 0.6, 0.95, 0.7, 0.45, 0.85, 0.6, 0.35, 0.2, 0.15, 0.4, 0.7, 0.9, 0.65, 0.8, 0.5, 0.7, 0.4, 0.25, 0.5, 0.3, 0.18];

/** How long each stage stays before the next one arrives, in milliseconds. */
const PACE = [0, 1900, 1500, 900, 1000, 1000];
const LAST = 7;

/**
 * The whole product in one card: a voice note goes in, the agents work, the
 * farmer says yes, the listing is live. It is an illustration and says so;
 * the real run happens on the farmer's desk.
 */
export function VoiceDemo() {
  const { t } = useI18n();
  const copy = t.home.voice;
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -25% 0px" });
  const [stage, setStage] = useState(0);

  // 0 waiting · 1 speaking · 2 words · 3 heard · 4 understood · 5 drafted · 6 asks · 7 live
  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      setStage(LAST);
      return;
    }
    if (stage === 0) {
      setStage(1);
      return;
    }
    if (stage >= 6) return;
    const timer = window.setTimeout(() => setStage((current) => current + 1), PACE[stage] ?? 1000);
    return () => window.clearTimeout(timer);
  }, [inView, reduce, stage]);

  // The farmer would tap; here the yes arrives by itself after a pause.
  useEffect(() => {
    if (stage !== 6) return;
    const timer = window.setTimeout(() => setStage(LAST), 3200);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const replay = useCallback(() => setStage(reduce ? LAST : 1), [reduce]);

  const rows = [
    { at: 3, agent: "majlis" as const, label: copy.steps.heard, detail: null },
    { at: 4, agent: "tajir" as const, label: copy.steps.understood, detail: copy.steps.understoodDetail },
    { at: 5, agent: "tajir" as const, label: copy.steps.drafted, detail: null },
  ];

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-md">
      <div className="rounded-[2rem] border border-line bg-card p-5 shadow-lift sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <Chip tone="dune">{copy.exampleLabel}</Chip>
          <button
            type="button"
            onClick={replay}
            aria-label={copy.replay}
            title={copy.replay}
            className={cn(
              "grid h-9 w-9 place-items-center rounded-full text-mute transition hover:bg-ink/[0.06] hover:text-ink",
              stage === LAST ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {/* The voice note ---------------------------------------------------- */}
        <div className="mt-5 flex items-center gap-3 rounded-3xl bg-palm-600 p-4 text-white">
          <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15">
            {stage === 1 ? <span aria-hidden="true" className="absolute inset-0 rounded-full bg-white/40 animate-pulse-ring" /> : null}
            <Mic aria-hidden="true" className="relative h-5 w-5" />
          </span>
          <div aria-hidden="true" className="flex h-10 flex-1 items-center gap-[3px]" dir="ltr">
            {WAVE.map((height, index) => (
              <motion.span
                key={index}
                className="w-full rounded-full bg-white"
                style={{ height: `${Math.round(height * 100)}%`, originY: 0.5 }}
                animate={
                  stage === 1
                    ? { scaleY: [0.35, 1, 0.5, 0.9, 0.35], opacity: 1 }
                    : { scaleY: stage === 0 ? 0.25 : 1, opacity: stage === 0 ? 0.4 : 0.85 }
                }
                transition={
                  stage === 1
                    ? { duration: 0.9, repeat: Infinity, delay: (index % 6) * 0.07, ease: "easeInOut" }
                    : { duration: 0.5, ease: EASE }
                }
              />
            ))}
          </div>
          <span className="shrink-0 font-mono text-xs text-white/70" dir="ltr">
            0:04
          </span>
        </div>

        {/* What was said ------------------------------------------------------ */}
        <div className="mt-4 min-h-[5.25rem]">
          <AnimatePresence>
            {stage >= 2 ? (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }}>
                <p lang="ar" dir="rtl" className="font-display text-[1.35rem] font-semibold leading-snug text-ink">
                  {copy.transcript}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-mute">{copy.transcriptGloss}</p>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* What the agents did -------------------------------------------------- */}
        <ol className="mt-3 space-y-2.5">
          {rows.map((row) => (
            <motion.li
              key={row.label}
              initial={false}
              animate={{ opacity: stage >= row.at ? 1 : 0.18, x: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="flex items-center gap-3"
            >
              <AgentBadge agent={row.agent} size="sm" soft={stage < row.at} pulse={stage === row.at} />
              <span className="min-w-0 flex-1 text-[0.95rem] text-ink">
                <span className="font-medium">{row.label}</span>
                {row.detail ? <span className="ms-2 text-mute">{row.detail}</span> : null}
              </span>
              <Check aria-hidden="true" className={cn("h-4 w-4 shrink-0 text-palm-600 transition-opacity", stage > row.at ? "opacity-100" : "opacity-0")} />
            </motion.li>
          ))}
          <motion.li
            initial={false}
            animate={{ opacity: stage >= 6 ? 1 : 0.18 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex items-center gap-3"
          >
            <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full", stage >= 6 ? "bg-sun-500 text-ink" : "bg-sun-100 text-sun-600")}>
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
            </span>
            <span className="flex-1 text-[0.95rem] font-medium text-ink">{stage >= LAST ? copy.steps.live : copy.steps.waiting}</span>
            <Check aria-hidden="true" className={cn("h-4 w-4 shrink-0 text-palm-600 transition-opacity", stage >= LAST ? "opacity-100" : "opacity-0")} />
          </motion.li>
        </ol>

        {/* The farmer's yes, then the listing ------------------------------------ */}
        <div className="mt-5 min-h-[4.5rem]">
          <AnimatePresence mode="wait">
            {stage === 6 ? (
              <motion.button
                key="yes"
                type="button"
                onClick={() => setStage(LAST)}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="flex h-14 w-full animate-halo items-center justify-center gap-2 rounded-full bg-ink font-display text-base font-medium text-paper"
              >
                <Check aria-hidden="true" className="h-4 w-4" />
                <span>{copy.approve}</span>
              </motion.button>
            ) : stage >= LAST ? (
              <motion.div
                key="live"
                initial={{ opacity: 0, y: 14, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.7, ease: EASE }}
                className="flex items-center gap-4 rounded-3xl border border-palm-600/25 bg-palm-100/60 p-4"
              >
                <span
                  aria-hidden="true"
                  className="h-12 w-12 shrink-0 rounded-2xl"
                  style={{ background: "radial-gradient(circle at 32% 28%, #c98a3c 0%, #8a4a1c 55%, #4f2710 100%)" }}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display font-semibold text-ink">{copy.steps.understoodDetail}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-palm-700">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-palm-600" />
                    {copy.steps.live}
                  </p>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
      <p className="mt-4 text-center text-xs leading-relaxed text-mute">{copy.illustration}</p>
    </div>
  );
}
