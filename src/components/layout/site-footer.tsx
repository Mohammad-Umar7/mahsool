import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import type { Dictionary, Locale } from "@/lib/i18n";

const REPO_URL = "https://github.com/Mohammad-umer7/mahsool";

export function SiteFooter({ locale, t }: { locale: Locale; t: Dictionary }) {
  const href = (path: string) => `/${locale}${path}`;
  return (
    <footer className="relative mt-24 bg-oasis-950 text-white">
      <div className="shell grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo name={t.common.brand.name} nameOther={t.common.brand.nameOther} tone="light" />
          <p className="mt-5 text-white/65">{t.common.footer.line}</p>
          <p className="mt-3 text-sm text-white/45">{t.common.footer.privacy}</p>
        </div>

        <nav className="flex flex-col gap-3 text-white/75" aria-label="Footer">
          <Link className="hover:text-white" href={href("/farms")}>
            {t.common.nav.farms}
          </Link>
          <Link className="hover:text-white" href={`${href("")}#how`}>
            {t.common.nav.how}
          </Link>
          <Link className="hover:text-white" href={href("/ops")}>
            {t.common.nav.agents}
          </Link>
          <Link className="hover:text-white" href={href("/host")}>
            {t.common.nav.host}
          </Link>
        </nav>

        <div className="flex flex-col gap-3 text-sm text-white/55">
          <span>{t.common.footer.hackathon}</span>
          <span>{t.common.footer.team}</span>
          <a className="text-white/75 underline-offset-4 hover:text-white hover:underline" href={REPO_URL}>
            {t.common.footer.openSource}
          </a>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="shell flex flex-wrap items-center justify-between gap-3 py-5 text-xs text-white/40">
          <span>© 2026 {t.common.brand.name}</span>
          <span>{t.common.demo.long}</span>
        </div>
      </div>
    </footer>
  );
}
