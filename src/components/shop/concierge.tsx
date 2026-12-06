"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, Check, SendHorizontal, ShoppingBag, X } from "lucide-react";
import { AgentBadge } from "@/components/agents/agent-badge";
import { useHref, useI18n } from "@/components/i18n-provider";
import { Chip } from "@/components/ui/chip";
import type { UiCard } from "@/lib/agents/types";
import { useCart } from "@/lib/cart/store";
import { postJson } from "@/lib/http/post";
import { fill, pick } from "@/lib/i18n";
import { cn } from "@/lib/utils/cn";
import { formatAed } from "@/lib/utils/money";

type Turn = { role: "visitor" | "host"; text: string; cards?: UiCard[] };

export type ConciergeProduct = {
  id: string;
  nameEn: string;
  nameAr: string;
  unitEn: string;
  unitAr: string;
  priceFils: number;
  stock: number;
};

type Farm = { id: string; slug: string; nameEn: string; nameAr: string; deliveryFils: number; isDemo: boolean };

const EASE = [0.16, 1, 0.3, 1] as const;

/** Tell the visit form on the same page which slot the host suggested. */
export const VISIT_SUGGESTION_EVENT = "mahsool:visit-suggestion";
export type VisitSuggestion = { day: string; slot: "morning" | "afternoon" | "sunset"; partySize: number };

