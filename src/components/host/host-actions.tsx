"use client";

import { useState } from "react";
import { LogOut, Play, RotateCcw } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { fill } from "@/lib/i18n";

/** The three things the host can set off by hand. */
export function HostActions({ onChanged }: { onChanged: () => void }) {
  const { t } = useI18n();
  const copy = t.ops.host;
  const [busy, setBusy] = useState<"tick" | "reset" | null>(null);
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function post<T>(path: string): Promise<T | null> {
    try {
      const response = await fetch(path, { method: "POST" });
      if (!response.ok) return null;
      return (await response.json()) as T;
    } catch {
      return null;
    }
  }

  async function tick() {
    setBusy("tick");
    setNote(null);
    const result = await post<{ offline: boolean; handled: number; waiting: number }>("/api/host/tick");
    if (result) setNote(result.offline ? copy.actions.offline : fill(copy.actions.ticked, { n: result.handled, w: result.waiting }));
    setBusy(null);
    onChanged();
  }

  async function reset() {
    setBusy("reset");
    setNote(null);
    const result = await post<{ farms: number }>("/api/host/reset-demo");
    if (result) setNote(copy.actions.resetDone);
    setSure(false);
    setBusy(null);
    onChanged();
  }

  async function logout() {
    await post("/api/host/logout");
    onChanged();
  }

  return (
    <div className="rounded-3xl border border-line bg-card p-6 md:p-8">
      <h3 className="font-display text-xl font-semibold text-ink">{copy.actions.title}</h3>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={tick} disabled={busy !== null}>
          <Play aria-hidden="true" className="h-4 w-4" />
          {copy.actions.tick}
        </Button>
        {sure ? (
          <Button variant="sun" onClick={reset} disabled={busy !== null}>
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
            {copy.actions.resetSure}
          </Button>
        ) : (
          <Button variant="outline" onClick={() => setSure(true)} disabled={busy !== null}>
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
            {copy.actions.reset}
          </Button>
        )}
        <Button variant="ghost" onClick={logout} disabled={busy !== null}>
          <LogOut aria-hidden="true" className="h-4 w-4 rtl:-scale-x-100" />
          {copy.logout}
        </Button>
      </div>
      {note ? (
        <p role="status" className="mt-4 text-sm text-ink-2">
          {note}
        </p>
      ) : null}
    </div>
  );
}
