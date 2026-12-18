"use client";

import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

/**
 * Top bar used on driver pages: logo left, optional middle slot, language right.
 * tone "brand" sits on the solid blue band (home page); default is white with a hairline.
 */
export function SiteHeader({ children, logoHref = "/", tone = "default" }: { children?: React.ReactNode; logoHref?: string; tone?: "default" | "brand" }) {
  const brand = tone === "brand";
  return (
    <header className={brand ? "gp-on-brand relative z-30 bg-accent" : "sticky top-0 z-30 border-b border-line bg-surface"}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo href={logoHref} tone={brand ? "onBrand" : "default"} />
        <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
          {children}
          <LanguageSwitcher tone={brand ? "onBrand" : "default"} />
        </div>
      </div>
    </header>
  );
}
