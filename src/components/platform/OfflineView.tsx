"use client";

// Body of /offline: shown by the service worker when a page isn't cached and there's no network.

import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import { useSavedLanes } from "@/lib/platform/storage";

export function OfflineView() {
  const { t, lang } = useI18n();
  const { lanes } = useSavedLanes();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-16 pt-12">
        <svg viewBox="0 0 48 48" className="h-12 w-12 text-faint" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M6 18a26 26 0 0 1 36 0" />
          <path d="M12 25a17 17 0 0 1 24 0" />
          <path d="M18 32a8 8 0 0 1 12 0" />
          <circle cx="24" cy="38" r="1.5" fill="currentColor" />
          <path d="M8 8l32 32" className="text-full" stroke="currentColor" />
        </svg>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-ink">{t("plt.offline.title")}</h1>
        <p className="mt-3 text-lg leading-relaxed text-muted">{t("plt.offline.body")}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button size="lg" onClick={() => window.location.reload()}>
            {t("plt.offline.retry")}
          </Button>
          <ButtonLink href="/" variant="secondary" size="lg">
            {t("plt.offline.home")}
          </ButtonLink>
        </div>

        <section className="mt-14" aria-labelledby="offline-saved">
          <h2 id="offline-saved" className="text-sm font-semibold text-ink">
            {t("plt.offline.saved")}
          </h2>
          {lanes.length === 0 ? (
            <p className="mt-2 text-sm text-muted">{t("plt.offline.savedEmpty")}</p>
          ) : (
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {lanes.map((l) => (
                <li key={l.id}>
                  <Link href={`/zone/${l.id}`} className="block py-3 font-medium text-ink hover:text-accent">
                    {l.nameEn ? localName({ nameEn: l.nameEn, nameHi: l.nameHi ?? l.nameEn, nameMr: l.nameMr ?? l.nameEn }, lang) : t("plt.saved.lane", { id: l.id })}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
