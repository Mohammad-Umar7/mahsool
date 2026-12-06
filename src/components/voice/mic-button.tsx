"use client";

import { motion } from "motion/react";
import { LoaderCircle, Mic, Square } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type MicState = "idle" | "listening" | "working" | "off";

/** One big button the farmer can find with his thumb, in gloves, in the sun. */
export function MicButton({
  state,
  label,
  onPress,
}: {
  state: MicState;
  label: string;
  onPress: () => void;
}) {
  const listening = state === "listening";
  const working = state === "working";
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={working || state === "off"}
      aria-label={label}
      aria-pressed={listening}
      className={cn(
        "relative grid h-24 w-24 shrink-0 place-items-center rounded-full transition-[background-color,transform] duration-300",
        "active:scale-95 disabled:cursor-not-allowed",
        listening ? "bg-dune-500 text-white" : working ? "bg-ink/80 text-paper" : state === "off" ? "bg-ink/20 text-ink/40" : "bg-ink text-paper hover:bg-oasis-800",
        "shadow-lift",
      )}
    >
      {listening ? (
        <>
          <span aria-hidden="true" className="absolute inset-0 rounded-full bg-dune-500/50 animate-pulse-ring" />
          <span aria-hidden="true" className="absolute inset-0 rounded-full bg-dune-500/40 animate-pulse-ring [animation-delay:0.6s]" />
        </>
      ) : null}
      <motion.span
        key={state}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative"
      >
        {working ? (
          <LoaderCircle aria-hidden="true" className="h-9 w-9 animate-spin" />
        ) : listening ? (
          <Square aria-hidden="true" className="h-7 w-7 fill-current" />
        ) : (
          <Mic aria-hidden="true" className="h-10 w-10" />
        )}
      </motion.span>
    </button>
  );
}
