"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

/** The one door into the host area: the passcode set on the server. */
export function HostLogin() {
  const { t } = useI18n();
  const copy = t.ops.host;
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!passcode.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/host/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      if (response.ok) {
        router.refresh();
        return;
      }
      setError(response.status === 429 ? copy.rate : copy.wrong);
    } catch {
      setError(copy.wrong);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-10 max-w-sm rounded-3xl border border-line bg-card p-6 shadow-soft">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-oasis-950 text-sun-400">
        <KeyRound aria-hidden="true" className="h-5 w-5" />
      </span>
      <Field label={copy.passcode} error={error} className="mt-5">
        <Input
          type="password"
          autoComplete="current-password"
          value={passcode}
          onChange={(event) => setPasscode(event.target.value)}
          dir="ltr"
          autoFocus
        />
      </Field>
      <Button type="submit" size="lg" className="mt-5 w-full" disabled={busy || !passcode.trim()}>
        {copy.enter}
      </Button>
    </form>
  );
}
