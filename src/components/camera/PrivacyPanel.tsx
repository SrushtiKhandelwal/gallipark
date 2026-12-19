"use client";

import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { CameraReadingResponse } from "@/lib/types";

export type SentReading = { json: string; bytes: number; at: number; response: CameraReadingResponse };

function fmtBytes(n: number, t: (k: string, v?: Record<string, string | number>) => string) {
  if (n < 1024) return t("cam.bytes", { n });
  return t("cam.kb", { n: (n / 1024).toFixed(1) });
}

/** The privacy proof: exactly what this device has sent, and that no picture ever left it. */
export function PrivacyPanel({ last, framesTotal, bytesTotal }: { last: SentReading | null; framesTotal: number; bytesTotal: number }) {
  const { t } = useI18n();
  const time = last ? new Date(last.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";

  return (
    <section className="mt-8" aria-labelledby="cam-left-title">
      <h2 id="cam-left-title" className="text-xl font-semibold tracking-tight">
        {t("cam.left.title")}
      </h2>
      <p className="mt-1 text-[15px] text-muted">{t("cam.left.sub")}</p>

      <div className="mt-4 overflow-hidden rounded-2xl border border-accent-line bg-accent-soft">
        <div className="flex items-baseline justify-between gap-3 border-b border-accent-line px-4 py-2.5">
          <span className="text-[13px] font-semibold text-accent-deep">{last ? t("cam.left.lastSent", { time }) : t("cam.left.nothing")}</span>
          {last && <span className="gp-num text-[13px] font-semibold text-accent-deep">{fmtBytes(last.bytes, t)}</span>}
        </div>
        <pre className="min-h-[148px] overflow-x-auto whitespace-pre-wrap px-4 py-3 font-mono text-[14px] leading-relaxed text-accent-deep">
          {last ? last.json : t("cam.left.firstSoon")}
        </pre>
      </div>

      <dl className="mt-5 grid grid-cols-2 border-t-2 border-ink">
        <Stat label={t("cam.left.analysed")} value={framesTotal.toLocaleString("en-IN")} />
        <Stat label={t("cam.left.uploaded")} value="0" good />
        <Stat label={t("cam.left.video")} value={t("cam.bytes", { n: 0 })} good />
        <Stat label={t("cam.left.data")} value={fmtBytes(bytesTotal, t)} />
      </dl>
      <p className="mt-3 text-[13px] leading-snug text-faint">{t("cam.left.foot")}</p>
    </section>
  );
}

function Stat({ label, value, good = false }: { label: string; value: string; good?: boolean }) {
  return (
    <div className="border-b border-line py-3 pr-3 [&:nth-child(even)]:border-l [&:nth-child(even)]:pl-3">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={`gp-num mt-0.5 text-[26px] font-semibold leading-tight ${good ? "text-free" : "text-ink"}`}>{value}</dd>
    </div>
  );
}
