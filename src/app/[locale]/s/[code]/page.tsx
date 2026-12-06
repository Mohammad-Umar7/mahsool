import { notFound, redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { getFarmByStallCode } from "@/lib/db/queries/farms";
import { resolveLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

/** The address behind the QR code on a farm's stall. */
export default async function StallPage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale: raw, code } = await params;
  const farm = await getFarmByStallCode(await getDb(), code);
  if (!farm || farm.status !== "live") notFound();
  redirect(`/${resolveLocale(raw)}/farm/${farm.slug}?from=stall`);
}
