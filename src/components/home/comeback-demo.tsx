import { BadgeCheck, Repeat2 } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { Reveal } from "@/components/ui/reveal";
import type { Dictionary } from "@/lib/i18n";

/**
 * What a past visitor receives when the next harvest is packed. An example of
 * the message, drawn; nothing here is sent to anyone.
 */
export function ComebackDemo({ t, farmName }: { t: Dictionary; farmName: string }) {
  const copy = t.home.comeback;
  return (
    <div className="mx-auto w-full max-w-md">
      <Reveal>
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="h-11 w-11 shrink-0 rounded-full"
            style={{ background: "linear-gradient(160deg, #f0a35a 0%, #b65a42 60%, #4a3a63 100%)" }}
          />
          <div>
            <p className="font-display font-semibold text-ink">{farmName}</p>
            <p className="text-xs text-mute">{copy.messageFrom}</p>
          </div>
        </div>
      </Reveal>
      <Reveal delay={0.25}>
        <div className="mt-4 rounded-[1.75rem] rounded-ss-md border border-line bg-card p-5 shadow-lift">
          <p className="text-[1.05rem] leading-relaxed text-ink">{copy.message}</p>
          <p
            aria-hidden="true"
            className="mt-4 flex h-12 items-center justify-center gap-2 rounded-full bg-palm-600 font-display text-[0.95rem] font-medium text-white"
          >
            <Repeat2 className="h-4 w-4" />
            {copy.reorder}
          </p>
          <p aria-hidden="true" className="mt-3 text-center text-xs text-mute underline underline-offset-4">
            {copy.stop}
          </p>
        </div>
      </Reveal>
      <Reveal delay={0.5}>
        <div className="mt-4 flex justify-end">
          <Chip tone="palm">
            <BadgeCheck aria-hidden="true" className="h-3.5 w-3.5" />
            {copy.consent}
          </Chip>
        </div>
      </Reveal>
      <p className="mt-6 text-center text-xs leading-relaxed text-mute">{copy.note}</p>
    </div>
  );
}
