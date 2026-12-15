import type { Metadata } from "next";
import "./globals.css";
import { Header, Footer } from "@/components/Header";
import { GeckoIntro } from "@/components/GeckoIntro";
import { WalletProviders } from "@/components/WalletProviders";
import { ServiceWorker } from "@/components/ServiceWorker";

// Fonts load in the browser (not via next/font) so the build never depends on fetching Google Fonts.
const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap";

export const metadata: Metadata = {
  title: "GeckoFinance: honest grades for Solana tokens & tokenized stocks",
  description:
    "Connect a Solana wallet and get a quality and risk grade for every crypto token and tokenized stock you hold, with backtest evidence. Research tool, not financial advice.",
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "GeckoFinance", statusBarStyle: "black-translucent" },
};

export const viewport = { themeColor: "#0a0b08" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href={FONTS_URL} />
      </head>
      <body className="antialiased overflow-x-hidden">
        <ServiceWorker />
        <WalletProviders>
          <GeckoIntro />
          <Header />
          <main className="mx-auto max-w-6xl px-4 pt-4 md:pt-8">{children}</main>
          <Footer />
        </WalletProviders>
      </body>
    </html>
  );
}
