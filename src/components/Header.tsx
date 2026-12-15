import Link from "next/link";
import { GeckoSvg } from "./Gecko";
import { WalletButton } from "./WalletButton";

const NAV = [
  { href: "/wallet", label: "My wallet" },
  { href: "/markets", label: "News & mood" },
  { href: "/stocks", label: "Tokenized stocks" },
  { href: "/research", label: "Research" },
  { href: "/backtest", label: "Backtest" },
  { href: "/method", label: "How it works" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-moss-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 md:py-3">
        <Link href="/" className="logo-gecko flex items-center gap-2 shrink-0">
          <GeckoSvg className="h-8 w-12 md:h-9 md:w-16 -ml-2" title="GeckoFinance logo" />
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight">
            <span className="text-lime-300">Gecko</span>Finance
          </span>
        </Link>
        <nav className="hidden md:flex items-center gap-1 text-sm ml-4">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-full px-3 py-1.5 text-muted hover:text-cream hover:bg-moss-800 transition">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto">
          <WalletButton />
        </div>
      </div>
      <nav className="md:hidden flex gap-1.5 overflow-x-auto px-4 pb-2.5 text-xs [scrollbar-width:none]">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="shrink-0 rounded-full border border-line px-3 py-1 text-muted">
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line/70">
      <div className="mx-auto max-w-6xl px-4 py-8 text-xs text-muted space-y-2">
        <p>
          <strong className="text-cream">Not financial advice.</strong> GeckoFinance (TokenGrade) is a research and screening tool. Grades summarise public data, can be wrong
          or stale, and say nothing about your personal situation.
        </p>
        <p>
          Data provided by{" "}
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="text-lime-300 underline underline-offset-2">
            CoinGecko
          </a>
          . Company financials from{" "}
          <a href="https://www.sec.gov/edgar" target="_blank" rel="noreferrer" className="text-lime-300 underline underline-offset-2">
            SEC EDGAR
          </a>
          . Underlying share prices from public quote sources (labelled where used). Wallet balances read from Solana mainnet RPC.
        </p>
        <p>Built for the CoinGecko × Superteam “Long Tail” hackathon.</p>
      </div>
    </footer>
  );
}
