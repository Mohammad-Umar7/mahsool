"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, CornerDownRight } from "lucide-react";
import { AgentBadge } from "@/components/agents/agent-badge";
import { useI18n } from "@/components/i18n-provider";
import { Chip } from "@/components/ui/chip";
import { StepList } from "@/components/voice/live-steps";
import { ROSTER } from "@/lib/agents/roster";
import type { PublicRun } from "@/lib/agents/trace";
import type { LiveStep } from "@/lib/agents/types";
import { fill, pick } from "@/lib/i18n";
import { cn } from "@/lib/utils/cn";

const STATUS_TONE = {
  running: "sky",
  completed: "palm",
  waiting_approval: "sun",
  failed: "dune",
  stopped: "neutral",
} as const;

function Quote({ label, text }: { label: string; text: string }) {
  return (
    <p className="text-[0.95rem] leading-relaxed text-ink-2" dir="auto">
      <span className="me-2 font-mono text-[0.7rem] uppercase tracking-widest text-mute">{label}</span>
      {text}
    </p>
  );
}

function RunCard({ run, child }: { run: PublicRun; child?: boolean }) {
  const { t, locale } = useI18n();
  const copy = t.ops.feed;
  const [open, setOpen] = useState(!child);
  const [reasoning, setReasoning] = useState(false);
  const steps: LiveStep[] = run.steps.map((step) => ({
    runId: run.id,
    agent: run.agent,
    idx: step.idx,
    kind: step.kind,
    name: step.name,
    ok: step.ok,
    note: step.note,
    outcome: step.outcome,
  }));
  const heard = run.steps.find((step) => step.kind === "input")?.text ?? null;
  const said = [...run.steps].reverse().find((step) => step.kind === "say")?.text ?? null;
  const thoughts = run.steps.filter((step) => step.kind === "thinking" && step.text).map((step) => step.text!);
  const started = new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    numberingSystem: "latn",
  }).format(new Date(run.startedAt));
  // The farm brief the agent was handed is long; the trace shows only what was said to it.
  const heardShort = heard ? heard.split(/\n\n(?:The farmer says[^\n]*|Brief from Majlis:|Note from the system:[^\n]*|The visitor writes:)\n?/).pop()!.trim() : null;

  return (
    <article className={cn("rounded-3xl border border-line bg-card", child ? "bg-paper/60" : "shadow-soft")}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-4 text-start sm:p-5"
      >
        {child ? <CornerDownRight aria-hidden="true" className="h-4 w-4 shrink-0 text-mute rtl:-scale-x-100" /> : null}
        <AgentBadge agent={run.agent} size={child ? "sm" : "md"} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-display text-[1.05rem] font-semibold">{ROSTER[run.agent].name[locale]}</span>
            <Chip tone={STATUS_TONE[run.status]} dot>
              {copy.status[run.status]}
            </Chip>
            {run.farm?.isDemo ? <Chip>{t.common.demo.chip}</Chip> : null}
          </p>
          <p className="mt-0.5 truncate text-sm text-mute">
            {run.farm ? pick(locale, run.farm.nameEn, run.farm.nameAr) : copy.noFarm} · <span suppressHydrationWarning>{started}</span>
            {run.ms !== null ? ` · ${fill(copy.seconds, { n: (run.ms / 1000).toFixed(1) })}` : ""}
            {run.tokens > 0 ? ` · ${fill(copy.tokens, { n: run.tokens.toLocaleString("en") })}` : ""}
          </p>
        </div>
        <ChevronDown aria-hidden="true" className={cn("h-5 w-5 shrink-0 text-mute transition-transform", open ? "rotate-180" : "")} />
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-4 border-t border-line p-4 sm:p-5">
              {(pick(locale, run.summary.en, run.summary.ar) || "").trim() ? (
                <p className="font-medium text-ink">{pick(locale, run.summary.en, run.summary.ar)}</p>
              ) : null}
              {heardShort ? <Quote label={copy.heard} text={heardShort} /> : null}
              <StepList steps={steps} compact />
              {said ? <Quote label={copy.said} text={said} /> : null}
              {!heard && !said && run.farm && !run.farm.isDemo ? <p className="text-sm text-mute">{copy.hidden}</p> : null}
              {thoughts.length > 0 ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setReasoning((value) => !value)}
                    aria-expanded={reasoning}
                    className="text-sm font-medium text-mute underline decoration-dotted underline-offset-4 hover:text-ink"
                  >
                    {copy.reasoning}
                  </button>
                  {reasoning ? (
                    <div className="mt-2 space-y-2 rounded-2xl bg-paper p-4 text-sm leading-relaxed text-ink-2">
                      {thoughts.map((thought, index) => (
                        <p key={index} className="whitespace-pre-line" dir="auto">
                          {thought}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
              <p className="font-mono text-[0.7rem] text-mute" dir="ltr">
                {run.model} · {run.id}
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </article>
  );
}

/**
 * The trace, newest first. A run started by another agent sits under it.
 * `live` keeps the public feed fresh; the host passes its own full list instead.
 */
export function RunFeed({ initial, live }: { initial: PublicRun[]; live?: boolean }) {
  const { t } = useI18n();
  const copy = t.ops.feed;
  const [runs, setRuns] = useState(initial);

  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/agents/runs", { cache: "no-store" });
        const data = (await response.json()) as { ok: boolean; runs?: PublicRun[] };
        if (data.ok && data.runs) setRuns(data.runs);
      } catch {
        /* keep the last good list */
      }
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [live]);

  if (runs.length === 0) {
    return <p className="rounded-3xl border border-dashed border-line p-10 text-center leading-relaxed text-mute">{copy.empty}</p>;
  }
  const ids = new Set(runs.map((run) => run.id));
  const roots = runs.filter((run) => !run.parentRunId || !ids.has(run.parentRunId));
  return (
    <div className="grid gap-4">
      {roots.map((run) => (
        <div key={run.id} className="grid gap-2">
          <RunCard run={run} />
          {runs
            .filter((candidate) => candidate.parentRunId === run.id)
            .map((candidate) => (
              <div key={candidate.id} className="ms-6 sm:ms-10">
                <RunCard run={candidate} child />
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}
