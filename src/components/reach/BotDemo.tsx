"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { PSign } from "@/components/brand/PSign";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { VoiceSearchButton } from "@/components/voice/VoiceSearchButton";
import { getDeviceId } from "@/lib/device";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { Lang } from "@/lib/i18n/types";
import { speak, stopSpeaking } from "@/lib/reach/speak";

type Msg = { id: number; from: "user" | "bot"; text: string; lang?: Lang };

const SUGGESTIONS: Record<Lang, string[]> = {
  en: ["PARK SITABULDI", "PARK DHARAMPETH 2W", "Sadar parking", "HELP"],
  hi: ["सीताबर्डी के पास पार्किंग", "सदर पार्किंग", "धरमपेठ में बाइक पार्किंग", "मदद"],
  mr: ["धरमपेठ मध्ये पार्किंग", "सीताबर्डी जवळ पार्किंग कुठे आहे", "सदर मध्ये दुचाकी पार्किंग", "मदत"],
};

/** SMS / chat bot demo (R2): a phone-sized chat that simulates an SMS or WhatsApp Business integration. */
export function BotDemo() {
  const { lang, t } = useI18n();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setDraft("");
    setMessages((m) => [...m, { id: nextId.current++, from: "user", text: message }]);
    setBusy(true);
    try {
      const res = await fetch("/api/bot", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, lang, deviceId: getDeviceId() }),
      });
      const json = (await res.json().catch(() => ({}))) as { reply?: string; lang?: Lang };
      const reply = res.ok && json.reply ? json.reply : t("error.generic");
      setMessages((m) => [...m, { id: nextId.current++, from: "bot", text: reply, lang: json.lang }]);
    } catch {
      setMessages((m) => [...m, { id: nextId.current++, from: "bot", text: navigator.onLine ? t("error.generic") : t("error.offline") }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-20 pt-10 md:grid md:grid-cols-[minmax(0,1fr)_400px] md:items-start md:gap-16 md:pt-16">
        <section className="max-w-xl md:pt-6">
          <p className="gp-kicker text-accent">{t("bot.kicker")}</p>
          <h1 className="gp-display mt-3 text-4xl font-semibold text-ink md:text-[52px]">{t("bot.title")}</h1>
          <p className="mt-5 text-[19px] leading-relaxed text-muted">{t("bot.intro")}</p>
          <dl className="mt-10 border-t-2 border-ink text-[15px]">
            {(["park", "report", "lane"] as const).map((k) => (
              <div key={k} className="grid gap-1 border-b border-line py-3 sm:grid-cols-[10rem_1fr] sm:items-baseline sm:gap-4">
                <dt>
                  <button type="button" onClick={() => send(t(`bot.cmd.${k}`))} disabled={busy} className="inline-flex min-h-11 items-center text-left font-mono text-[15px] font-semibold text-accent-deep underline decoration-accent-line underline-offset-4 hover:decoration-accent disabled:text-faint">
                    {t(`bot.cmd.${k}`)}
                  </button>
                </dt>
                <dd className="leading-relaxed text-muted">{t(`bot.cmd.${k}.desc`)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 flex items-start gap-2 text-[13px] leading-relaxed text-faint">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full border-[1.5px] border-dashed border-faint" aria-hidden />
            {t("bot.simNote")}
          </p>
        </section>

        <section aria-label={t("bot.phoneLabel")} className="mx-auto mt-12 w-full max-w-[400px] md:mt-0">
          <div className="flex h-[680px] max-h-[82dvh] flex-col overflow-hidden rounded-[32px] border border-line-strong bg-white">
            <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
              <PSign size={36} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[16px] font-semibold text-ink">{t("bot.contact")}</div>
                <div className="text-[13px] text-muted">{t("bot.contactSub")}</div>
              </div>
              <span className="gp-kicker text-faint">{t("bot.demoTag")}</span>
            </div>

            <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto bg-canvas px-4 py-4" aria-live="polite">
              <Bubble from="bot" text={t("bot.welcome")} />
              {messages.map((m) => (
                <Bubble key={m.id} from={m.from} text={m.text} speakLang={m.lang} />
              ))}
              {busy && (
                <div className="inline-flex w-fit items-center gap-1 rounded-2xl rounded-bl-md border border-line bg-white px-4 py-3.5" role="status" aria-label={t("bot.typing")}>
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-faint" style={{ animationDelay: `${i * 160}ms` }} />
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-line px-3 pb-3 pt-2">
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2" role="group" aria-label={t("bot.suggestions")}>
                {SUGGESTIONS[lang].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    disabled={busy}
                    className="gp-press h-10 shrink-0 rounded-lg border border-line-strong bg-white px-3 text-[14px] font-medium text-ink transition-colors hover:bg-wash disabled:text-faint"
                  >
                    {s}
                  </button>
                ))}
              </div>
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(draft);
                }}
              >
                <label className="sr-only" htmlFor="bot-input">
                  {t("bot.placeholder")}
                </label>
                <input
                  id="bot-input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t("bot.placeholder")}
                  autoComplete="off"
                  className="h-12 min-w-0 flex-1 rounded-xl border border-line-strong bg-white px-3.5 text-base outline-none focus:border-accent"
                />
                <VoiceSearchButton onResult={(text) => send(text)} />
                <button
                  type="submit"
                  disabled={busy || !draft.trim()}
                  className="gp-press h-12 rounded-xl bg-accent px-4 text-[15px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:bg-line-strong disabled:text-muted"
                >
                  {t("bot.send")}
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

const LINK_RE = /(\S+\/zone\/\d+(?:\?lang=(?:en|hi|mr))?)/g;

function Bubble({ from, text, speakLang }: { from: "user" | "bot"; text: string; speakLang?: Lang }) {
  const mine = from === "user";
  const parts = text.split(LINK_RE);
  return (
    <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
      <div
        className={`max-w-[88%] whitespace-pre-wrap break-words px-4 py-2.5 text-[15px] leading-relaxed ${
          mine ? "rounded-2xl rounded-br-md bg-accent text-white" : "rounded-2xl rounded-bl-md border border-line bg-white text-ink"
        }`}
      >
        {parts.map((p, i) =>
          i % 2 === 1 ? (
            <Link key={i} href={p.slice(p.indexOf("/zone/"))} className={`underline underline-offset-2 ${mine ? "text-white" : "text-accent"}`}>
              {p}
            </Link>
          ) : (
            <Fragment key={i}>{p}</Fragment>
          ),
        )}
      </div>
      {!mine && speakLang && <SpeakReply text={text.replace(LINK_RE, "")} lang={speakLang} />}
    </div>
  );
}

/** Small "Listen" under bot replies, spoken in the reply's own language (not the UI language). */
function SpeakReply({ text, lang }: { text: string; lang: Lang }) {
  const { t } = useI18n();
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (on) {
          stopSpeaking();
          setOn(false);
          return;
        }
        setOn(true);
        try {
          await speak(text.replace(/#/g, " "), lang);
        } finally {
          setOn(false);
        }
      }}
      className="mt-1 inline-flex min-h-9 items-center gap-1.5 px-1 text-[13px] font-medium text-muted hover:text-accent"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {on ? <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none" /> : <><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></>}
      </svg>
      {on ? t("speak.stop") : t("speak.listen")}
    </button>
  );
}

