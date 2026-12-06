import { Hero } from "@/components/home/hero";
import { getDictionary, resolveLocale } from "@/lib/i18n";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = resolveLocale((await params).locale);
  const t = getDictionary(locale);

  return (
    <>
      <Hero locale={locale} t={t} farmHref={`/${locale}/farms`} />
    </>
  );
}
