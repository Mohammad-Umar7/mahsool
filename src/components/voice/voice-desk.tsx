"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Keyboard, SendHorizontal, Store, Volume2, VolumeX, X } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { useI18n } from "@/components/i18n-provider";
import { Chip } from "@/components/ui/chip";
import type { DeskState } from "@/lib/agents/desk";
import { fill, pick } from "@/lib/i18n";
import { otherLocale, swapLocale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils/cn";
import { ApprovalCard } from "./approval-card";
import { AgentBubble, FarmerBubble } from "./conversation";
import { LiveSteps } from "./live-steps";
import { MicButton } from "./mic-button";
import { OrdersPanel } from "./orders-panel";
import { OutboxPanel } from "./outbox-panel";
import { ShelfPanel } from "./shelf-panel";
import { useDesk } from "./use-desk";
import { useSpeechInput, useSpeechOutput } from "./use-speech";

type Panel = "orders" | "outbox" | "shelf";
type View = "talk" | Panel;

const isArabic = (text: string) => /[\u0600-\u06FF]/.test(text);

/**
 * The farmer's whole app is this one screen. He taps, speaks, and the agents
 * run his shop; anything that matters comes back as a question with a yes and a no.
 */
export function VoiceDesk({ token, initial }: { token: string; initial: DeskState }) {
  const { t, locale } = useI18n();
  const copy = t.voice;
  const pathname = usePathname() ?? `/${locale}`;
  const desk = useDesk(token, initial);
  const { state, live, last, saying } = desk;
  const [view, setView] = useState<View>("talk");
  const [panel, setPanel] = useState<Panel>("orders");
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [aloud, setAloud] = useState(true);
  const voice = useSpeechOutput();
  const endRef = useRef<HTMLDivElement | null>(null);
  const working = live !== null;

  // This screen is the farmer's app: the public site's header and footer step aside.
  useEffect(() => {
    document.documentElement.dataset.desk = "";
    return () => {
      delete document.documentElement.dataset.desk;
    };
  }, []);

  const send = useCallback(
    async (text: string, via: "voice" | "text") => {
      voice.hush();
      setView("talk");
      const done = await desk.say(text, via);
      if (done && aloud && done.reply.via !== "system") voice.speak(done.reply.text, isArabic(done.reply.text) ? "ar" : "en");
    },
    [desk, aloud, voice],
  );

  const speech = useSpeechInput(locale === "ar" ? "ar-AE" : "en-US", (text) => void send(text, "voice"));

  // Keep the newest thing in view as the conversation grows.
  const messageCount = state.messages.length;
  const stepCount = live?.length ?? -1;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messageCount, stepCount, saying]);

  const submitTyped = (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || working) return;
    setDraft("");
    void send(text, "text");
  };

  const openOrders = state.orders.filter((order) => order.status !== "delivered" && order.status !== "cancelled").length;
  const toSend = state.outbox.filter((message) => message.status === "ready").length;
  const counts: Record<Panel, number> = { orders: openOrders + state.visits.length, outbox: toSend, shelf: 0 };
  const farmName = pick(locale, state.farm.nameEn, state.farm.nameAr);
  // A kunya like "بو راشد" is one name; it is never cut in half.
  const farmerName = state.farm.farmerName.trim();
  const micState = working ? "working" : speech.listening ? "listening" : speech.supported === false ? "off" : "idle";
  const micLabel = working ? copy.mic.working : speech.listening ? copy.mic.listening : copy.mic.idle;
  const speechNote =
    speech.supported === false ? copy.mic.unsupported : speech.problem ? copy.mic[speech.problem] : null;

  const tab = (key: View, label: string, count = 0) => {
    const active = view === key;
    return (
      <button
        key={key}
        type="button"
        role="tab"
        aria-selected={active}
        onClick={() => {
          setView(key);
          if (key !== "talk") setPanel(key);
        }}
        className={cn(
          "relative flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[0.92rem] font-medium transition",
          active ? "bg-ink text-paper" : "text-ink-2 hover:bg-ink/[0.06]",
        )}
      >
        {label}
        {count > 0 ? (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-sun-500 px-1 text-[0.7rem] font-semibold text-ink">
            {count}
          </span>
        ) : null}
      </button>
    );
  };

  const sideTab = (key: Panel, label: string) => (
    <button
      key={key}
      type="button"
      role="tab"
      aria-selected={panel === key}
      onClick={() => setPanel(key)}
      className={cn(
        "flex h-10 items-center gap-1.5 rounded-full px-4 text-[0.92rem] font-medium transition",
        panel === key ? "bg-ink text-paper" : "text-ink-2 hover:bg-ink/[0.06]",
      )}
    >
      {label}
      {counts[key] > 0 ? (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-sun-500 px-1 text-[0.7rem] font-semibold text-ink">
          {counts[key]}
        </span>
      ) : null}
    </button>
  );

  const panelBody =
    panel === "orders" ? (
      <OrdersPanel orders={state.orders} visits={state.visits} onMove={desk.moveOrder} contactsHidden={state.contactsHidden} />
    ) : panel === "outbox" ? (
      <OutboxPanel messages={state.outbox} emailConnected={state.agents.email} onSent={desk.markSent} />
    ) : (
      <ShelfPanel
        listings={state.listings}
        followers={state.followers}
        farmName={farmName}
        coverPhotoId={state.farm.coverPhotoId}
        onAddPhoto={desk.addPhoto}
        onRemovePhoto={desk.removePhoto}
      />
    );

  return (
    <div className="min-h-dvh bg-paper">
      {/* Top bar ------------------------------------------------------------- */}
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-xl">
        <div className="shell flex h-16 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <LogoMark className="h-8 w-8 shrink-0 text-ink" />
            <div className="min-w-0">
              <p className="truncate font-display text-[1.05rem] font-semibold leading-tight">{farmName}</p>
              <p className="flex items-center gap-1.5 whitespace-nowrap text-xs text-mute">
                <span
                  aria-hidden="true"
                  className={cn("h-1.5 w-1.5 shrink-0 rounded-full", state.agents.online ? "bg-palm-500" : "bg-dune-500")}
                />
                <span className="truncate">
                  {state.agents.online ? copy.status.online : copy.status.offline}
                  {state.farm.isDemo ? ` · ${t.common.demo.chip}` : ""}
                </span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setAloud((value) => !value);
                voice.hush();
              }}
              aria-pressed={aloud}
              aria-label={aloud ? copy.mic.speakOn : copy.mic.speakOff}
              title={aloud ? copy.mic.speakOn : copy.mic.speakOff}
              className="grid h-10 w-10 place-items-center rounded-full text-ink transition hover:bg-ink/[0.06]"
            >
              {aloud ? <Volume2 aria-hidden="true" className="h-5 w-5" /> : <VolumeX aria-hidden="true" className="h-5 w-5 text-mute" />}
            </button>
            <Link
              href={`/${locale}/farm/${state.farm.slug}`}
              aria-label={copy.status.seeShop}
              title={copy.status.seeShop}
              className="grid h-10 w-10 place-items-center rounded-full text-ink transition hover:bg-ink/[0.06]"
            >
              <Store aria-hidden="true" className="h-5 w-5" />
            </Link>
            <Link
              href={swapLocale(pathname, otherLocale(locale))}
              hrefLang={otherLocale(locale)}
              className="rounded-full px-3 py-2 text-sm font-medium text-ink-2 transition hover:bg-ink/[0.06]"
            >
              {t.common.nav.switchLanguage}
            </Link>
          </div>
        </div>
        <div className="shell pb-2.5 lg:hidden" role="tablist">
          <div className="flex gap-1 rounded-full bg-ink/[0.05] p-1">
            {tab("talk", copy.tabs.talk, state.approvals.length)}
            {tab("orders", copy.tabs.orders, counts.orders)}
            {tab("outbox", copy.tabs.outbox, counts.outbox)}
            {tab("shelf", copy.tabs.shelf)}
          </div>
        </div>
      </header>

      <div className="shell grid gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
        {/* Talk -------------------------------------------------------------- */}
        <section className={cn("flex min-h-[calc(100dvh-7.5rem)] flex-col lg:min-h-[calc(100dvh-4rem)]", view === "talk" ? "" : "hidden lg:flex")}>
          <div className="flex-1 space-y-4 py-6">
            {!state.agents.online ? (
              <div className="rounded-3xl bg-dune-100 p-5">
                <Chip tone="dune" dot>
                  {copy.status.offline}
                </Chip>
                <p className="mt-3 leading-relaxed text-ink-2">{copy.status.offlineBody}</p>
              </div>
            ) : null}

            {state.messages.length === 0 && !saying ? (
              <div className="py-6">
                <h1 className="display-lg max-w-[14ch]">
                  {farmerName ? fill(copy.hello.title, { name: farmerName }) : copy.hello.titleNoName}
                </h1>
                <p className="lede mt-4 max-w-md">{copy.hello.body}</p>
                <p className="eyebrow mt-8">{copy.hello.tryLabel}</p>
                <div className="mt-3 flex flex-col items-start gap-2">
                  {copy.hello.examples.map((example) => (
                    <button
                      key={example}
                      type="button"
                      disabled={working}
                      onClick={() => void send(example, "text")}
                      className="rounded-2xl border border-line bg-card px-4 py-3 text-start text-[1rem] leading-relaxed text-ink transition hover:border-ink/30 disabled:opacity-50"
                    >
                      “{example}”
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {state.messages.map((message) =>
              message.role === "farmer" ? (
                <FarmerBubble key={message.id} text={message.text} via={message.via} />
              ) : (
                <AgentBubble key={message.id} message={message} steps={last?.replyId === message.id ? last.steps : undefined} />
              ),
            )}
            {saying ? <FarmerBubble text={saying.text} via={saying.via} pending /> : null}
            <AnimatePresence>{live ? <LiveSteps key="live" steps={live} /> : null}</AnimatePresence>

            {state.approvals.length > 0 ? (
              <div className="space-y-3 pt-2">
                <p className="eyebrow">{copy.approvals.title}</p>
                <AnimatePresence initial={false}>
                  {state.approvals.map((approval) => (
                    <ApprovalCard key={approval.id} approval={approval} onDecide={desk.decide} />
                  ))}
                </AnimatePresence>
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          {/* The one control ------------------------------------------------- */}
          <div className="sticky bottom-0 -mx-2 bg-paper px-2 pb-5 pt-4 before:pointer-events-none before:absolute before:inset-x-0 before:-top-10 before:h-10 before:bg-gradient-to-t before:from-paper before:to-paper/0">
            <AnimatePresence>
              {speech.listening && speech.heard ? (
                <motion.p
                  key="heard"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mb-4 text-center font-display text-xl font-medium leading-snug text-ink"
                  dir="auto"
                >
                  {speech.heard}
                </motion.p>
              ) : null}
            </AnimatePresence>
            {desk.error ? (
              <p role="alert" className="mb-3 text-center text-sm font-medium text-danger">
                {copy.errors[desk.error]}
              </p>
            ) : speechNote && !speech.listening ? (
              <p className="mb-3 text-center text-sm text-mute">{speechNote}</p>
            ) : null}

            <div className="flex items-center justify-center gap-5">
              <button
                type="button"
                onClick={() => setTyping((value) => !value)}
                aria-pressed={typing}
                aria-label={typing ? copy.mic.hideType : copy.mic.type}
                title={typing ? copy.mic.hideType : copy.mic.type}
                className={cn(
                  "grid h-12 w-12 place-items-center rounded-full border transition",
                  typing ? "border-ink bg-ink text-paper" : "border-line bg-card text-ink hover:border-ink/30",
                )}
              >
                <Keyboard aria-hidden="true" className="h-5 w-5" />
              </button>
              <MicButton
                state={micState}
                label={micLabel}
                onPress={() => (speech.listening ? speech.stop() : speech.start())}
              />
              <button
                type="button"
                onClick={speech.cancel}
                disabled={!speech.listening}
                aria-label={copy.mic.cancel}
                title={copy.mic.cancel}
                className="grid h-12 w-12 place-items-center rounded-full border border-line bg-card text-ink transition hover:border-ink/30 disabled:opacity-0"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-center font-display text-[1.05rem] font-medium text-ink">{micLabel}</p>

            <AnimatePresence initial={false}>
              {typing || speech.supported === false ? (
                <motion.form
                  key="typed"
                  onSubmit={submitTyped}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 flex items-center gap-2 rounded-full border border-line bg-card p-1.5 ps-5 shadow-soft focus-within:border-palm-500">
                    <input
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      placeholder={copy.mic.placeholder}
                      aria-label={copy.mic.placeholder}
                      maxLength={2000}
                      dir="auto"
                      className="h-11 min-w-0 flex-1 bg-transparent text-[1.02rem] text-ink placeholder:text-mute/70 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={working || !draft.trim()}
                      aria-label={copy.mic.send}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-paper transition hover:bg-oasis-800 disabled:opacity-40"
                    >
                      <SendHorizontal aria-hidden="true" className="h-5 w-5 rtl:-scale-x-100" />
                    </button>
                  </div>
                </motion.form>
              ) : null}
            </AnimatePresence>
            <p className="mt-3 text-center text-xs text-mute">{copy.mic.note}</p>
          </div>
        </section>

        {/* Desk -------------------------------------------------------------- */}
        <aside className={cn("py-6 lg:sticky lg:top-16 lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:border-s lg:border-line lg:ps-10 no-scrollbar", view === "talk" ? "hidden lg:block" : "")}>
          <div className="mb-5 hidden gap-1 lg:flex" role="tablist">
            {sideTab("orders", copy.tabs.orders)}
            {sideTab("outbox", copy.tabs.outbox)}
            {sideTab("shelf", copy.tabs.shelf)}
          </div>
          {panelBody}
        </aside>
      </div>
    </div>
  );
}
