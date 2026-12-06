"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Dictionary, Locale } from "@/lib/i18n";

type I18nValue = { locale: Locale; dir: "ltr" | "rtl"; t: Dictionary };

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({
  locale,
  dictionary,
  children,
}: {
  locale: Locale;
  dictionary: Dictionary;
  children: ReactNode;
}) {
  const value: I18nValue = { locale, dir: locale === "ar" ? "rtl" : "ltr", t: dictionary };
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside <I18nProvider>");
  return value;
}

/** Build a locale-prefixed href: href("/farms") -> "/ar/farms". */
export function useHref(): (path: string) => string {
  const { locale } = useI18n();
  return (path: string) => `/${locale}${path === "/" ? "" : path}`;
}
