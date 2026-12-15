"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { TopCoin, FearGreed } from "@/lib/markets";
import { MintSearch } from "@/components/MintSearch";
import { Sparkline } from "@/components/Charts";
import { NotAdvice, Skeleton } from "@/components/ui";
import { IconWallet, IconSearch, IconChart, IconBuilding, IconArrow } from "@/components/Icons";
import { usd } from "@/lib/tokenScore";

const ACTIONS = [
  { href: "/wallet", label: "Grade wallet", Icon: IconWallet },
  { href: "/stocks", label: "Stocks", Icon: IconBuilding },
  { href: "/research", label: "Research", Icon: IconSearch },
  { href: "/backtest", label: "Backtest", Icon: IconChart },
];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function Change({ v, className = "" }: { v: number | null; className?: string }) {
  if (v == null) return <span className={`text-muted ${className}`}>n/a</span>;
  const up = v >= 0;
  return (
    <span className={`inline-flex items-center gap-1 num ${up ? "text-lime-300" : "text-grade-red"} ${className}`}>
      <IconArrow up={up} className="h-2.5 w-2.5" />
      {Math.abs(v).toFixed(2)}%
    </span>
  );
}

export function CoinLogo({ src, symbol, size = "h-9 w-9" }: { src: string | null; symbol: string; size?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className={`${size} shrink-0 rounded-full bg-ink`} />
  ) : (
    <div className={`${size} shrink-0 rounded-full bg-moss-800 grid place-items-center text-[10px] font-bold`}>{symbol.slice(0, 3)}</div>
  );
}

