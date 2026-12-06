"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CalendarCheck } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { VISIT_SUGGESTION_EVENT, type VisitSuggestion } from "@/components/shop/concierge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { postJson } from "@/lib/http/post";
import { fill } from "@/lib/i18n";
import { cn } from "@/lib/utils/cn";

type Slot = "morning" | "afternoon" | "sunset";
const SLOTS: Slot[] = ["morning", "afternoon", "sunset"];

/** Ask the family for a visit. One group per slot; the farm confirms by phone. */
export function VisitForm({
  farmId,
  days,
  taken,
  maxParty,
}: {
  farmId: string;
  days: string[];
  taken: Array<{ day: string; slot: Slot }>;
  maxParty: number;
}) {
  const { t, locale } = useI18n();
  const copy = t.shop.visit;
  const [day, setDay] = useState(days[0] ?? "");
  const [slot, setSlot] = useState<Slot>("sunset");
  const [party, setParty] = useState(2);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [justTaken, setJustTaken] = useState<Array<{ day: string; slot: Slot }>>([]);

  // The farm's host can suggest a day and a time; the visitor still sends the request himself.
  useEffect(() => {
    const onSuggestion = (event: Event) => {
      const { day: suggestedDay, slot: suggestedSlot, partySize } = (event as CustomEvent<VisitSuggestion>).detail;
      if (days.includes(suggestedDay)) setDay(suggestedDay);
      setSlot(suggestedSlot);
      setParty(Math.min(maxParty, Math.max(1, partySize)));
    };
    window.addEventListener(VISIT_SUGGESTION_EVENT, onSuggestion);
    return () => window.removeEventListener(VISIT_SUGGESTION_EVENT, onSuggestion);
  }, [days, maxParty]);

  const isTaken = (candidate: Slot) =>
    [...taken, ...justTaken].some((entry) => entry.day === day && entry.slot === candidate);
  const dayLabel = (value: string) =>
    new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
      numberingSystem: "latn",
    }).format(new Date(`${value}T00:00:00Z`));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const answer = await postJson<{ code: string }>("/api/visits", {
      farmId,
      day,
      slot,
      partySize: party,
      notes,
      customer: { name, phone },
      locale,
    });
    setBusy(false);
    if (answer.ok) {
      setCode(answer.code);
      return;
    }
    if (answer.error === "slot_taken") setJustTaken((list) => [...list, { day, slot }]);
    const problems = copy.problems as Record<string, string>;
    setError(fill(problems[answer.error] ?? problems.generic!, { max: maxParty }));
  };

  if (code) {
    return (
      <div className="flex items-start gap-4 rounded-3xl bg-palm-100 p-6 text-palm-700">
        <CalendarCheck aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0" />
        <p className="text-lg font-medium leading-relaxed">{fill(copy.sent, { code })}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={copy.day}>
          <Select value={day} onChange={(event) => setDay(event.target.value)} required>
            {days.map((value) => (
              <option key={value} value={value}>
                {dayLabel(value)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={copy.party}>
          <Select value={party} onChange={(event) => setParty(Number(event.target.value))}>
            {Array.from({ length: maxParty }, (_, index) => index + 1).map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <fieldset>
        <legend className="mb-1.5 block text-sm font-medium text-ink-2">{copy.slot}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {SLOTS.map((candidate) => {
            const disabled = isTaken(candidate);
            const active = candidate === slot && !disabled;
            return (
              <button
                key={candidate}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => setSlot(candidate)}
                className={cn(
                  "rounded-2xl border px-4 py-3 text-start text-sm font-medium transition",
                  active ? "border-palm-600 bg-palm-100/60 ring-4 ring-palm-500/10" : "border-line bg-card hover:border-ink/25",
                  disabled ? "cursor-not-allowed text-mute line-through opacity-60" : "text-ink",
                )}
              >
                {copy.slots[candidate]}
                {disabled ? <span className="ms-2 no-underline">({copy.taken})</span> : null}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={copy.name}>
          <Input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required minLength={2} />
        </Field>
        <Field label={copy.phone}>
          <Input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            placeholder="050 123 4567"
            required
          />
        </Field>
      </div>
      <Field label={copy.notes}>
        <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={300} />
      </Field>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div>
        <Button type="submit" variant="palm" size="lg" disabled={busy || isTaken(slot)}>
          {busy ? copy.sending : copy.submit}
        </Button>
      </div>
    </form>
  );
}
