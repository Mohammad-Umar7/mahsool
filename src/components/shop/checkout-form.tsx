"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { useHref, useI18n } from "@/components/i18n-provider";
import { Button, LinkButton } from "@/components/ui/button";
import { Choice, Field, Input, Select, Textarea } from "@/components/ui/field";
import { cartSubtotalFils, useCart, useCartHydrated } from "@/lib/cart/store";
import { EMIRATES } from "@/lib/domain/liwa";
import { postJson } from "@/lib/http/post";
import { fill, pick } from "@/lib/i18n";
import { formatAed } from "@/lib/utils/money";

type Fulfilment = "delivery" | "pickup";
type Payment = "cash_on_delivery" | "bank_transfer";

export function CheckoutForm() {
  const { t, locale } = useI18n();
  const href = useHref();
  const router = useRouter();
  const copy = t.shop.checkout;
  const hydrated = useCartHydrated();
  const lines = useCart((state) => state.lines);
  const source = useCart((state) => state.source);
  const clear = useCart((state) => state.clear);
  const setQty = useCart((state) => state.setQty);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [emirate, setEmirate] = useState("abu_dhabi");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [fulfilment, setFulfilment] = useState<Fulfilment>("delivery");
  const [payment, setPayment] = useState<Payment>("cash_on_delivery");
  const [follow, setFollow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field?: string; text: string } | null>(null);

  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-ink/[0.04]" aria-hidden="true" />;

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-start gap-6 rounded-3xl border border-line bg-card p-10">
        <p className="display-md">{copy.errors.empty}</p>
        <LinkButton href={href("/farms")} variant="primary" size="lg" arrow>
          {t.shop.cart.emptyCta}
        </LinkButton>
      </div>
    );
  }

  const first = lines[0]!;
  const farmName = pick(locale, first.farmNameEn, first.farmNameAr);
  const subtotal = cartSubtotalFils(lines);
  const delivery = fulfilment === "delivery" ? first.farmDeliveryFils : 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const answer = await postJson<{ code: string }>("/api/orders", {
      farmId: first.farmId,
      lines: lines.map((line) => ({ productId: line.productId, qty: line.qty })),
      customer: { name, phone, email: email || null, emirate },
      fulfilment,
      address: fulfilment === "delivery" ? address : null,
      notes: notes || null,
      payment,
      source: source ?? "web",
      follow: follow ? { channel: email ? "email" : "whatsapp" } : null,
      locale,
    });
    if (answer.ok) {
      clear();
      router.push(href(`/order/${answer.code}?placed=1`));
      return;
    }
    setBusy(false);
    const errors = copy.errors as Record<string, string>;
    if (answer.error === "out_of_stock") {
      const available = Number(answer.available ?? 0);
      if (typeof answer.productId === "string") setQty(answer.productId, available);
      setError({ text: fill(errors.out_of_stock!, { n: available, name: String(answer.name ?? "") }) });
      return;
    }
    const field = ["phone", "email", "address"].includes(answer.error) ? answer.error : undefined;
    setError({ field, text: errors[answer.error] ?? errors.generic! });
  };

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_24rem]">
      <div className="grid gap-5 rounded-3xl border border-line bg-card p-6 sm:p-8">
        {first.farmIsDemo ? (
          <p role="note" className="rounded-2xl bg-sun-100 p-4 text-[0.95rem] leading-relaxed text-ink">
            {copy.demoNotice}
          </p>
        ) : null}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={copy.name}>
            <Input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required minLength={2} />
          </Field>
          <Field label={copy.phone} hint={copy.phoneHint} error={error?.field === "phone" ? error.text : null}>
            <Input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              required
            />
          </Field>
        </div>
        <Field label={copy.email} error={error?.field === "email" ? error.text : null}>
          <Input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" dir="ltr" />
        </Field>

        <Choice
          name="fulfilment"
          legend={copy.fulfilment}
          value={fulfilment}
          onChange={setFulfilment}
          options={[
            { value: "delivery", label: copy.delivery, note: formatAed(first.farmDeliveryFils, locale) },
            { value: "pickup", label: copy.pickup },
          ]}
        />

        {fulfilment === "delivery" ? (
          <div className="grid gap-5 sm:grid-cols-[14rem_1fr]">
            <Field label={copy.emirate}>
              <Select value={emirate} onChange={(event) => setEmirate(event.target.value)}>
                {EMIRATES.map((item) => (
                  <option key={item.key} value={item.key}>
                    {pick(locale, item.en, item.ar)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={copy.address} hint={copy.addressHint} error={error?.field === "address" ? error.text : null}>
              <Input
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                autoComplete="street-address"
                required
                minLength={6}
              />
            </Field>
          </div>
        ) : null}

        <Choice
          name="payment"
          legend={copy.payment}
          value={payment}
          onChange={setPayment}
          options={[
            { value: "cash_on_delivery", label: copy.cod },
            { value: "bank_transfer", label: copy.bank },
          ]}
        />
        <p className="flex items-start gap-2 text-sm text-mute">
          <Lock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          {copy.paymentNote}
        </p>

        <Field label={copy.notes}>
          <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={400} />
        </Field>

        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-paper p-4 text-sm leading-relaxed text-ink-2">
          <input
            type="checkbox"
            checked={follow}
            onChange={(event) => setFollow(event.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-palm-600"
          />
          <span>
            <span className="block font-medium text-ink">{copy.follow}</span>
            {fill(copy.consent, { farm: farmName })}
          </span>
        </label>
      </div>

      <aside className="h-fit rounded-3xl border border-line bg-card p-6 lg:sticky lg:top-24">
        <h2 className="font-display text-lg font-semibold">{copy.summary}</h2>
        <p className="mt-1 text-sm text-mute">{fill(t.shop.cart.from, { farm: farmName })}</p>
        <ul className="mt-4 space-y-3 border-y border-line py-4 text-[0.95rem]">
          {lines.map((line) => (
            <li key={line.productId} className="flex justify-between gap-3">
              <span className="min-w-0">
                <span className="font-mono text-sm text-mute">{line.qty} ×</span> {pick(locale, line.nameEn, line.nameAr)}
              </span>
              <span className="shrink-0 font-medium">{formatAed(line.priceFils * line.qty, locale)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 text-[0.95rem]">
          <div className="flex justify-between">
            <dt className="text-mute">{t.shop.cart.subtotal}</dt>
            <dd>{formatAed(subtotal, locale)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-mute">{t.shop.cart.delivery}</dt>
            <dd>{formatAed(delivery, locale)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-3 font-display text-xl font-semibold">
            <dt>{t.shop.cart.total}</dt>
            <dd>{formatAed(subtotal + delivery, locale)}</dd>
          </div>
        </dl>
        {error && !error.field ? (
          <p role="alert" className="mt-4 rounded-2xl bg-danger/10 p-3 text-sm text-danger">
            {error.text}
          </p>
        ) : null}
        <Button type="submit" variant="sun" size="lg" disabled={busy} className="mt-6 w-full">
          {busy ? copy.placing : copy.place}
        </Button>
      </aside>
    </form>
  );
}
