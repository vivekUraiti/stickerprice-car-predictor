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
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  ),
  title: {
    default: "StickerPrice — Used Car Advertised Price Estimator",
    template: "%s | StickerPrice",
  },
  description:
    "Estimate the advertised price of a used car in the USA using a gradient-boosting model evaluated on real Cars.com listings. Built by Vivek Uraiti at Novosibirsk State University.",
  authors: [{ name: "Vivek Uraiti" }],
  creator: "Vivek Uraiti — Novosibirsk State University",
  openGraph: {
    title: "StickerPrice — Used Car Advertised Price Estimator",
    description:
      "Get an estimated advertised price for any used car in under 30 seconds and inspect the data and test-set errors behind it.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "StickerPrice — Used Car Advertised Price Estimator",
    description:
      "Get an estimated advertised price for any used car in under 30 seconds.",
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
      suppressHydrationWarning
      className={`${archivo.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable}`}
    >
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
