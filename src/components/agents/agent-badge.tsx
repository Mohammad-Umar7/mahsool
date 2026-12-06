import { Coffee, MessagesSquare, PackageCheck, Sprout, Store, type LucideIcon } from "lucide-react";
import type { AgentKey } from "@/lib/db/schema";
import { cn } from "@/lib/utils/cn";

/** Each agent has its own mark and colour, the same everywhere it appears. */
export const AGENT_LOOK: Record<AgentKey, { icon: LucideIcon; solid: string; soft: string; text: string }> = {
  majlis: { icon: MessagesSquare, solid: "bg-ink text-paper", soft: "bg-ink/[0.07] text-ink", text: "text-ink" },
  tajir: { icon: Store, solid: "bg-sun-500 text-ink", soft: "bg-sun-100 text-sun-600", text: "text-sun-600" },
  mandoob: { icon: PackageCheck, solid: "bg-sky-500 text-white", soft: "bg-sky-100 text-sky-600", text: "text-sky-600" },
  mawsim: { icon: Sprout, solid: "bg-palm-600 text-white", soft: "bg-palm-100 text-palm-700", text: "text-palm-700" },
  mudheef: { icon: Coffee, solid: "bg-dune-500 text-white", soft: "bg-dune-100 text-dune-700", text: "text-dune-700" },
};

const SIZES = {
  sm: "h-7 w-7 [&>svg]:h-3.5 [&>svg]:w-3.5",
  md: "h-10 w-10 [&>svg]:h-[1.15rem] [&>svg]:w-[1.15rem]",
  lg: "h-14 w-14 [&>svg]:h-6 [&>svg]:w-6",
};

export function AgentBadge({
  agent,
  size = "md",
  soft,
  pulse,
  className,
}: {
  agent: AgentKey;
  size?: keyof typeof SIZES;
  soft?: boolean;
  /** A ring that breathes while the agent is at work. */
  pulse?: boolean;
  className?: string;
}) {
  const look = AGENT_LOOK[agent];
  const Icon = look.icon;
  return (
    <span className={cn("relative grid shrink-0 place-items-center rounded-full", SIZES[size], soft ? look.soft : look.solid, className)}>
      {pulse ? <span aria-hidden="true" className="absolute inset-0 rounded-full bg-current opacity-30 animate-pulse-ring" /> : null}
      <Icon aria-hidden="true" className="relative" />
    </span>
  );
}
