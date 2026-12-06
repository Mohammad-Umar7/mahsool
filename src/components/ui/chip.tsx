import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type Tone = "neutral" | "sun" | "palm" | "dune" | "sky" | "dark" | "glass";

const tones: Record<Tone, string> = {
  neutral: "bg-ink/[0.06] text-ink-2",
  sun: "bg-sun-100 text-sun-600",
  palm: "bg-palm-100 text-palm-700",
  dune: "bg-dune-100 text-dune-700",
  sky: "bg-sky-100 text-sky-600",
  dark: "bg-ink text-paper",
  glass: "bg-white/15 text-white backdrop-blur-md border border-white/20",
};

export function Chip({
  tone = "neutral",
  children,
  className,
  dot,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.78rem] font-medium leading-none",
        tones[tone],
        className,
      )}
    >
      {dot ? <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}
