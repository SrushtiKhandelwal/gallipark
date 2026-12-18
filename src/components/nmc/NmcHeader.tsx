"use client";

import Link from "next/link";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { Logo } from "@/components/ui/Logo";
import { useI18n } from "@/lib/i18n/LanguageProvider";

/** Top bar for the NMC pages: logo, dashboard / QR links, language. */
export function NmcHeader({ current }: { current: "dashboard" | "qr" }) {
  const { t } = useI18n();
  const link = (href: string, key: string, active: boolean) => (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`relative inline-flex h-14 items-center text-[15px] font-medium transition-colors ${active ? "text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-accent" : "text-muted hover:text-ink"}`}>
      {t(key)}
    </Link>
  );
  return (
    <header className="no-print z-30 border-b border-line bg-white sm:sticky sm:top-0">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Logo href="/" />
          <span className="hidden h-5 w-px bg-line sm:block" aria-hidden />
          <span className="hidden text-[15px] font-medium text-muted sm:block">{t("nmc.header.for")}</span>
        </div>
        <nav className="flex items-center gap-4 sm:gap-6">
          {link("/nmc", "nmc.nav.dashboard", current === "dashboard")}
          {link("/nmc/qr", "nmc.nav.qr", current === "qr")}
          <LanguageSwitcher className="hidden sm:flex" />
        </nav>
      </div>
      <div className="flex justify-end border-t border-line px-4 py-2 sm:hidden">
        <LanguageSwitcher />
      </div>
    </header>
  );
}
