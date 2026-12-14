/**
 * Options some hosts put in a Postgres URL that the driver would pass on to
 * the server as start-up settings, where they are refused. Neon adds
 * `channel_binding=require`; the driver does not do channel binding at all.
 */
const DRIVER_UNKNOWN = ["channel_binding"];

/** The same URL without the options the driver cannot use. Anything else is left alone. */
export function cleanDatabaseUrl(url: string): string {
  const mark = url.indexOf("?");
  if (mark === -1) return url;
  const kept = url
    .slice(mark + 1)
    .split("&")
    .filter((pair) => pair && !DRIVER_UNKNOWN.includes((pair.split("=")[0] ?? "").toLowerCase()));
  return kept.length ? `${url.slice(0, mark)}?${kept.join("&")}` : url.slice(0, mark);
}
