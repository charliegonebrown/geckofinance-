"use client";

import { useEffect, useState } from "react";
import type { TopCoin } from "@/lib/markets";
import { usd } from "@/lib/tokenScore";

/** Endless scrolling strip of live prices for the top coins (CoinGecko). */
export function Ticker() {
  const [coins, setCoins] = useState<TopCoin[]>([]);
  useEffect(() => {
    fetch("/api/markets")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j?.coins && setCoins((j.coins as TopCoin[]).slice(0, 14)))
      .catch(() => {});
  }, []);
  if (!coins.length) return <div className="h-11" />;
  const row = (
    <div className="flex shrink-0 items-center gap-8 pr-8">
      {coins.map((c) => (
        <span key={c.id} className="flex items-center gap-2 whitespace-nowrap text-sm">
          {c.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.image} alt="" className="h-5 w-5 rounded-full" />
          )}
          <span className="font-semibold">{c.symbol}</span>
          <span className="num text-cream/80">{usd(c.price)}</span>
          {c.change24h != null && (
            <span className={`num text-xs ${c.change24h >= 0 ? "text-lime-300" : "text-grade-red"}`}>
              {c.change24h >= 0 ? "▲" : "▼"} {Math.abs(c.change24h).toFixed(2)}%
            </span>
          )}
        </span>
      ))}
    </div>
  );
  return (
    <div className="relative overflow-hidden border-y border-line/70 bg-panel/50 py-2.5 [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]" aria-label="Live prices">
      <div className="ticker-track flex w-max">
        {row}
        {row}
      </div>
    </div>
  );
}
