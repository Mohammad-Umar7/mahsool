"use client";

import { motion, useReducedMotion } from "motion/react";
import { AgentBadge } from "@/components/agents/agent-badge";
import { useI18n } from "@/components/i18n-provider";
import { Chip } from "@/components/ui/chip";
import { ROSTER } from "@/lib/agents/roster";
import { pick } from "@/lib/i18n";

const EASE = [0.16, 1, 0.3, 1] as const;
const TEAM = ["tajir", "mandoob", "mawsim", "mudheef"] as const;
/* Where each branch lands, as a share of the row's width. */
const LANDINGS = [125, 375, 625, 875];

/** The orchestrator at the head of the room, and the four it hands work to. */
export function AgentMajlis() {
  const { locale, t } = useI18n();
  const copy = t.home.agents;
  const reduce = useReducedMotion();

  return (
    <div>
      <motion.div
        initial={{ opacity: 0, y: reduce ? 0 : 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "0px 0px -15% 0px" }}
        transition={{ duration: 0.9, ease: EASE }}
        className="mx-auto flex max-w-md items-center gap-4 rounded-full border border-white/15 bg-white/[0.06] p-3 pe-7"
      >
        <AgentBadge agent="majlis" size="lg" className="!bg-sun-500 !text-ink" pulse />
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold text-white">{copy.orchestrator}</p>
          <p className="text-sm leading-snug text-white/60">{copy.orchestratorRole}</p>
        </div>
      </motion.div>

      {/* The hand-overs: four lines on a wide screen, one on a narrow one. */}
      <svg aria-hidden="true" viewBox="0 0 1000 90" preserveAspectRatio="none" className="hidden h-20 w-full lg:block">
        {LANDINGS.map((x, index) => (
          <motion.path
            key={x}
            d={`M500 0 C500 55, ${x} 30, ${x} 90`}
            fill="none"
            stroke="rgb(255 255 255 / 0.28)"
            strokeWidth={1.5}
            strokeDasharray="4 7"
            vectorEffect="non-scaling-stroke"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: "0px 0px -15% 0px" }}
            transition={{ duration: 0.8, delay: 0.35 + index * 0.12 }}
          />
        ))}
      </svg>
      <div aria-hidden="true" className="mx-auto h-10 w-px border-s border-dashed border-white/30 lg:hidden" />

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TEAM.map((key, index) => (
          <motion.li
            key={key}
            initial={{ opacity: 0, y: reduce ? 0 : 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "0px 0px -10% 0px" }}
            transition={{ duration: 0.9, delay: 0.5 + index * 0.12, ease: EASE }}
            className="flex h-full flex-col rounded-3xl border border-white/10 bg-white/[0.04] p-6"
          >
            <AgentBadge agent={key} size="lg" />
            <p className="mt-5 font-display text-xl font-semibold text-white">{pick(locale, ROSTER[key].name.en, ROSTER[key].name.ar)}</p>
            <p className="mt-2 flex-1 text-[0.95rem] leading-relaxed text-white/65">{copy.lines[key]}</p>
            <Chip tone="glass" className="mt-5 self-start">
              {ROSTER[key].serves === "farmer" ? copy.farmerSide : copy.visitorSide}
            </Chip>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
