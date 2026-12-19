import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Noto_Sans_Devanagari } from "next/font/google";
import { LanguageProvider } from "@/lib/i18n/LanguageProvider";
import { RegisterServiceWorker } from "@/components/platform/RegisterServiceWorker";
import { DesktopFrame } from "@/components/platform/DesktopFrame";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const devanagari = Noto_Sans_Devanagari({ variable: "--font-devanagari", subsets: ["devanagari"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "SpotLens — find free side-lane parking in Nagpur", template: "%s · SpotLens" },
  description:
    "SpotLens shows legal, free parking in the side lanes next to Nagpur's busiest streets — live, in English, Hindi and Marathi, with voice search. Built for Junction 2027.",
  applicationName: "SpotLens",
};

export const viewport: Viewport = {
  themeColor: "#1f4fd1",
  width: "device-width",
  initialScale: 1,
};

// Runs before paint: on a wide screen (and not already inside the phone frame), show the app
// inside a phone. Desktop-first pages (/nmc, /sign) and ?frame=0 stay full width.
const FRAME_SCRIPT = `(function(){try{var d=document.documentElement;if(window.self!==window.top){d.dataset.embedded="1";return}if(/[?&]frame=0/.test(location.search))return;if(/^\\/(nmc|sign)(\\/|$)/.test(location.pathname))return;if(window.innerWidth<900)return;d.dataset.framed="1"}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} ${devanagari.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: FRAME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        <LanguageProvider>
          {children}
          <RegisterServiceWorker />
          <DesktopFrame />
        </LanguageProvider>
      </body>
    </html>
  );
}