function BasketCard({ card, farm, products }: { card: Extract<UiCard, { type: "basket" }>; farm: Farm; products: ConciergeProduct[] }) {
  const { t, locale } = useI18n();
  const href = useHref();
  const copy = t.concierge.basket;
  const add = useCart((state) => state.add);
  const [added, setAdded] = useState(false);
  const lines = card.items.map((item) => ({ item, product: products.find((product) => product.id === item.productId) }));
  const available = lines.filter((line) => line.product && line.product.stock > 0);
  const total = available.reduce((sum, line) => sum + line.product!.priceFils * line.item.qty, 0);

  const addAll = () => {
    for (const { item, product } of available) {
      add(
        {
          productId: product!.id,
          farmId: farm.id,
          farmSlug: farm.slug,
          farmNameEn: farm.nameEn,
          farmNameAr: farm.nameAr,
          farmDeliveryFils: farm.deliveryFils,
          farmIsDemo: farm.isDemo,
          nameEn: product!.nameEn,
          nameAr: product!.nameAr,
          unitEn: product!.unitEn,
          unitAr: product!.unitAr,
          priceFils: product!.priceFils,
          maxQty: product!.stock,
        },
        item.qty,
      );
    }
    setAdded(true);
  };

  return (
    <div className="rounded-2xl border border-line bg-paper p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-ink-2">
        <ShoppingBag aria-hidden="true" className="h-4 w-4 text-dune-600" />
        {copy.title}
      </p>
      <ul className="mt-2.5 space-y-1 text-[0.95rem]">
        {lines.map(({ item, product }) => (
          <li key={item.productId} className={cn("flex justify-between gap-3", product && product.stock > 0 ? "text-ink" : "text-mute line-through")}>
            <span>
              {item.qty} × {pick(locale, item.nameEn, item.nameAr)}
            </span>
            <span className="shrink-0 font-medium">
              {product && product.stock > 0 ? formatAed(product.priceFils * item.qty, locale) : copy.gone}
            </span>
          </li>
        ))}
      </ul>
      {available.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <span className="font-display text-lg font-semibold">{formatAed(total, locale)}</span>
          {added ? (
            <Link
              href={href("/cart")}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-palm-100 px-4 text-sm font-medium text-palm-700"
            >
              <Check aria-hidden="true" className="h-4 w-4" />
              {copy.added} · {copy.view}
            </Link>
          ) : (
            <button
              type="button"
              onClick={addAll}
              className="h-10 rounded-full bg-ink px-4 font-display text-sm font-medium text-paper transition hover:bg-oasis-800 active:scale-[0.97]"
            >
              {copy.add}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

function VisitCard({ card, onUse }: { card: Extract<UiCard, { type: "visit" }>; onUse: () => void }) {
  const { t, locale } = useI18n();
  const copy = t.concierge.visit;
  const day = new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    numberingSystem: "latn",
  }).format(new Date(`${card.day}T00:00:00Z`));
  return (
    <div className="rounded-2xl border border-line bg-paper p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-ink-2">
        <CalendarDays aria-hidden="true" className="h-4 w-4 text-palm-600" />
        {copy.title}
      </p>
      <p className="mt-2 text-[0.98rem] font-medium text-ink">
        {fill(copy.line, { day, slot: t.shop.visit.slots[card.slot], n: card.partySize })}
      </p>
      <button
        type="button"
        onClick={() => {
          const detail: VisitSuggestion = { day: card.day, slot: card.slot, partySize: card.partySize };
          window.dispatchEvent(new CustomEvent(VISIT_SUGGESTION_EVENT, { detail }));
          document.getElementById("visit")?.scrollIntoView({ behavior: "smooth", block: "start" });
          onUse();
        }}
        className="mt-3 h-10 rounded-full bg-ink px-4 font-display text-sm font-medium text-paper transition hover:bg-oasis-800 active:scale-[0.97]"
      >
        {copy.use}
      </button>
    </div>
  );
}

/**
 * Mudheef, the farm's host, for visitors. It can read the shop and suggest a
 * basket or a visit; the visitor is the one who orders or books.
 */
export function Concierge({ farm, products, online }: { farm: Farm; products: ConciergeProduct[]; online: boolean }) {
  const { t, locale } = useI18n();
  const copy = t.concierge;
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const thread = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const farmName = pick(locale, farm.nameEn, farm.nameAr);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [turns.length, busy]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const ask = async (message: string) => {
    const text = message.trim();
    if (!text || busy || !online) return;
    setBusy(true);
    setError(null);
    setDraft("");
    setTurns((list) => [...list, { role: "visitor", text }]);
    const answer = await postJson<{ threadId: string; reply: string; cards: UiCard[] }>("/api/concierge", {
      farmId: farm.id,
      threadId: thread.current,
      message: text,
      locale,
    });
    setBusy(false);
    if (answer.ok) {
      thread.current = answer.threadId;
      setTurns((list) => [...list, { role: "host", text: answer.reply, cards: answer.cards }]);
    } else {
      setError(answer.error === "rate" ? copy.errors.rate : answer.error === "offline" ? copy.offline : copy.errors.generic);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(draft);
  };

  return (
    <div data-concierge="">
      <AnimatePresence>
        {open ? (
          <motion.section
            key="panel"
            role="dialog"
            aria-label={copy.open}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="fixed inset-x-3 bottom-3 z-40 flex max-h-[min(40rem,calc(100dvh-5.5rem))] flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-lift sm:inset-x-auto sm:end-6 sm:bottom-6 sm:w-[25rem]"
          >
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div className="flex items-center gap-3">
                <AgentBadge agent="mudheef" />
                <div>
                  <p className="font-display text-[1.05rem] font-semibold leading-tight">{copy.title}</p>
                  <p className="text-xs text-mute">
                    {copy.subtitle} · {farmName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={copy.close}
                className="grid h-9 w-9 place-items-center rounded-full text-ink transition hover:bg-ink/[0.06]"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              <p className="rounded-2xl bg-dune-100/70 px-3.5 py-2.5 text-[0.82rem] leading-relaxed text-dune-700">{copy.honest}</p>
              {online ? (
                <p className="text-[1.02rem] leading-relaxed text-ink">{fill(copy.hello, { farm: farmName })}</p>
              ) : (
                <div>
                  <Chip tone="dune" dot>
                    {t.voice.status.offline}
                  </Chip>
                  <p className="mt-2 leading-relaxed text-ink-2">{copy.offline}</p>
                </div>
              )}

              {turns.map((turn, index) =>
                turn.role === "visitor" ? (
                  <p
                    key={index}
                    dir="auto"
                    className="ms-auto w-fit max-w-[88%] rounded-3xl rounded-ee-lg bg-ink px-4 py-2.5 text-[0.98rem] leading-relaxed text-paper"
                  >
                    {turn.text}
                  </p>
                ) : (
                  <div key={index} className="space-y-2">
                    <p dir="auto" className="whitespace-pre-line text-[1.02rem] leading-relaxed text-ink">
                      {turn.text}
                    </p>
                    {turn.cards?.map((card, cardIndex) =>
                      card.type === "basket" ? (
                        <BasketCard key={cardIndex} card={card} farm={farm} products={products} />
                      ) : (
                        <VisitCard key={cardIndex} card={card} onUse={() => setOpen(false)} />
                      ),
                    )}
                  </div>
                ),
              )}
              {busy ? (
                <p className="flex items-center gap-2 text-sm text-mute" role="status">
                  <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-dune-500" />
                  {copy.thinking}
                </p>
              ) : null}
              {error ? (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              ) : null}
              {online && turns.length === 0 ? (
                <div className="flex flex-col items-start gap-2 pt-1">
                  {copy.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void ask(suggestion)}
                      className="rounded-full border border-line px-3.5 py-2 text-start text-sm text-ink transition hover:border-ink/30"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              ) : null}
              <div ref={endRef} />
            </div>

            <form onSubmit={submit} className="border-t border-line p-3">
              <div className="flex items-center gap-2 rounded-full border border-line bg-paper p-1 ps-4 focus-within:border-palm-500">
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={copy.placeholder}
                  aria-label={copy.placeholder}
                  maxLength={600}
                  disabled={!online}
                  dir="auto"
                  className="h-10 min-w-0 flex-1 bg-transparent text-[0.98rem] text-ink placeholder:text-mute/70 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!online || busy || !draft.trim()}
                  aria-label={copy.send}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-paper transition hover:bg-oasis-800 disabled:opacity-40"
                >
                  <SendHorizontal aria-hidden="true" className="h-[1.1rem] w-[1.1rem] rtl:-scale-x-100" />
                </button>
              </div>
            </form>
          </motion.section>
        ) : (
          <motion.button
            key="launcher"
            type="button"
            onClick={() => setOpen(true)}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="fixed end-4 bottom-4 z-40 flex items-center gap-2.5 rounded-full bg-card py-2 ps-2 pe-5 font-display text-[0.98rem] font-medium text-ink shadow-lift ring-1 ring-line transition hover:ring-ink/25 sm:end-6 sm:bottom-6"
          >
            <AgentBadge agent="mudheef" />
            {copy.open}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
