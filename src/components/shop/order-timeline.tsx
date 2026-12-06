import { Check, X } from "lucide-react";
import type { OrderStatus } from "@/lib/db/schema";
import { pick, type Dictionary, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils/cn";

const STEPS: OrderStatus[] = ["requested", "confirmed", "packed", "on_the_way", "delivered"];

type Trail = Array<{ status: OrderStatus; noteEn: string; noteAr: string; createdAt: Date }>;

/** Where the order is, as five steps. Pickup orders skip "on the way". */
export function OrderTimeline({
  status,
  fulfilment,
  trail,
  locale,
  t,
}: {
  status: OrderStatus;
  fulfilment: "delivery" | "pickup";
  trail: Trail;
  locale: Locale;
  t: Dictionary;
}) {
  const copy = t.shop.order;
  const steps = fulfilment === "pickup" ? STEPS.filter((step) => step !== "on_the_way") : STEPS;
  const reached = steps.indexOf(status);
  const when = (step: OrderStatus) => {
    const entry = trail.find((item) => item.status === step);
    if (!entry) return null;
    return new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Dubai",
      numberingSystem: "latn",
    }).format(entry.createdAt);
  };

  if (status === "cancelled") {
    return (
      <div className="flex items-start gap-4 rounded-3xl bg-danger/10 p-6 text-danger">
        <X aria-hidden="true" className="mt-1 h-5 w-5 shrink-0" />
        <div>
          <p className="font-display text-xl font-semibold">{copy.status.cancelled}</p>
          <p className="mt-1 text-sm">{copy.note.cancelled}</p>
        </div>
      </div>
    );
  }

  return (
    <ol className="relative grid gap-0">
      {steps.map((step, index) => {
        const done = index <= reached;
        const current = index === reached;
        const note = trail.find((item) => item.status === step);
        return (
          <li key={step} className="relative flex gap-4 pb-7 last:pb-0">
            {index < steps.length - 1 ? (
              <span
                aria-hidden="true"
                className={cn("absolute start-[1.05rem] top-9 h-[calc(100%-2.25rem)] w-0.5", index < reached ? "bg-palm-500" : "bg-line")}
              />
            ) : null}
            <span
              className={cn(
                "relative grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 text-sm font-semibold",
                done ? "border-palm-600 bg-palm-600 text-white" : "border-line bg-card text-mute",
              )}
            >
              {done ? <Check aria-hidden="true" className="h-4 w-4" /> : index + 1}
              {current && status !== "delivered" ? (
                <span aria-hidden="true" className="absolute inset-0 animate-pulse-ring rounded-full border-2 border-palm-500" />
              ) : null}
            </span>
            <div className="pt-1">
              <p className={cn("font-display text-lg font-semibold leading-tight", done ? "text-ink" : "text-mute")}>
                {copy.status[step]}
                {when(step) ? <span className="ms-3 font-sans text-sm font-normal text-mute">{when(step)}</span> : null}
              </p>
              {current ? (
                <p className="mt-1 text-[0.95rem] text-ink-2">
                  {(note && pick(locale, note.noteEn, note.noteAr)) || copy.note[step]}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
