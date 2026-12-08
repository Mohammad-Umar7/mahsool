/**
 * Checks a JPEG and cleans it before it is stored.
 *
 * This reads the structure of the file. It does not decode the picture, and
 * nobody looks at what the picture shows. What it does make sure of:
 *
 * - the bytes really are a JPEG a browser can draw, of a sensible size;
 * - everything that is not needed to draw it is gone. That means EXIF, which
 *   is where a phone writes the GPS position of the farm, and also comments,
 *   colour profiles, embedded thumbnails and anything after the end of the image.
 *
 * The farmer's desk already redraws the photo in the browser, which drops the
 * same data. This runs anyway, because a request does not have to come from
 * our own page.
 */

export const PHOTO_LIMITS = {
  /** Largest picture we store. The desk shrinks a photo well under this before sending it. */
  maxBytes: 900_000,
  /** Shortest side we accept, in pixels. Smaller than this looks broken on a card. */
  minSide: 160,
  /** Longest side we accept, in pixels. */
  maxSide: 2560,
} as const;

export type PhotoRejection = "too_large" | "not_jpeg" | "broken" | "dimensions";

export type CleanJpeg =
  | { ok: true; bytes: Uint8Array; width: number; height: number; removed: number }
  | { ok: false; error: PhotoRejection };

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;
const COM = 0xfe;
const APP0 = 0xe0;
const APP14 = 0xee;
const APP15 = 0xef;

/** Baseline, extended and progressive: the three kinds every browser draws. */
const isFrame = (marker: number) => marker === 0xc0 || marker === 0xc1 || marker === 0xc2;
/** Lossless, hierarchical and arithmetic-coded frames. Real photos are never these. */
const isRareFrame = (marker: number) =>
  marker >= 0xc3 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
/** Markers that stand alone, with no length after them. None belongs between segments. */
const standsAlone = (marker: number) => marker === 0x00 || marker === 0x01 || marker === SOI || (marker >= 0xd0 && marker <= 0xd7);

function startsWith(bytes: Uint8Array, at: number, text: string): boolean {
  for (let index = 0; index < text.length; index += 1) {
    if (bytes[at + index] !== text.charCodeAt(index)) return false;
  }
  return true;
}

/** Whether a segment is needed to draw the picture. `at` points at its two length bytes. */
function needed(marker: number, bytes: Uint8Array, at: number, length: number): boolean {
  if (marker === COM) return false;
  // A plain JFIF header is 16 bytes. A longer one carries a thumbnail.
  if (marker === APP0) return length === 16 && startsWith(bytes, at + 2, "JFIF\0");
  // Adobe's note on how the colours are stored. Without it some files draw in the wrong colours.
  if (marker === APP14) return length === 14 && startsWith(bytes, at + 2, "Adobe");
  // Every other APPn: EXIF and XMP (APP1), ICC profiles (APP2), Photoshop data (APP13), and the rest.
  if (marker > APP0 && marker <= APP15) return false;
  return true;
}

const no = (error: PhotoRejection): CleanJpeg => ({ ok: false, error });

export function cleanJpeg(input: Uint8Array): CleanJpeg {
  if (input.length > PHOTO_LIMITS.maxBytes) return no("too_large");
  if (input.length < 4 || input[0] !== 0xff || input[1] !== SOI) return no("not_jpeg");

  // The cleaned file is never longer than what came in.
  const out = new Uint8Array(input.length);
  out[0] = 0xff;
  out[1] = SOI;
  let written = 2;
  let pos = 2;
  let width = 0;
  let height = 0;
  let scans = 0;
  let ended = false;

  while (pos < input.length) {
    // Every segment starts with 0xFF. More 0xFF bytes before the marker are padding.
    if (input[pos] !== 0xff) return no("broken");
    while (pos < input.length && input[pos] === 0xff) pos += 1;
    if (pos >= input.length) return no("broken");
    const marker = input[pos]!;
    pos += 1;

    if (marker === EOI) {
      out[written] = 0xff;
      out[written + 1] = EOI;
      written += 2;
      ended = true;
      break; // Whatever follows the end of the image is dropped.
    }
    if (standsAlone(marker) || isRareFrame(marker)) return no("broken");

    if (pos + 2 > input.length) return no("broken");
    const length = (input[pos]! << 8) | input[pos + 1]!;
    if (length < 2 || pos + length > input.length) return no("broken");

    if (isFrame(marker)) {
      // One frame per file, 8 bits a sample, grey or three colours.
      if (width > 0 || length < 8 || input[pos + 2] !== 8) return no("broken");
      height = (input[pos + 3]! << 8) | input[pos + 4]!;
      width = (input[pos + 5]! << 8) | input[pos + 6]!;
      const components = input[pos + 7];
      if (components !== 1 && components !== 3) return no("broken");
    }

    if (needed(marker, input, pos, length)) {
      out[written] = 0xff;
      out[written + 1] = marker;
      out.set(input.subarray(pos, pos + length), written + 2);
      written += length + 2;
    }
    pos += length;

    if (marker === SOS) {
      if (width === 0) return no("broken");
      scans += 1;
      // The compressed picture follows, up to the next real marker. Inside it,
      // FF 00 is a literal 0xFF and FF D0..D7 are restart points.
      const start = pos;
      while (pos < input.length) {
        if (input[pos] !== 0xff) {
          pos += 1;
          continue;
        }
        const next = input[pos + 1];
        if (next === undefined) return no("broken");
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) pos += 2;
        else if (next === 0xff) pos += 1;
        else break;
      }
      out.set(input.subarray(start, pos), written);
      written += pos - start;
    }
  }

  if (!ended || scans === 0) return no("broken");
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  if (short < PHOTO_LIMITS.minSide || long > PHOTO_LIMITS.maxSide) return no("dimensions");

  return { ok: true, bytes: out.slice(0, written), width, height, removed: input.length - written };
}
