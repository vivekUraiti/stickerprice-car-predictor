import type { Metadata } from "next";
import { Archivo, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { MotionProvider } from "@/components/layout/MotionProvider";
import { ColdStartBanner } from "@/components/layout/ColdStartBanner";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { MonroneyPreloader } from "@/components/motion/MonroneyPreloader";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-archivo",
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  ),
  title: {
    default: "StickerPrice — Dual-Market (USA & Russia) Used Car Price Predictor",
    template: "%s | StickerPrice",
  },
  description:
    "Estimate advertised used-car prices across USA (Cars.com · USD · miles) and Russia (Drom.ru · RUB · km) using dedicated LightGBM models with empirical test-error bands. Built by Vivek Uraiti at Novosibirsk State University.",
  authors: [{ name: "Vivek Uraiti" }],
  creator: "Vivek Uraiti — Novosibirsk State University",
  openGraph: {
    title: "StickerPrice — USA ($ USD) & Russia (₽ RUB) Used Car Price Predictor",
    description:
      "Compare two dedicated LightGBM pricing pipelines: USA Monroney Window Sticker (Cars.com) and Russia Technical Spec Passport (Drom.ru 2007–2025).",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "StickerPrice — Dual-Market Used Car Price Predictor",
    description:
      "Estimate advertised used-car prices in USD (USA) or RUB (Russia) in under 30 seconds.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-market="us"
      suppressHydrationWarning
      className={`${archivo.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var m=new URLSearchParams(location.search).get("market");if(m!=="ru"&&m!=="us"){m=localStorage.getItem("stickerprice.market.v2");}if(m==="ru"||m==="us"){document.documentElement.dataset.market=m;}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="flex min-h-dvh flex-col bg-canvas text-ink antialiased">
        <ThemeProvider>
          <MotionProvider>
            <MonroneyPreloader />
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[2px] focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink"
            >
              Skip to main content
            </a>
            <ColdStartBanner />
            <Header />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer />
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
