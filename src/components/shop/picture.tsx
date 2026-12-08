import Image from "next/image";
import type { PictureKey } from "@/lib/domain/pictures";
import { cn } from "@/lib/utils/cn";
import { PICTURE_FILES } from "./picture-files";

/**
 * One picture from the library, filling its parent. The parent sets the shape
 * (`relative` with an aspect ratio) and the picture is cropped to it.
 */
export function Picture({
  pictureKey,
  alt,
  sizes,
  className,
  priority = false,
}: {
  pictureKey: PictureKey;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={PICTURE_FILES[pictureKey]}
      alt={alt}
      fill
      sizes={sizes}
      placeholder="blur"
      priority={priority}
      className={cn("object-cover", className)}
    />
  );
}
