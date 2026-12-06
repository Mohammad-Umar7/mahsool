"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, CircleAlert, Hand, ShieldAlert, ShieldCheck } from "lucide-react";
import { AgentBadge } from "@/components/agents/agent-badge";
import { useI18n } from "@/components/i18n-provider";
import { ruleLabel, toolLabel } from "@/lib/agents/labels";
import { ROSTER } from "@/lib/agents/roster";
import type { LiveStep } from "@/lib/agents/types";
import type { AgentKey } from "@/lib/db/schema";
import { fill } from "@/lib/i18n";
import { cn } from "@/lib/utils/cn";

type Row = {
  key: string;
  agent: AgentKey;
  tone: "plain" | "good" | "ask" | "bad";
  icon: "tool" | "rule" | "ask" | "handoff" | "error";
  title: string;
  detail: string | null;
};

/** Turn raw trace steps into the few lines a person wants to read. */
export function useStepRows(steps: LiveStep[]): Row[] {
  const { t, locale } = useI18n();
  const copy = t.voice.work;
  const rows: Row[] = [];
  for (const step of steps) {
    const key = `${step.runId}-${step.idx}`;
    const name = ROSTER[step.agent].name[locale];
    const note = step.note?.[locale] ?? null;
    if (step.kind === "handoff" && step.name && step.name in ROSTER) {
      rows.push({
        key,
        agent: step.agent,
        tone: "plain",
        icon: "handoff",
        title: fill(copy.handoff, { from: name, to: ROSTER[step.name as AgentKey].name[locale] }),
        detail: null,
      });
    } else if (step.kind === "tool_result" && step.name !== "handoff") {
      rows.push({
        key,
        agent: step.agent,
        tone: step.ok ? "good" : "bad",
        icon: step.ok ? "tool" : "error",
        title: fill(copy.tool, { agent: name, tool: toolLabel(step.name, locale) }),
        detail: note,
      });
    } else if (step.kind === "guardrail") {
      const asks = step.outcome === "needs_approval";
      rows.push({
        key,
        agent: step.agent,
        tone: !step.ok ? "bad" : asks ? "ask" : "good",
        icon: "rule",
        title: `${!step.ok ? copy.ruleBlocked : asks ? copy.ruleAsk : copy.rulePassed} · ${ruleLabel(step.name, locale)}`,
        detail: note,
      });
    } else if (step.kind === "approval") {
      rows.push({ key, agent: step.agent, tone: "ask", icon: "ask", title: copy.asked, detail: note });
    } else if (step.kind === "error") {
      rows.push({ key, agent: step.agent, tone: "bad", icon: "error", title: copy.failed, detail: null });
    }
  }
  return rows;
}

const ICONS = {
  tool: Check,
  rule: ShieldCheck,
  ask: Hand,
  handoff: ArrowRight,
  error: CircleAlert,
};

const TONES = {
  plain: "text-ink-2",
  good: "text-palm-700",
  ask: "text-sun-600",
  bad: "text-danger",
};

export function StepList({ steps, compact }: { steps: LiveStep[]; compact?: boolean }) {
  const rows = useStepRows(steps);
  return (
    <ol className={cn("grid", compact ? "gap-2" : "gap-3")}>
      <AnimatePresence initial={false}>
        {rows.map((row) => {
          const Icon = row.icon === "rule" && row.tone === "bad" ? ShieldAlert : ICONS[row.icon];
          return (
            <motion.li
              key={row.key}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="flex items-start gap-3"
            >
              <AgentBadge agent={row.agent} size="sm" soft />
              <div className="min-w-0 flex-1">
                <p className={cn("flex items-center gap-1.5 text-[0.92rem] font-medium leading-snug", TONES[row.tone])}>
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0 rtl:-scale-x-100" />
                  <span>{row.title}</span>
                </p>
                {row.detail ? <p className="mt-0.5 text-sm leading-relaxed text-mute">{row.detail}</p> : null}
              </div>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ol>
  );
}

/** The card shown while a run is in progress: who has the job now, and what has happened so far. */
export function LiveSteps({ steps }: { steps: LiveStep[] }) {
  const { t, locale } = useI18n();
  const copy = t.voice.work;
  const current = steps.length > 0 ? steps[steps.length - 1]!.agent : "majlis";
  const lastStep = steps[steps.length - 1];
  const doing =
    lastStep?.kind === "tool_call"
      ? fill(copy.tool, { agent: ROSTER[current].name[locale], tool: toolLabel(lastStep.name, locale) })
      : steps.length === 0
        ? copy.waiting
        : fill(copy.thinking, { agent: ROSTER[current].name[locale] });

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-3xl border border-line bg-card p-5 shadow-soft"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3">
        <AgentBadge agent={current} pulse />
        <div className="min-w-0">
          <p className="eyebrow">{copy.title}</p>
          <p className="mt-0.5 truncate font-display text-lg font-medium">
            {doing}
            <span aria-hidden="true" className="ms-1 inline-block animate-caret">
              …
            </span>
          </p>
        </div>
      </div>
      {steps.length > 0 ? (
        <div className="mt-4 border-t border-line pt-4">
          <StepList steps={steps} />
        </div>
      ) : null}
    </motion.div>
  );
}
