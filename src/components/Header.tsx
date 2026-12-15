"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GeckoSvg } from "./Gecko";
import { WalletButton } from "./WalletButton";
import { IconHome, IconPulse, IconWallet, IconBuilding, IconSearch } from "./Icons";

const TABS = [
  { href: "/home", label: "Home", Icon: IconHome },
  { href: "/markets", label: "Markets", Icon: IconPulse },
  { href: "/wallet", label: "Wallet", Icon: IconWallet },
  { href: "/stocks", label: "Stocks", Icon: IconBuilding },
  { href: "/research", label: "Research", Icon: IconSearch },
];
const MORE = [
  { href: "/backtest", label: "Backtest" },
  { href: "/method", label: "How it works" },
];

const isActive = (path: string, href: string) => path === href || path.startsWith(href + "/");

export function Header() {
  const path = usePathname() ?? "/";
  if (path === "/") return <LandingHeader />;
  return (
    <>
      <header className="sticky top-0 z-40 bg-moss-950/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
          <Link href="/" className="logo-gecko flex min-w-0 items-center gap-1.5">
            <GeckoSvg className="h-8 w-12 shrink-0 -ml-2" title="GeckoFinance logo" />
            <span className="truncate font-display text-[17px] md:text-lg font-extrabold tracking-tight">
              <span className="text-lime-300">Gecko</span>Finance
            </span>
          </Link>
          <nav className="hidden md:flex items-center gap-1 rounded-full border border-line bg-panel/70 p-1 ml-4 text-sm">
            {[...TABS, ...MORE].map((t) => (
              <Link
                key={t.href}
                href={t.href}
                className={`rounded-full px-3.5 py-1.5 transition ${isActive(path, t.href) ? "bg-moss-800 text-cream" : "text-muted hover:text-cream"}`}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <WalletButton />
          </div>
        </div>
      </header>

      {/* phone: bottom tab bar, like a native app */}
      <nav
        className="md:hidden fixed inset-x-3 bottom-3 z-50 rounded-[28px] border border-line bg-panel/85 backdrop-blur-xl shadow-[0_10px_40px_rgba(0,0,0,0.6)]"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Main"
      >
        <ul className="grid grid-cols-5">
          {TABS.map(({ href, label, Icon }) => {
            const on = isActive(path, href);
            return (
              <li key={href}>
                <Link href={href} className={`flex flex-col items-center gap-1 py-2.5 text-[11px] transition ${on ? "text-lime-300" : "text-muted"}`}>
                  <span className={`grid h-8 w-12 place-items-center rounded-full transition ${on ? "bg-lime-300/12" : ""}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

function LandingHeader() {
  return (
    <header className="sticky top-0 z-40 bg-moss-950/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link href="/" className="logo-gecko flex min-w-0 items-center gap-1.5">
          <GeckoSvg className="h-8 w-12 shrink-0 -ml-2" title="GeckoFinance logo" />
          <span className="truncate font-display text-[17px] md:text-lg font-extrabold tracking-tight">
            <span className="text-lime-300">Gecko</span>Finance
          </span>
        </Link>
        <nav className="hidden md:flex items-center gap-1 ml-6 text-sm">
          {[...TABS.slice(1), ...MORE].map((t) => (
            <Link key={t.href} href={t.href} className="rounded-full px-3 py-1.5 text-muted transition hover:text-cream">
              {t.label}
            </Link>
          ))}
        </nav>
        <Link href="/home" className="btn-lime ml-auto shrink-0 px-5 py-2 text-sm">
          Open app
        </Link>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line/70 pb-28 md:pb-0">
      <div className="mx-auto max-w-6xl px-4 py-8 text-xs text-muted space-y-2">
        <div className="flex flex-wrap gap-x-4 gap-y-1 pb-2">
          {MORE.map((m) => (
            <Link key={m.href} href={m.href} className="text-cream/80 underline-offset-2 hover:underline">
              {m.label}
            </Link>
          ))}
        </div>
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
          . Other sources are labelled where used. Wallet balances read from Solana mainnet RPC.
        </p>
        <p>Built for the CoinGecko × Superteam “Long Tail” hackathon.</p>
      </div>
    </footer>
  );
}
