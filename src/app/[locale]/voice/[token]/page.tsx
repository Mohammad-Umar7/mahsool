import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VoiceDesk } from "@/components/voice/voice-desk";
import { loadDesk } from "@/lib/agents/desk";
import { getDb } from "@/lib/db/client";
import { getFarmByVoiceToken } from "@/lib/db/queries/farms";
import { getDictionary, resolveLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; token: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  // The link is the farmer's key to his own shop; it is never listed or indexed.
  return { title: getDictionary(locale).voice.title, robots: { index: false, follow: false } };
}

/** The farmer's private page. Whoever holds the link is the farmer, so the link is long and unguessable. */
export default async function VoicePage({ params }: { params: Params }) {
  const { token } = await params;
  const db = await getDb();
  const farm = await getFarmByVoiceToken(db, token);
  if (!farm) notFound();
  return <VoiceDesk token={token} initial={await loadDesk(db, farm)} />;
}
