"use client";

import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

/** Top bar used on driver pages: logo left, optional middle slot, language right. */
export function SiteHeader({ children, logoHref = "/" }: { children?: React.ReactNode; logoHref?: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
        <Logo href={logoHref} />
        <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
          {children}
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
