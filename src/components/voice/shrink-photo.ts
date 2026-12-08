/**
 * Makes a phone photo small enough to send, in the browser, before it leaves
 * the phone. A camera photo is several megabytes; a shop card needs a
 * fraction of that, and the farmer may be on mobile data in the dunes.
 *
 * Drawing the photo again on a canvas also leaves behind everything the
 * camera wrote into the file, the GPS position included. The server checks
 * and strips again (src/lib/photos/jpeg.ts), because it cannot assume the
 * request came from this page.
 */

/** Tried in order until the result is light enough: longest side in pixels, then JPEG quality. */
const STEPS = [
  [1280, 0.82],
  [1280, 0.7],
  [1024, 0.7],
  [800, 0.64],
] as const;

/** Comfortably under the server's limit, and quick to send on a weak signal. */
const LIGHT_ENOUGH = 600_000;

export class NotAPhoto extends Error {
  constructor() {
    super("not a photo");
    this.name = "NotAPhoto";
  }
}

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };

async function decode(file: Blob): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      // "from-image" turns the picture the way the phone was held.
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      /* some browsers decode a format through <img> that they refuse here */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => {} };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function draw(picture: Decoded, longest: number, quality: number): Promise<Blob | null> {
  const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return Promise.resolve(null);
  // JPEG has no transparency. Without this a cut-out picture gets a black background.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(picture.source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/** A JPEG of the photo, at most 1280 pixels on its longest side. Throws `NotAPhoto` when the file cannot be read as a picture. */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  let picture: Decoded;
  try {
    picture = await decode(file);
  } catch {
    throw new NotAPhoto();
  }
  try {
    if (!picture.width || !picture.height) throw new NotAPhoto();
    let lightest: Blob | null = null;
    for (const [longest, quality] of STEPS) {
      const blob = await draw(picture, longest, quality);
      if (!blob || blob.type !== "image/jpeg") continue;
      if (blob.size <= LIGHT_ENOUGH) return blob;
      if (!lightest || blob.size < lightest.size) lightest = blob;
    }
    // Still heavy after every step: send the lightest and let the server decide.
    if (lightest) return lightest;
    throw new NotAPhoto();
  } finally {
    picture.close();
  }
}
