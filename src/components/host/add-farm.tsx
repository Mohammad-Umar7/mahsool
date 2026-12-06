"use client";

import { useState, type FormEvent } from "react";
import { Sprout } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { LIWA_VILLAGES } from "@/lib/domain/liwa";
import { pick } from "@/lib/i18n";

const EMPTY = {
  nameEn: "",
  nameAr: "",
  village: "mezairaa",
  farmerName: "",
  farmerPhone: "",
  taglineEn: "",
  taglineAr: "",
  palms: "",
  delivery: "25",
};

/** Bring a real farm on. It starts with an empty shelf; the farmer fills it by talking. */
export function AddFarm({ onCreated }: { onCreated: (slug: string) => void }) {
  const { locale, t } = useI18n();
  const copy = t.ops.host.add;
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const set = (key: keyof typeof EMPTY) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const ready = form.nameEn.trim().length > 1 && form.nameAr.trim().length > 1 && form.farmerName.trim().length > 1;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setNote(null);
    const palms = Number(form.palms);
    const delivery = Number(form.delivery);
    try {
      const response = await fetch("/api/host/farms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          nameEn: form.nameEn,
          nameAr: form.nameAr,
          village: form.village,
          farmerName: form.farmerName,
          farmerPhone: form.farmerPhone.trim() || null,
          taglineEn: form.taglineEn || undefined,
          taglineAr: form.taglineAr || undefined,
          palmCount: form.palms.trim() && Number.isInteger(palms) && palms > 0 ? palms : null,
          deliveryAed: form.delivery.trim() && Number.isFinite(delivery) ? delivery : undefined,
        }),
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean; farm?: { slug: string } } | null;
      if (response.ok && data?.farm) {
        setForm(EMPTY);
        setNote({ ok: true, text: copy.done });
        onCreated(data.farm.slug);
      } else {
        setNote({ ok: false, text: copy.invalid });
      }
    } catch {
      setNote({ ok: false, text: copy.invalid });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-3xl border border-line bg-card p-6 md:p-8">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-palm-100 text-palm-700">
        <Sprout aria-hidden="true" className="h-5 w-5" />
      </span>
      <h3 className="mt-4 font-display text-xl font-semibold text-ink">{copy.title}</h3>
      <p className="mt-1 text-mute">{copy.body}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Field label={copy.nameEn}>
          <Input value={form.nameEn} onChange={set("nameEn")} dir="ltr" maxLength={60} required />
        </Field>
        <Field label={copy.nameAr}>
          <Input value={form.nameAr} onChange={set("nameAr")} dir="rtl" lang="ar" maxLength={60} required />
        </Field>
        <Field label={copy.village}>
          <Select value={form.village} onChange={set("village")}>
            {LIWA_VILLAGES.map((village) => (
              <option key={village.key} value={village.key}>
                {pick(locale, village.nameEn, village.nameAr)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={copy.farmerName}>
          <Input value={form.farmerName} onChange={set("farmerName")} dir="rtl" lang="ar" maxLength={60} required />
        </Field>
        <Field label={copy.farmerPhone}>
          <Input value={form.farmerPhone} onChange={set("farmerPhone")} dir="ltr" inputMode="tel" placeholder="05x xxx xxxx" maxLength={24} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={copy.palms}>
            <Input value={form.palms} onChange={set("palms")} dir="ltr" inputMode="numeric" maxLength={6} />
          </Field>
          <Field label={copy.delivery}>
            <Input value={form.delivery} onChange={set("delivery")} dir="ltr" inputMode="decimal" maxLength={5} />
          </Field>
        </div>
        <Field label={copy.taglineEn} className="sm:col-span-2">
          <Input value={form.taglineEn} onChange={set("taglineEn")} dir="ltr" maxLength={140} />
        </Field>
        <Field label={copy.taglineAr} className="sm:col-span-2">
          <Input value={form.taglineAr} onChange={set("taglineAr")} dir="rtl" lang="ar" maxLength={140} />
        </Field>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Button type="submit" variant="palm" size="lg" disabled={!ready || busy}>
          {busy ? copy.creating : copy.submit}
        </Button>
        {note ? (
          <p role="status" className={`text-sm ${note.ok ? "text-palm-700" : "text-danger"}`}>
            {note.text}
          </p>
        ) : null}
      </div>
    </form>
  );
}
