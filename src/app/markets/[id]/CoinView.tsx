"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { TopCoin, CoinLinks, CoinMood } from "@/lib/markets";
import { PriceChart } from "@/components/Charts";
import { CoinDetail } from "../MarketsView";
import { Change, CoinLogo } from "@/app/HomeDashboard";
import { ErrorBox, NotAdvice, Skeleton } from "@/components/ui";

const RANGES = [
  { d: 1, l: "1 Day" },
  { d: 7, l: "1 Week" },
  { d: 30, l: "1 Month" },
  { d: 180, l: "6 Months" },
  { d: 365, l: "1 Year" },
];

export function CoinView({ id }: { id: string }) {
  const [coin, setCoin] = useState<TopCoin | null>(null);
  const [links, setLinks] = useState<CoinLinks[] | null>(null);
  const [linksDone, setLinksDone] = useState(false);
  const [days, setDays] = useState(180);
  const [prices, setPrices] = useState<[number, number][] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [mood, setMood] = useState<CoinMood | null>(null);

  useEffect(() => {
    fetch("/api/markets")
      .then((r) => r.json())
      .then((j) => {
        const c = (j.coins as TopCoin[] | undefined)?.find((x) => x.id === id);
        if (c) setCoin(c);
        else setErr("This coin isn’t in the top coins list.");
      })
      .catch((e) => setErr(String(e)));
    fetch("/api/markets/links")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setLinks(j?.links ?? null))
      .finally(() => setLinksDone(true));
  }, [id]);

  useEffect(() => {
    if (!coin) return;
    fetch(`/api/markets/coin?id=${encodeURIComponent(coin.id)}&name=${encodeURIComponent(coin.name)}&symbol=${encodeURIComponent(coin.symbol)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setMood(j))
      .catch(() => {});
  }, [coin]);

  useEffect(() => {
    setPrices(null);
    fetch(`/api/markets/chart?id=${encodeURIComponent(id)}&days=${days}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j) => setPrices(j.prices))
      .catch(() => setPrices([]));
  }, [id, days]);

  const rangeChange = prices && prices.length > 1 ? (prices[prices.length - 1][1] / prices[0][1] - 1) * 100 : null;
  const rangeAbs = prices && prices.length > 1 ? prices[prices.length - 1][1] - prices[0][1] : null;
  const votes = mood?.votesUpPct ?? null;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/markets" className="icon-btn h-10 w-10 shrink-0" aria-label="Back to markets">
          ‹
        </Link>
        <div className="flex-1 text-center font-semibold">{coin?.name ?? " "}</div>
        <div className="h-10 w-10 shrink-0" />
      </div>

      {err && <ErrorBox message={err} />}

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {RANGES.map((r) => (
          <button
            key={r.d}
            onClick={() => setDays(r.d)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm transition ${days === r.d ? "pill-active" : "text-muted hover:text-cream"}`}
          >
            {r.l}
          </button>
        ))}
      </div>

      {coin && (
        <div className="flex items-center gap-3">
          <CoinLogo src={coin.image} symbol={coin.symbol} size="h-10 w-10" />
          <div>
            <div className="num text-3xl font-bold tracking-tight">
              {coin.symbol} = ${coin.price != null ? coin.price.toLocaleString(undefined, { maximumFractionDigits: coin.price >= 1 ? 2 : 6 }) : "n/a"}
            </div>
            <div className="text-sm">
              {rangeChange != null ? (
                <>
                  <Change v={rangeChange} /> <span className="text-muted">over {RANGES.find((r) => r.d === days)?.l.toLowerCase()}</span>
                  {rangeAbs != null && <span className="num text-muted"> ({rangeAbs >= 0 ? "+" : "−"}${Math.abs(rangeAbs).toLocaleString(undefined, { maximumFractionDigits: 2 })})</span>}
                </>
              ) : (
                <Change v={coin.change24h} />
              )}
            </div>
          </div>
        </div>
      )}

      <div className="pt-4">
        {prices == null ? <Skeleton className="h-[220px]" /> : prices.length > 1 ? <PriceChart prices={prices} /> : <p className="text-sm text-muted">No price history.</p>}
      </div>

      {/* mood bar, like the reference's risk score card */}
      <div className="card p-4">
        <div className="flex items-start gap-4">
          <div>
            <div className="text-xs text-muted">Community mood</div>
            <div className="num text-lg font-bold">{votes != null ? `${votes.toFixed(0)}/100` : "—"}</div>
          </div>
          <div className="h-10 w-px bg-line" />
          <div className="min-w-0">
            <div className="text-xs text-muted">Headlines</div>
            <div className="text-lg font-bold">{mood?.tone.label ?? "—"}</div>
          </div>
        </div>
        <div className="mt-3 flex h-4 gap-[3px] overflow-hidden rounded-md">
          {Array.from({ length: 30 }, (_, i) => (
            <div
              key={i}
              className={`flex-1 rounded-[2px] ${votes != null && i < Math.round((votes / 100) * 30) ? "bg-lime-300" : "bg-moss-800"}`}
            />
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] text-muted">
          <span>Negative</span>
          <span>Positive</span>
        </div>
      </div>

      {coin && <CoinDetail c={coin} link={links?.find((l) => l.id === coin.id) ?? null} linksPending={!linksDone} hideMood />}
      <NotAdvice />
    </div>
  );
}
