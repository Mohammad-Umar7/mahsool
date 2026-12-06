"use client";

import { useI18n } from "@/components/i18n-provider";
import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  const { t, locale } = useI18n();
  return (
    <section className="shell grid min-h-[80svh] place-items-center pt-24 text-center">
      <div>
        <p className="eyebrow">404</p>
        <h1 className="display-lg mt-4">{t.common.errors.notFoundTitle}</h1>
        <p className="lede mx-auto mt-4 max-w-md">{t.common.errors.notFoundBody}</p>
        <LinkButton href={`/${locale}`} className="mt-8" arrow>
          {t.common.errors.goHome}
        </LinkButton>
      </div>
    </section>
  );
}
