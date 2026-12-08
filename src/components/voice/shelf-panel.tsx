"use client";

import { BellRing, Camera, ImageIcon, LoaderCircle, Sparkles } from "lucide-react";
import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useI18n } from "@/components/i18n-provider";
import { FarmPhoto } from "@/components/shop/farm-photo";
import { Picture } from "@/components/shop/picture";
import { Chip } from "@/components/ui/chip";
import type { DeskListing } from "@/lib/agents/desk";
import { productPictureKey } from "@/lib/domain/pictures";
import { fill, pick } from "@/lib/i18n";
import type { PhotoTarget } from "@/lib/photos/store";
import { cn } from "@/lib/utils/cn";
import { formatAed } from "@/lib/utils/money";
import type { PhotoOutcome } from "./use-desk";

const TONE = { live: "palm", draft: "sun", paused: "neutral" } as const;
const COVER = "cover";

type Notice = { tone: "ok" | "info" | "error"; text: string };

const NOTICE_TONE: Record<Notice["tone"], string> = {
  ok: "bg-palm-100 text-palm-700",
  info: "bg-dune-100 text-dune-700",
  error: "bg-danger/10 text-danger",
};

/**
 * What is on the farm's shelf right now: the same listings visitors see, plus
 * drafts. The farmer can put his own photo on each one, and on the farm.
 */
export function ShelfPanel({
  listings,
  followers,
  farmName,
  coverPhotoId,
  onAddPhoto,
  onRemovePhoto,
}: {
  listings: DeskListing[];
  followers: number;
  farmName: string;
  coverPhotoId: string | null;
  onAddPhoto: (target: PhotoTarget, file: Blob) => Promise<PhotoOutcome>;
  onRemovePhoto: (target: PhotoTarget) => Promise<boolean>;
}) {
  const { t, locale } = useI18n();
  const copy = t.voice.shelf;
  /** The slot a photo is being sent for; one at a time. */
  const [busy, setBusy] = useState<string | null>(null);
  /** Photos that were not stored (the public demo desk) and exist only in this browser. */
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice | null>(null);

  // Give the browser its memory back when the desk closes.
  const kept = useRef(previews);
  kept.current = previews;
  useEffect(() => () => Object.values(kept.current).forEach((url) => URL.revokeObjectURL(url)), []);

  const forget = (key: string) =>
    setPreviews((current) => {
      const url = current[key];
      if (!url) return current;
      URL.revokeObjectURL(url);
      const { [key]: _gone, ...rest } = current;
      return rest;
    });

  const add = async (key: string, target: PhotoTarget, file: Blob) => {
    if (busy) return;
    setBusy(key);
    setNotice({ tone: "info", text: copy.photo.sending });
    const outcome = await onAddPhoto(target, file);
    setBusy(null);
    if (outcome.status === "saved") {
      forget(key);
      setNotice({ tone: "ok", text: copy.photo.saved });
    } else if (outcome.status === "demo") {
      setPreviews((current) => {
        if (current[key]) URL.revokeObjectURL(current[key]);
        return { ...current, [key]: outcome.preview };
      });
      setNotice({ tone: "info", text: copy.photo.demo });
    } else {
      setNotice({ tone: "error", text: copy.photo.errors[outcome.error] });
    }
  };

  const remove = async (key: string, target: PhotoTarget, stored: boolean) => {
    if (busy) return;
    if (!stored) {
      forget(key);
      setNotice(null);
      return;
    }
    setBusy(key);
    const done = await onRemovePhoto(target);
    setBusy(null);
    setNotice(done ? { tone: "ok", text: copy.photo.removed } : { tone: "error", text: copy.photo.errors.generic });
  };

  return (
    <div className="grid gap-4">
      {followers > 0 ? (
        <p className="flex items-center gap-3 rounded-2xl bg-sun-100 px-4 py-3.5 text-[0.95rem] font-medium text-ink">
          <BellRing aria-hidden="true" className="h-5 w-5 shrink-0 text-sun-600" />
          {fill(copy.followers, { n: followers })}
        </p>
      ) : null}

      {/* Said aloud by a screen reader when it changes. */}
      <div role="status" aria-live="polite">
        {notice ? (
          <p className={cn("rounded-2xl px-4 py-3 text-[0.92rem] font-medium leading-relaxed", NOTICE_TONE[notice.tone])}>
            {notice.text}
          </p>
        ) : null}
      </div>

      <PhotoRow
        wide
        className="rounded-3xl border border-line bg-card px-5 py-4"
        label={fill(copy.photo.addFor, { name: farmName })}
        photoId={coverPhotoId}
        preview={previews[COVER]}
        busy={busy === COVER}
        locked={busy !== null}
        fallback={<ImageIcon aria-hidden="true" className="h-6 w-6 text-mute" />}
        onPick={(file) => void add(COVER, { kind: "cover" }, file)}
        onRemove={() => void remove(COVER, { kind: "cover" }, Boolean(coverPhotoId) && !previews[COVER])}
      >
        <p className="font-display text-[1.05rem] font-medium text-ink">{copy.photo.cover}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-mute">{copy.photo.coverHint}</p>
      </PhotoRow>

      {listings.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line p-8 text-center leading-relaxed text-mute">{copy.empty}</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card">
          {listings.map((listing) => {
            const name = pick(locale, listing.nameEn, listing.nameAr);
            const drawing = productPictureKey(listing);
            return (
              <li key={listing.id}>
                <PhotoRow
                  className="px-5 py-4"
                  label={fill(copy.photo.addFor, { name })}
                  photoId={listing.photoId}
                  preview={previews[listing.id]}
                  busy={busy === listing.id}
                  locked={busy !== null}
                  fallback={
                    drawing ? (
                      <Picture pictureKey={drawing} alt="" sizes="5rem" />
                    ) : (
                      <ImageIcon aria-hidden="true" className="h-6 w-6 text-mute" />
                    )
                  }
                  onPick={(file) => void add(listing.id, { kind: "product", productId: listing.id }, file)}
                  onRemove={() =>
                    void remove(
                      listing.id,
                      { kind: "product", productId: listing.id },
                      Boolean(listing.photoId) && !previews[listing.id],
                    )
                  }
                >
                  {/* Name and price on one line, stock and status on the next: it holds on the narrowest phone. */}
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="flex min-w-0 items-center gap-2 font-display text-[1.05rem] font-medium text-ink">
                      <span className="truncate">{name}</span>
                      {listing.byAgent ? <Sparkles aria-label={copy.byAgent} className="h-4 w-4 shrink-0 text-sun-600" /> : null}
                    </p>
                    <span className="shrink-0 whitespace-nowrap font-display text-lg font-semibold">{formatAed(listing.priceFils, locale)}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-3">
                    {/* What is left comes first: on a narrow phone the end of this line is cut, and the count must not be. */}
                    <p className="min-w-0 truncate text-sm text-mute">
                      {listing.stock > 0 ? fill(copy.stock, { n: listing.stock }) : copy.soldOut} ·{" "}
                      {pick(locale, listing.unitEn, listing.unitAr)}
                    </p>
                    <Chip tone={TONE[listing.status]} dot className="shrink-0">
                      {copy.status[listing.status]}
                    </Chip>
                  </div>
                </PhotoRow>
              </li>
            );
          })}
        </ul>
      )}

      <p className="flex items-start gap-2.5 px-1 text-sm leading-relaxed text-mute">
        <Camera aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
        {copy.photo.hint}
      </p>
    </div>
  );
}