export function HomeDashboard() {
  const [coins, setCoins] = useState<TopCoin[] | null>(null);
  const [fng, setFng] = useState<FearGreed | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<"trending" | "gainers" | "losers">("trending");
  const [hello, setHello] = useState("Welcome");

  useEffect(() => {
    setHello(greeting());
    fetch("/api/markets")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => {
        setCoins(j.coins);
        setFng(j.fearGreed);
      })
      .catch(() => setFailed(true));
  }, []);

  const growing = useMemo(() => (coins ? [...coins].filter((c) => c.change7d != null).sort((a, b) => b.change7d! - a.change7d!).slice(0, 8) : []), [coins]);
  const movers = useMemo(() => {
    if (!coins) return [];
    if (tab === "gainers") return [...coins].filter((c) => c.change24h != null).sort((a, b) => b.change24h! - a.change24h!).slice(0, 8);
    if (tab === "losers") return [...coins].filter((c) => c.change24h != null).sort((a, b) => a.change24h! - b.change24h!).slice(0, 8);
    return coins.slice(0, 8);
  }, [coins, tab]);
  const btc = coins?.find((c) => c.id === "bitcoin");

  return (
    <div className="space-y-7">
      {/* hero */}
      <section className="card-glow p-5 md:p-7">
        <p className="text-sm text-cream/80">{hello} 👋</p>
        <h1 className="mt-1 font-display text-[28px] leading-tight md:text-5xl font-extrabold tracking-tight">
          Know what you <span className="text-lime-300">really</span> hold.
        </h1>
        <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-2">
          <div>
            <div className="text-xs text-muted">Market mood</div>
            <div className="flex items-baseline gap-2">
              <span className="num text-4xl font-bold">{fng ? fng.value : "—"}</span>
              <span className={`text-sm font-semibold ${!fng ? "text-muted" : fng.value >= 55 ? "text-lime-300" : fng.value >= 45 ? "text-grade-amber" : "text-grade-red"}`}>{fng?.label ?? ""}</span>
            </div>
          </div>
          {btc && (
            <div>
              <div className="text-xs text-muted">Bitcoin</div>
              <div className="flex items-baseline gap-2">
                <span className="num text-xl font-semibold">{usd(btc.price)}</span>
                <Change v={btc.change24h} className="text-sm" />
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 grid grid-cols-4 gap-2">
          {ACTIONS.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="group flex flex-col items-center gap-2 text-xs text-cream/85">
              <span className="grid h-14 w-14 place-items-center rounded-full border border-cream/10 bg-ink/40 backdrop-blur transition group-hover:border-lime-300/60 group-active:scale-95">
                <Icon className="h-5 w-5" />
              </span>
              {label}
            </Link>
          ))}
        </div>
      </section>

      <section>
        <MintSearch big />
      </section>

      {/* top growing */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-xl font-bold">Top growing this week</h2>
          <Link href="/markets" className="text-xs text-muted hover:text-cream">
            See all
          </Link>
        </div>
        {!coins && !failed && (
          <div className="flex gap-3 overflow-hidden">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-36 w-40 shrink-0" />
            ))}
          </div>
        )}
        {failed && <p className="text-sm text-muted">Market data isn’t available right now.</p>}
        <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
          {growing.map((c) => (
            <Link key={c.id} href={`/markets/${c.id}`} className="card w-40 shrink-0 snap-start p-4 transition hover:border-lime-300/40">
              <div className="flex items-center gap-2">
                <CoinLogo src={c.image} symbol={c.symbol} size="h-8 w-8" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{c.name}</div>
                  <div className="text-[11px] text-muted">{c.symbol}</div>
                </div>
              </div>
              <Sparkline data={c.spark} up={(c.change7d ?? 0) >= 0} className="mt-3 h-9 w-full" />
              <div className="mt-2 num text-base font-semibold">{usd(c.price)}</div>
              <Change v={c.change7d} className="text-xs" />
            </Link>
          ))}
        </div>
      </section>

      {/* top movers */}
      <section>
        <h2 className="mb-3 font-display text-xl font-bold">Top movers</h2>
        <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
          {(
            [
              ["trending", "Trending"],
              ["gainers", "Gainers"],
              ["losers", "Losers"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition ${tab === k ? "pill-active" : "border-line text-muted hover:text-cream"}`}
            >
              {l}
            </button>
          ))}
        </div>
        <ul className="card divide-y divide-line/70 px-4">
          {!coins && !failed && [0, 1, 2, 3].map((i) => <li key={i} className="py-3"><Skeleton className="h-9" /></li>)}
          {movers.map((c) => (
            <li key={c.id}>
              <Link href={`/markets/${c.id}`} className="flex items-center gap-3 py-3">
                <CoinLogo src={c.image} symbol={c.symbol} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{c.name}</div>
                  <div className="text-xs text-muted">{c.symbol}</div>
                </div>
                <Sparkline data={c.spark} up={(c.change7d ?? 0) >= 0} className="hidden sm:block h-8 w-24" />
                <div className="text-right">
                  <div className="num font-semibold">{usd(c.price)}</div>
                  <Change v={c.change24h} className="text-xs" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* what you can do */}
      <section className="grid gap-3 md:grid-cols-2">
        {[
          { href: "/wallet", t: "Grade your Solana wallet", b: "Every token and tokenized stock you hold, graded green, amber or red, with the biggest risk called out." },
          { href: "/stocks", t: "Tokenized stocks", b: "Is the business good, does the token track the real share, and can you sell easily?" },
          { href: "/research", t: "Research any company", b: "Thousands of US companies, or type in the numbers yourself, and set your own value assumptions." },
          { href: "/backtest", t: "Does the score work?", b: "Run the backtest with your own key and see how similar scores did 30 and 90 days later." },
        ].map((f) => (
          <Link key={f.href} href={f.href} className="card group flex items-center gap-4 p-5 transition hover:border-lime-300/40">
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold group-hover:text-lime-300 transition">{f.t}</div>
              <p className="mt-1 text-sm text-muted">{f.b}</p>
            </div>
            <span className="icon-btn h-9 w-9 shrink-0 text-lime-300">→</span>
          </Link>
        ))}
      </section>
      <NotAdvice />
    </div>
  );
}
