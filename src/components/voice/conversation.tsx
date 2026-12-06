"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Keyboard, Mic } from "lucide-react";
import { AgentBadge } from "@/components/agents/agent-badge";
import { useI18n } from "@/components/i18n-provider";
import type { DeskMessage } from "@/lib/agents/desk";
import { ROSTER } from "@/lib/agents/roster";
import type { LiveStep } from "@/lib/agents/types";
import { fill } from "@/lib/i18n";
import { cn } from "@/lib/utils/cn";
import { StepList, useStepRows } from "./live-steps";

const EASE = [0.16, 1, 0.3, 1] as const;

/** What the farmer said: dark, on his side of the screen. */
export function FarmerBubble({ text, via, pending }: { text: string; via: "voice" | "text" | "system"; pending?: boolean }) {
  const Icon = via === "voice" ? Mic : Keyboard;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: pending ? 0.75 : 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="flex justify-end"
    >
      <div className="max-w-[88%] rounded-3xl rounded-ee-lg bg-ink px-5 py-3.5 text-paper">
        <p className="text-[1.08rem] leading-relaxed" dir="auto">
          {text}
        </p>
        <Icon aria-hidden="true" className="mt-1.5 h-3.5 w-3.5 opacity-50" />
      </div>
    </motion.div>
  );
}

function Trace({ steps }: { steps: LiveStep[] }) {
  const { t } = useI18n();
  const copy = t.voice.work;
  const [open, setOpen] = useState(false);
  const rows = useStepRows(steps);
  if (rows.length === 0) return null;
  return (
    <div className="mt-3 border-t border-line pt-3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex items-center gap-1.5 text-sm font-medium text-mute transition hover:text-ink"
      >
        {copy.trace} · {fill(copy.steps, { n: rows.length })}
        <ChevronDown aria-hidden="true" className={cn("h-4 w-4 transition-transform", open ? "rotate-180" : "")} />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="pt-3">
              <StepList steps={steps} compact />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/** What an agent answered: a card with the agent's own mark. A system line is drawn plainly. */
export function AgentBubble({ message, steps }: { message: DeskMessage; steps?: LiveStep[] }) {
  const { locale } = useI18n();
  if (message.via === "system" || !message.agent) {
    return (
      <motion.p
        layout
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="mx-auto max-w-[92%] rounded-2xl border border-dashed border-line px-4 py-3 text-center text-[0.95rem] leading-relaxed text-mute"
        dir="auto"
      >
        {message.text}
      </motion.p>
    );
  }
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="flex items-start gap-3"
    >
      <AgentBadge agent={message.agent} className="mt-1" />
      <div className="min-w-0 max-w-[88%] rounded-3xl rounded-ss-lg border border-line bg-card px-5 py-3.5 shadow-soft">
        <p className="text-xs font-medium text-mute">{ROSTER[message.agent].name[locale]}</p>
        <p className="mt-1 whitespace-pre-line text-[1.08rem] leading-relaxed text-ink" dir="auto">
          {message.text}
        </p>
        {steps ? <Trace steps={steps} /> : null}
      </div>
    </motion.div>
  );
}
