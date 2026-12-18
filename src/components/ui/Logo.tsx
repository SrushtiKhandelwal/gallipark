"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/LanguageProvider";

/**
 * The mark: an Indian parking-sign "P" with a short green kerb line (a free spot in the galli).
 * tone "brand" = blue sign (on light); "inverse" = white sign with a blue P (on the blue band).
 */
export function LogoMark({ size = 28, tone = "brand" }: { size?: number; tone?: "brand" | "inverse" }) {
  const bg = tone === "inverse" ? "#ffffff" : "#1f4fd1";
  const fg = tone === "inverse" ? "#1f4fd1" : "#ffffff";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <rect width="32" height="32" rx="8" fill={bg} />
      <path d="M11 24V8h6.2a5 5 0 0 1 0 10H11" fill="none" stroke={fg} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21.5 23h4" stroke={tone === "inverse" ? "#16a34a" : "#7ee2a8"} strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ href = "/", tone = "default" }: { href?: string; tone?: "default" | "onBrand" }) {
  const { t } = useI18n();
  return (
    <Link href={href} className={`gp-press inline-flex min-h-11 items-center gap-2.5 font-semibold tracking-tight ${tone === "onBrand" ? "text-white" : "text-ink"}`}>
      <LogoMark tone={tone === "onBrand" ? "inverse" : "brand"} />
      <span className="text-[19px]">{t("app.name")}</span>
    </Link>
  );
}
