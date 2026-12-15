import type { Metadata } from "next";
import { Inter, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Header, Footer } from "@/components/Header";
import { GeckoIntro } from "@/components/GeckoIntro";
import { WalletProviders } from "@/components/WalletProviders";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space", weight: ["500", "700"] });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-jb" });

export const metadata: Metadata = {
  title: "GeckoFinance: honest grades for Solana tokens & tokenized stocks",
  description:
    "Connect a Solana wallet and get a quality and risk grade for every crypto token and tokenized stock you hold, with backtest evidence. Research tool, not financial advice.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${space.variable} ${mono.variable}`}>
      <body className="antialiased overflow-x-hidden">
        <WalletProviders>
          <GeckoIntro />
          <Header />
          <main className="mx-auto max-w-6xl px-4 pt-8">{children}</main>
          <Footer />
        </WalletProviders>
      </body>
    </html>
  );
}
