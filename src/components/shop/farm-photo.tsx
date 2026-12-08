import Image from "next/image";
import { photoUrl } from "@/lib/photos/url";
import { cn } from "@/lib/utils/cn";

/**
 * A photo the farmer added himself, filling its parent the way `Picture` does.
 *
 * It is shown as it was stored. The farmer's phone already made it small, and
 * its address never changes, so a browser fetches it once and keeps it.
 * `src` is for a photo that is not stored yet: a preview on the farmer's desk.
 */
export function FarmPhoto({
  photoId,
  src,
  alt,
  sizes,
  className,
}: {
  photoId?: string;
  src?: string;
  alt: string;
  sizes: string;
  className?: string;
}) {
  const address = src ?? (photoId ? photoUrl(photoId) : null);
  if (!address) return null;
  return <Image src={address} alt={alt} fill unoptimized sizes={sizes} className={cn("object-cover", className)} />;
}