/**
 * One line of the shelf with its picture. Tapping the picture, or "Add photo"
 * under the text, opens the phone's camera or gallery.
 */
function PhotoRow({
  label,
  photoId,
  preview,
  busy,
  locked,
  wide = false,
  fallback,
  className,
  children,
  onPick,
  onRemove,
}: {
  /** What the picture button is for, read aloud: "Add a photo of Khalas dates". */
  label: string;
  photoId: string | null;
  /** A photo that exists only in this browser. */
  preview?: string;
  busy: boolean;
  /** True while any photo is being sent. */
  locked: boolean;
  wide?: boolean;
  fallback: ReactNode;
  className?: string;
  children: ReactNode;
  onPick: (file: Blob) => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const copy = t.voice.shelf.photo;
  const inputId = useId();
  const has = Boolean(preview || photoId);

  const picked = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared so that picking the same photo again still counts as a change.
    event.target.value = "";
    if (file) onPick(file);
  };

  return (
    <div className={cn("flex items-center gap-4", className)}>
      <label
        htmlFor={inputId}
        aria-label={label}
        className={cn(
          "group/photo relative grid shrink-0 cursor-pointer place-items-center overflow-hidden rounded-2xl bg-paper-2 ring-1 ring-line transition hover:ring-2 hover:ring-palm-500",
          wide ? "h-20 w-28" : "h-20 w-20",
          locked ? "pointer-events-none" : "",
        )}
      >
        {preview ? (
          <FarmPhoto src={preview} alt="" sizes="7rem" />
        ) : photoId ? (
          <FarmPhoto photoId={photoId} alt="" sizes="7rem" />
        ) : (
          fallback
        )}
        <span
          aria-hidden="true"
          className={cn(
            "absolute bottom-1 end-1 grid h-7 w-7 place-items-center rounded-full bg-ink text-paper shadow-soft transition group-hover/photo:bg-palm-600",
            busy ? "inset-0 h-auto w-auto rounded-none bg-ink/55" : "",
          )}
        >
          {busy ? <LoaderCircle className="h-6 w-6 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
        </span>
      </label>

      <div className="min-w-0 flex-1">
        {children}
        <div className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
          <label
            htmlFor={inputId}
            className={cn(
              "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full font-medium text-palm-700 underline-offset-4 hover:underline has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-palm-500",
              locked ? "pointer-events-none opacity-50" : "",
            )}
          >
            <Camera aria-hidden="true" className="h-4 w-4" />
            {has ? copy.change : copy.add}
            <input id={inputId} type="file" accept="image/*" disabled={locked} onChange={picked} className="sr-only" />
          </label>
          {has ? (
            <button
              type="button"
              disabled={locked}
              onClick={onRemove}
              className="h-9 font-medium text-mute underline-offset-4 hover:text-ink hover:underline disabled:opacity-50"
            >
              {copy.remove}
            </button>
          ) : null}
          {preview ? <span className="text-xs font-medium text-dune-700">{copy.notSaved}</span> : null}
        </div>
      </div>
    </div>
  );
}
