"use client";

import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import type { Recommendation } from "@/lib/server/nmc";

type Zone = { id: number; nameEn: string; nameHi: string; nameMr: string };

/** Rule-based actions for NMC, written as an editorial list: what we saw, then the action, with the numbers behind it. */
export function Recommendations({ recs, onSelect }: { recs: Recommendation[]; onSelect: (id: number) => void }) {
  const { t, lang } = useI18n();
  if (!recs.length) return <p className="border-t border-line pt-5 text-[17px] text-muted">{t("nmc.rec.none")}</p>;

  const zoneLink = (z: Zone) => (
    <button type="button" onClick={() => onSelect(z.id)} className="font-semibold text-ink underline decoration-line-strong decoration-2 underline-offset-4 hover:decoration-accent">
      {localName(z, lang)}
    </button>
  );

  // Messages contain a {zone} slot; split around it so the lane name can be a button.
  const withZone = (key: string, vars: Record<string, string | number>, z: Zone) => {
    const [a, b] = t(key, { ...vars, zone: "\u0000" }).split("\u0000");
    return (
      <>
        {a}
        {zoneLink(z)}
        {b}
      </>
    );
  };

  return (
    <ol className="border-t-2 border-ink">
      {recs.map((r, i) => {
        let body: React.ReactNode;
        let action = "";
        let zoneId: number | null = null;
        switch (r.kind) {
          case "signage":
            body = t("nmc.rec.signage", { street: r.street, peak: r.peak, count: r.count, lanes: r.lanes, pct: r.pct });
            action = t("nmc.rec.signage.action", { landmark: r.landmark });
            zoneId = r.zoneIds[0] ?? null;
            break;
          case "adjacent":
            body = withZone("nmc.rec.adjacent", { pct: r.pct }, r.zone);
            action = t("nmc.rec.adjacent.action");
            zoneId = r.zone.id;
            break;
          case "verify":
            body = withZone("nmc.rec.verify", { pct: r.pct }, r.zone);
            action = t("nmc.rec.verify.action");
            zoneId = r.zone.id;
            break;
          case "stale":
            body = withZone("nmc.rec.stale", { hours: r.hours }, r.zone);
            action = r.hasMitra ? t("nmc.rec.stale.nudge") : t("nmc.rec.stale.recruit");
            zoneId = r.zone.id;
            break;
          case "staleMore":
            body = t("nmc.rec.staleMore", { n: r.n });
            action = t("nmc.rec.staleMore.action");
            break;
        }
        const kind = r.kind === "staleMore" ? "stale" : r.kind;
        return (
          <li key={i} className="grid grid-cols-[2.5rem_1fr] gap-x-3 border-b border-line py-6 sm:grid-cols-[4rem_1fr_auto] sm:gap-x-6">
            <span className="gp-num pt-0.5 text-[28px] font-semibold text-line-strong" aria-hidden>
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="min-w-0">
              <div className="gp-kicker text-faint">{t(`nmc.rec.kind.${kind}`)}</div>
              <p className="mt-2 text-[17px] leading-relaxed text-ink">{body}</p>
              <p className="mt-3 flex items-start gap-2 text-[15px] font-semibold text-accent-deep">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className="mt-[3px] shrink-0" aria-hidden>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
                {action}
              </p>
            </div>
            {zoneId != null && (
              <button
                type="button"
                onClick={() => onSelect(zoneId)}
                className="gp-press col-start-2 mt-4 inline-flex h-11 items-center justify-self-start rounded-xl border border-line-strong bg-white px-4 text-[15px] font-medium text-ink hover:bg-wash sm:col-start-3 sm:mt-0 sm:self-center"
              >
                {t("nmc.rec.goto")}
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}
