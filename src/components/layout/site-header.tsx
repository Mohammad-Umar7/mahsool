"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, ShoppingBag, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Logo } from "@/components/brand/logo";
import { useHref, useI18n } from "@/components/i18n-provider";
import { otherLocale, swapLocale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils/cn";
import { useCartCount } from "@/lib/cart/store";

export function SiteHeader() {
  const { t, locale } = useI18n();
  const href = useHref();
  const pathname = usePathname() ?? `/${locale}`;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const cartCount = useCartCount();

  // Pages that open on a full-bleed scene get a see-through header at the top.
  const overScene = pathname === `/${locale}` || /\/farm\/[^/]+$/.test(pathname);
  const light = overScene && !scrolled && !open;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const links = [
    { href: href("/farms"), label: t.common.nav.farms },
    { href: `${href("/")}#how`, label: t.common.nav.how },
    { href: href("/ops"), label: t.common.nav.agents },
  ];

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500",
        light
          ? "border-b border-transparent bg-transparent"
          : "border-b border-line/80 bg-paper/85 backdrop-blur-xl",
      )}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        {t.common.nav.skip}
      </a>
      <div className="shell flex h-16 items-center justify-between gap-4">
        <Link href={href("/")} aria-label={t.common.brand.name}>
          <Logo
            name={t.common.brand.name}
            nameOther={t.common.brand.nameOther}
            tone={light ? "light" : "ink"}
          />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "rounded-full px-4 py-2 text-[0.92rem] font-medium transition-colors",
                light ? "text-white/85 hover:bg-white/10 hover:text-white" : "text-ink-2 hover:bg-ink/[0.06] hover:text-ink",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <Link
            href={swapLocale(pathname, otherLocale(locale))}
            hrefLang={otherLocale(locale)}
            className={cn(
              "rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
              light ? "text-white/85 hover:bg-white/10" : "text-ink-2 hover:bg-ink/[0.06]",
            )}
          >
            {t.common.nav.switchLanguage}
          </Link>
          <Link
            href={href("/cart")}
            aria-label={`${t.common.nav.cart} (${cartCount})`}
            className={cn(
              "relative grid h-10 w-10 place-items-center rounded-full transition-colors",
              light ? "text-white hover:bg-white/10" : "text-ink hover:bg-ink/[0.06]",
            )}
          >
            <ShoppingBag className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
            {cartCount > 0 ? (
              <span className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-sun-500 px-1 text-[0.68rem] font-semibold text-ink">
                {cartCount}
              </span>
            ) : null}
          </Link>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label={open ? t.common.nav.close : t.common.nav.menu}
            className={cn(
              "grid h-10 w-10 place-items-center rounded-full md:hidden",
              light ? "text-white hover:bg-white/10" : "text-ink hover:bg-ink/[0.06]",
            )}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.nav
            key="mobile-nav"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-line bg-paper md:hidden"
            aria-label="Mobile"
          >
            <div className="shell flex flex-col py-3">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-2xl px-3 py-3.5 font-display text-xl font-medium text-ink hover:bg-ink/[0.05]"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
