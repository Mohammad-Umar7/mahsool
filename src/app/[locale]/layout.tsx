import type { Metadata, Viewport } from "next";
import { Alexandria, IBM_Plex_Mono, Readex_Pro } from "next/font/google";
import type { ReactNode } from "react";
import { I18nProvider } from "@/components/i18n-provider";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getDictionary, localeMeta, locales, resolveLocale } from "@/lib/i18n";
import "../globals.css";

const alexandria = Alexandria({
  subsets: ["latin", "arabic"],
  variable: "--font-alexandria",
  display: "swap",
});

const readex = Readex_Pro({
  subsets: ["latin", "arabic"],
  variable: "--font-readex",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = getDictionary(locale);
  const title = `${t.common.brand.name} · ${t.common.brand.nameOther}`;
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: title, template: `%s · ${t.common.brand.name}` },
    description: t.common.brand.tagline,
    openGraph: { title, description: t.common.brand.tagline, type: "website", locale },
    alternates: { languages: { en: "/en", ar: "/ar" } },
  };
}

export const viewport: Viewport = {
  themeColor: "#0d1b15",
  width: "device-width",
  initialScale: 1,
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = resolveLocale((await params).locale);
  const t = getDictionary(locale);
  return (
    <html
      lang={locale}
      dir={localeMeta[locale].dir}
      className={`${alexandria.variable} ${readex.variable} ${plexMono.variable}`}
    >
      <body className="min-h-dvh">
        <I18nProvider locale={locale} dictionary={t}>
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter locale={locale} t={t} />
        </I18nProvider>
      </body>
    </html>
  );
}
