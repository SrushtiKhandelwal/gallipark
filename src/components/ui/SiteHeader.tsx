"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

/** The four places a judge, driver or city officer needs. Same order everywhere. */
export const NAV: { href: string; key: string }[] = [
  { href: "/", key: "nav.find" },
  { href: "/camera", key: "nav.camera" },
  { href: "/nmc", key: "nav.nmc" },
  { href: "/about", key: "nav.how" },
];

function isActive(path: string | null, href: string) {
  if (!path) return false;
  if (href === "/") return path === "/" || path.startsWith("/area") || path.startsWith("/zone");
  return path === href || path.startsWith(`${href}/`);
}

/**
 * Top bar used on driver pages: logo left, primary nav, optional slot, language right.
 * On phones the nav folds into a Menu button. tone "brand" sits on the solid blue band (home page).
 */
export function SiteHeader({ children, logoHref = "/", tone = "default" }: { children?: React.ReactNode; logoHref?: string; tone?: "default" | "brand" }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const brand = tone === "brand";

  return (
    <header className={brand ? "gp-on-brand relative z-30 bg-accent" : "sticky top-0 z-30 border-b border-line bg-surface"}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo href={logoHref} tone={brand ? "onBrand" : "default"} />
        <nav aria-label={t("nav.label")} className="hidden flex-1 items-center justify-center gap-1 lg:flex">
          <Suspense fallback={<NavLinks path={null} kind="bar" brand={brand} />}>
            <PathNav kind="bar" brand={brand} />
          </Suspense>
        </nav>
        <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
          {children}
          <LanguageSwitcher tone={brand ? "onBrand" : "default"} />
          <button
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={t("nav.menu")}
            onClick={() => setOpen(!open)}
            className={`gp-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border lg:hidden ${
              brand ? "border-white/35 text-white hover:bg-white/10" : "border-line-strong bg-surface text-ink hover:bg-wash"
            }`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <nav id="site-menu" aria-label={t("nav.label")} className="absolute inset-x-0 top-16 z-40 px-3 lg:hidden">
          <ul className="animate-fade-in divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-float">
            <Suspense fallback={<NavLinks path={null} kind="menu" onPick={() => setOpen(false)} />}>
              <PathNav kind="menu" onPick={() => setOpen(false)} />
            </Suspense>
          </ul>
        </nav>
      )}
    </header>
  );
}

type NavProps = { kind: "bar" | "menu"; brand?: boolean; onPick?: () => void };

/** Reads the URL, so it renders inside <Suspense> (the fallback shows the same links unmarked). */
function PathNav(props: NavProps) {
  return <NavLinks path={usePathname()} {...props} />;
}

function NavLinks({ path, kind, brand = false, onPick }: NavProps & { path: string | null }) {
  const { t } = useI18n();
  return NAV.map(({ href, key }) => {
    const on = isActive(path, href);
    if (kind === "menu")
      return (
        <li key={href}>
          <Link
            href={href}
            onClick={onPick}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-14 items-center justify-between px-5 text-[17px] font-semibold ${on ? "bg-accent-soft text-accent-deep" : "text-ink hover:bg-wash"}`}
          >
            {t(key)}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-faint" aria-hidden>
              <path d="M9 6l6 6-6 6" />
            </svg>
          </Link>
        </li>
      );
    return (
      <Link
        key={href}
        href={href}
        aria-current={on ? "page" : undefined}
        className={`inline-flex h-11 items-center rounded-xl px-3 text-[15px] font-semibold transition-colors ${
          brand
            ? on
              ? "text-white underline decoration-2 underline-offset-[10px]"
              : "text-white/80 hover:bg-white/10 hover:text-white"
            : on
              ? "text-accent underline decoration-2 underline-offset-[10px]"
              : "text-muted hover:bg-wash hover:text-ink"
        }`}
      >
        {t(key)}
      </Link>
    );
  });
}
