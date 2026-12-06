import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";
import { getDb } from "@/lib/db/client";
import { unsubscribeByToken } from "@/lib/db/queries/customers";
import { getFarmById } from "@/lib/db/queries/farms";
import { fill, getDictionary, pick, resolveLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

/** One tap, no login, no "are you sure". The link in every message leads here. */
export default async function UnsubscribePage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale: raw, token } = await params;
  const locale = resolveLocale(raw);
  const copy = getDictionary(locale).shop.unsubscribe;
  const db = await getDb();
  const follow = await unsubscribeByToken(db, token);
  const farm = follow ? await getFarmById(db, follow.farmId) : null;

  return (
    <div className="shell flex min-h-[70svh] flex-col items-start justify-center gap-6 pb-24 pt-32">
      <h1 className="display-lg max-w-[16ch]">{follow ? copy.title : copy.invalid}</h1>
      {farm ? <p className="lede">{fill(copy.body, { farm: pick(locale, farm.nameEn, farm.nameAr) })}</p> : null}
      <LinkButton href={`/${locale}`} variant="primary" size="lg" arrow>
        {copy.back}
      </LinkButton>
    </div>
  );
}
