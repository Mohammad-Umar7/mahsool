import { getDb } from "@/lib/db/client";
import { getFarmByVoiceToken } from "@/lib/db/queries/farms";
import { isHost } from "@/lib/host/session";
import { allow, clientKey } from "@/lib/http/rate-limit";
import { fail, ok } from "@/lib/http/respond";
import { removePhoto, savePhoto, type PhotoTarget } from "./store";
import { PHOTO_STATUS, readUpload } from "./upload";
import { photoUrl } from "./url";

/**
 * The two things a farmer can do with a photo from his desk, shared by the
 * product route and the cover route. Whoever holds the farm's voice link
 * speaks for the farm, as everywhere else on the desk.
 */
export async function putPhoto(request: Request, token: string, target: PhotoTarget) {
  if (!allow("photo", `${token}:${clientKey(request)}`, 12)) return fail(429, "rate");
  const db = await getDb();
  const farm = await getFarmByVoiceToken(db, token);
  if (!farm) return fail(404, "farm_not_found");

  // Say no to a demo farm before reading a megabyte nobody will keep.
  const asHost = farm.isDemo ? await isHost() : false;
  if (farm.isDemo && !asHost) return fail(PHOTO_STATUS.demo, "demo");

  const upload = await readUpload(request);
  if (!upload.ok) return fail(PHOTO_STATUS[upload.error], upload.error);
  const saved = await savePhoto(db, farm, target, upload.bytes, { asHost });
  if (!saved.ok) return fail(PHOTO_STATUS[saved.error], saved.error);
  return ok({ photoId: saved.photoId, url: photoUrl(saved.photoId), width: saved.width, height: saved.height });
}

export async function deletePhoto(request: Request, token: string, target: PhotoTarget) {
  if (!allow("photo", `${token}:${clientKey(request)}`, 12)) return fail(429, "rate");
  const db = await getDb();
  const farm = await getFarmByVoiceToken(db, token);
  if (!farm) return fail(404, "farm_not_found");
  const asHost = farm.isDemo ? await isHost() : false;
  const removed = await removePhoto(db, farm, target, { asHost });
  if (!removed.ok) return fail(PHOTO_STATUS[removed.error], removed.error);
  return ok({ removed: removed.removed });
}
