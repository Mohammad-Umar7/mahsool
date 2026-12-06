"use client";

import { useState, type FormEvent } from "react";
import { BellRing } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Choice, Field, Input } from "@/components/ui/field";
import { postJson } from "@/lib/http/post";
import { fill } from "@/lib/i18n";

/**
 * "Tell me about the next harvest." Nothing is stored until the visitor ticks
 * the consent box, and the sentence they agreed to is saved with their yes.
 */
export function FollowForm({ farmId, farmName, source }: { farmId: string; farmName: string; source: string }) {
  const { t, locale } = useI18n();
  const copy = t.shop.follow;
  const [channel, setChannel] = useState<"whatsapp" | "email">("whatsapp");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!consent) {
      setError(copy.errors.consent);
      return;
    }
    setBusy(true);
    setError(null);
    const answer = await postJson("/api/follows", { farmId, name, channel, contact, consent: true, source, locale });
    setBusy(false);
    if (answer.ok) setDone(true);
    else setError(answer.error === "invalid" ? copy.errors.invalid : copy.errors.generic);
  };

  if (done) {
    return (
      <div className="flex items-start gap-4 rounded-3xl bg-sun-100 p-6 text-ink">
        <BellRing aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0 text-sun-600" />
        <p className="text-lg font-medium leading-relaxed">{copy.done}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Choice
        name="follow-channel"
        legend={copy.channel}
        value={channel}
        onChange={(value) => {
          setChannel(value);
          setContact("");
        }}
        options={[
          { value: "whatsapp", label: copy.whatsapp },
          { value: "email", label: copy.email },
        ]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={copy.name}>
          <Input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required minLength={2} />
        </Field>
        <Field label={channel === "email" ? copy.emailLabel : copy.phoneLabel}>
          <Input
            key={channel}
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            type={channel === "email" ? "email" : "tel"}
            inputMode={channel === "email" ? "email" : "tel"}
            autoComplete={channel === "email" ? "email" : "tel"}
            dir="ltr"
            placeholder={channel === "email" ? "you@example.com" : "050 123 4567"}
            required
          />
        </Field>
      </div>
      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-ink-2">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-palm-600"
        />
        <span>{fill(copy.consent, { farm: farmName })}</span>
      </label>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div>
        <Button type="submit" variant="primary" size="lg" disabled={busy}>
          {busy ? copy.sending : copy.submit}
        </Button>
      </div>
    </form>
  );
}
