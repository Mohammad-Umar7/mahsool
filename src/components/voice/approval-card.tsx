"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Check, X } from "lucide-react";
import { AgentBadge } from "@/components/agents/agent-badge";
import { useI18n } from "@/components/i18n-provider";
import type { DeskApproval } from "@/lib/agents/desk";
import { ROSTER } from "@/lib/agents/roster";
import { fill } from "@/lib/i18n";

/**
 * A question from an agent that only the farmer can answer. Two big buttons.
 * On yes, code applies exactly what the card says; the model is not asked again.
 */
export function ApprovalCard({
  approval,
  onDecide,
}: {
  approval: DeskApproval;
  onDecide: (id: string, decision: "approve" | "reject") => Promise<unknown>;
}) {
  const { t, locale } = useI18n();
  const copy = t.voice.approvals;
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const kinds = copy.kinds as Record<string, string>;

  const decide = async (decision: "approve" | "reject") => {
    if (busy) return;
    setBusy(decision);
    await onDecide(approval.id, decision);
    setBusy(null);
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="overflow-hidden rounded-3xl border-2 border-sun-400 bg-sun-100 shadow-soft"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <AgentBadge agent={approval.agent} size="sm" />
          <p className="text-sm font-medium text-sun-600">
            {kinds[approval.kind] ?? approval.kind} · {fill(copy.askedBy, { agent: ROSTER[approval.agent].name[locale] })}
          </p>
        </div>
        <p className="mt-4 font-display text-[1.35rem] font-medium leading-snug text-ink sm:text-2xl" dir="auto">
          {locale === "ar" ? approval.questionAr : approval.questionEn}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-px bg-sun-400/60">
        <button
          type="button"
          onClick={() => decide("approve")}
          disabled={busy !== null}
          className="flex h-16 items-center justify-center gap-2 bg-palm-600 font-display text-xl font-semibold text-white transition hover:bg-palm-500 active:scale-[0.98] disabled:opacity-60"
        >
          <Check aria-hidden="true" className="h-6 w-6" />
          {copy.yes}
        </button>
        <button
          type="button"
          onClick={() => decide("reject")}
          disabled={busy !== null}
          className="flex h-16 items-center justify-center gap-2 bg-card font-display text-xl font-semibold text-ink transition hover:bg-paper active:scale-[0.98] disabled:opacity-60"
        >
          <X aria-hidden="true" className="h-6 w-6" />
          {copy.no}
        </button>
      </div>
    </motion.article>
  );
}
