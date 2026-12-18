"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/LanguageProvider";

/** The mark: a parking-sign "P" square with a lane line. Plain, no glow. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#1f4fd1" />
      <path d="M11 24V8h6.2a5 5 0 0 1 0 10H11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21.5 22.5h4" stroke="#7ee2a8" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  const { t } = useI18n();
  return (
    <Link href={href} className="inline-flex items-center gap-2 font-semibold tracking-tight text-ink">
      <LogoMark />
      <span className="text-lg">{t("app.name")}</span>
    </Link>
  );
}
