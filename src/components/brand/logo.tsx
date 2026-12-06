import { cn } from "@/lib/utils/cn";

/**
 * The mark: a palm crown rising from one point, with a single date below it.
 * Five fronds, one for each thing the farmer no longer has to do himself.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-8 w-8", className)}
    >
      <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M16 23V6.5" />
        <path d="M16 23C16 14.5 11.5 9.5 6 8.5" />
        <path d="M16 23C16 14.5 20.5 9.5 26 8.5" />
        <path d="M16 23C14.8 18.2 9.5 15.6 3.8 16.6" />
        <path d="M16 23C17.2 18.2 22.5 15.6 28.2 16.6" />
      </g>
      <circle cx="16" cy="27.4" r="2.2" className="fill-sun-500" />
    </svg>
  );
}

export function Logo({
  name,
  nameOther,
  className,
  tone = "ink",
}: {
  name: string;
  nameOther: string;
  className?: string;
  tone?: "ink" | "light";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 font-display font-semibold tracking-tight",
        tone === "light" ? "text-white" : "text-ink",
        className,
      )}
    >
      <LogoMark className={tone === "light" ? "text-white" : "text-palm-600"} />
      <span className="text-[1.15rem] leading-none">{name}</span>
      <span
        aria-hidden="true"
        className={cn(
          "hidden text-[0.95rem] leading-none sm:inline",
          tone === "light" ? "text-white/55" : "text-mute",
        )}
      >
        {nameOther}
      </span>
    </span>
  );
}
