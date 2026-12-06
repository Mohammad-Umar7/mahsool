import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

const control =
  "w-full rounded-2xl border border-line bg-card px-4 text-[0.98rem] text-ink placeholder:text-mute/70 " +
  "transition-[border-color,box-shadow] duration-200 hover:border-ink/25 " +
  "focus:border-palm-500 focus:outline-none focus:ring-4 focus:ring-palm-500/15 disabled:opacity-60";

/** A label, its control, and an optional hint or error underneath. */
export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-sm font-medium text-ink-2">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="mt-1.5 block text-sm text-danger">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1.5 block text-sm text-mute">{hint}</span>
      ) : null}
    </label>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(control, "h-12", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-24 py-3 leading-relaxed", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select className={cn(control, "h-12 appearance-none bg-[length:1rem] bg-no-repeat pe-10", className)} {...props}>
      {children}
    </select>
  );
}

/** A row of mutually exclusive choices, drawn as large tappable cards. */
export function Choice<T extends string>({
  name,
  value,
  onChange,
  options,
  legend,
}: {
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string; note?: string; disabled?: boolean }>;
  legend: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 block text-sm font-medium text-ink-2">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 transition",
                active ? "border-palm-600 bg-palm-100/60 ring-4 ring-palm-500/10" : "border-line bg-card hover:border-ink/25",
                option.disabled ? "cursor-not-allowed opacity-45" : "",
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={active}
                disabled={option.disabled}
                onChange={() => onChange(option.value)}
                className="h-4 w-4 accent-palm-600"
              />
              <span className="text-[0.95rem] font-medium text-ink">
                {option.label}
                {option.note ? <span className="ms-2 font-normal text-mute">{option.note}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
