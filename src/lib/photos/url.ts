/** Photo ids look like `photo_` and sixteen letters or digits. Anything else is not ours. */
export const PHOTO_ID = /^photo_[0-9a-z]{16}$/;

/**
 * Where a browser fetches a stored photo. A photo is never edited, only
 * replaced by a new one with a new id, so this address is cached for good.
 */
export function photoUrl(photoId: string): string {
  return `/api/photos/${photoId}`;
}
