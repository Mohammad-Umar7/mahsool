/**
 * The farmer's desk of the first demo farm. Its link is public on purpose, so
 * anyone can speak as the farmer of a farm that has no real person behind it.
 */
export const DEMO_DESK_TOKEN = "demo-voice-bayt-al-dabbas";

export function demoDeskPath(locale: string): string {
  return `/${locale}/voice/${DEMO_DESK_TOKEN}`;
}
