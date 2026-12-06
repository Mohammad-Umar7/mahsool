"use client";

import { motion, useReducedMotion } from "motion/react";
import { Check, Hand, MessagesSquare, Mic, ShieldCheck, Store, type LucideIcon } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";

const ICONS: LucideIcon[] = [Mic, MessagesSquare, Store, ShieldCheck, Hand, Check];
const TONES = [
  "bg-ink text-paper",
  "bg-ink text-paper",
  "bg-sun-500 text-ink",
  "bg-sky-500 text-white",
  "bg-dune-500 text-white",
  "bg-palm-600 text-white",
];
const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * The path of one voice note, drawn as six stops. They light up one after
 * another when the strip scrolls into view, with a line that grows between them.
 */
export function Flow() {
  const { t } = useI18n();
  const steps = t.ops.flow.steps;
  const reduce = useReducedMotion();
  return (
    <motion.ol
      initial={reduce ? "show" : "hidden"}
      whileInView="show"
      viewport={{ once: true, margin: "0px 0px -15% 0px" }}
      transition={{ staggerChildren: 0.28 }}
      className="relative grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-6"
    >
      {steps.map((step, index) => {
        const Icon = ICONS[index] ?? Check;
        return (
          <motion.li
            key={step.title}
            variants={{ hidden: { opacity: 0, y: 22 }, show: { opacity: 1, y: 0 } }}
            transition={{ duration: 0.7, ease: EASE }}
            className="relative"
          >
            <div className="flex items-center gap-3">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${TONES[index] ?? TONES[0]}`}>
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              {index < steps.length - 1 ? (
                <motion.span
                  aria-hidden="true"
                  variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1 } }}
                  transition={{ duration: 0.6, ease: EASE, delay: 0.15 }}
                  className="hidden h-px flex-1 origin-left bg-ink/25 lg:block rtl:origin-right"
                />
              ) : null}
            </div>
            <p className="mt-4 font-mono text-[0.7rem] tracking-widest text-mute">0{index + 1}</p>
            <h3 className="mt-1 font-display text-lg font-semibold leading-snug">{step.title}</h3>
            <p className="mt-1.5 text-[0.95rem] leading-relaxed text-mute">{step.body}</p>
          </motion.li>
        );
      })}
    </motion.ol>
  );
}
