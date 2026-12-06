"use client";

import { useState } from "react";
import { Check, ExternalLink } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Chip } from "@/components/ui/chip";
import type { DeskOutbox } from "@/lib/agents/desk";
import { fill } from "@/lib/i18n";

const TONE: Record<DeskOutbox["status"], "sun" | "palm" | "dune" | "neutral"> = {
  draft: "neutral",
  ready: "sun",
  sent: "palm",
  failed: "dune",
  blocked: "neutral",
};

function Message({ message, onSent }: { message: DeskOutbox; onSent: (id: string) => Promise<boolean> }) {
  const { t } = useI18n();
  const copy = t.voice.outbox;
  const [busy, setBusy] = useState(false);
  return (
    <li className="rounded-3xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-ink-2">
          {copy.purpose[message.purpose]} · {fill(copy.to, { name: message.to })}
        </p>
        <Chip tone={TONE[message.status]} dot>
          {copy.status[message.status]}
        </Chip>
      </div>
      <p className="mt-3 line-clamp-5 whitespace-pre-line text-[0.98rem] leading-relaxed text-ink" dir="auto">
        {message.body}
      </p>
      {message.reason && message.status !== "ready" ? <p className="mt-2 text-sm text-mute">{message.reason}</p> : null}
      {message.sendLink ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={message.sendLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-palm-600 px-5 font-display text-[0.95rem] font-medium text-white transition hover:bg-palm-500"
          >
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
            {copy.open}
          </a>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onSent(message.id);
              setBusy(false);
            }}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 font-display text-[0.95rem] font-medium text-ink transition hover:border-ink/30 disabled:opacity-50"
          >
            <Check aria-hidden="true" className="h-4 w-4" />
            {copy.markSent}
          </button>
        </div>
      ) : null}
    </li>
  );
}

/**
 * Messages the farmer approved. Nothing here was sent by itself unless a
 * provider is connected; each one opens in the farmer's own app to send.
 */
export function OutboxPanel({
  messages,
  emailConnected,
  onSent,
}: {
  messages: DeskOutbox[];
  emailConnected: boolean;
  onSent: (id: string) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const copy = t.voice.outbox;
  if (messages.length === 0) {
    return <p className="rounded-3xl border border-dashed border-line p-8 text-center leading-relaxed text-mute">{copy.empty}</p>;
  }
  return (
    <div>
      <p className="mb-4 text-sm leading-relaxed text-mute">{emailConnected ? copy.introEmail : copy.intro}</p>
      <ul className="grid gap-3">
        {messages.map((message) => (
          <Message key={message.id} message={message} onSent={onSent} />
        ))}
      </ul>
    </div>
  );
}
