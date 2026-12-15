"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkline } from "@/components/Charts";
import { Change, CoinLogo } from "@/app/HomeDashboard";
import type { TopCoin, FearGreed, CoinLinks, CoinMood } from "@/lib/markets";
import { ErrorBox, NotAdvice, Skeleton } from "@/components/ui";
import { usd } from "@/lib/tokenScore";

const chg = (x: number | null) => (x == null ? "n/a" : `${x > 0 ? "+" : ""}${x.toFixed(1)}%`);
const chgColor = (x: number | null) => (x == null ? "text-muted" : x >= 0 ? "text-grade-green" : "text-grade-red");

function ago(iso: string | null) {
  if (!iso) return "";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 60) return `${Math.max(1, m)}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
}

export function MarketsView() {
  const [coins, setCoins] = useState<TopCoin[] | null>(null);
  const [fng, setFng] = useState<FearGreed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    fetch("/api/markets")
      .then(async (r) => {
        const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        if (!r.ok) setError(j.error ?? `HTTP ${r.status}`);
        else {
          setCoins(j.coins as TopCoin[]);
          setFng(j.fearGreed);
        }
      })
      .catch((e) => setError(String(e)));
    fetch("/api/markets/links").catch(() => {}); // warm the "moves together" cache for coin pages
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl md:text-3xl font-extrabold">Markets</h1>
        <p className="mt-1 text-sm text-muted">
          The biggest coins, how people feel about them, the latest headlines that may explain a rise or drop, and which coins tend to move together. Tap a coin for its chart, mood, news and links.
        </p>
      </div>

      {fng && <FearGreedCard f={fng} />}
      {error && <ErrorBox message={error} />}
      {!coins && !error && (
        <div className="space-y-2">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      )}
      {coins && (
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${coins.length} coins: Bitcoin, HYPE, SOL…`}
          className="w-full rounded-full border border-line bg-transparent px-5 py-3 text-sm outline-none placeholder:text-muted focus:border-lime-300"
        />
      )}
      {coins && (() => {
        const q = query.trim().toLowerCase();
        const matches = q ? coins.filter((c) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q)) : coins;
        const shown = q || showAll ? matches : matches.slice(0, 20);
        return (
        <>
        {shown.length === 0 && <p className="text-sm text-muted">No coin in this list matches “{query}”.</p>}
        <ul className="card divide-y divide-line/70 overflow-hidden">
          {shown.map((c) => (
            <li key={c.id}>
              <Link href={`/markets/${c.id}`} className="flex w-full items-center gap-3 p-4 text-left">
                <CoinLogo src={c.image} symbol={c.symbol} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold truncate">{c.name}</div>
                  <div className="num text-xs text-muted">{c.symbol} · #{c.rank}</div>
                </div>
                <Sparkline data={c.spark} up={(c.change7d ?? 0) >= 0} className="h-8 w-16 sm:w-24" />
                <div className="text-right">
                  <div className="num font-semibold">{usd(c.price)}</div>
                  <Change v={c.change24h} className="text-xs" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
        {!q && !showAll && matches.length > shown.length && (
          <button onClick={() => setShowAll(true)} className="w-full rounded-full border border-line py-3 text-sm font-semibold hover:border-lime-300">
            Show all {matches.length} coins
          </button>
        )}
        </>
        );
      })()}
      <p className="text-[11px] text-muted">
        Prices, market caps, community votes and price history: CoinGecko. Market mood index: alternative.me. Headlines: CoinGecko News on paid plans, otherwise Cointelegraph and
        CoinDesk. Headline tone is a rough keyword guess, not a recommendation.
      </p>
      <NotAdvice />
    </div>
  );
}

function FearGreedCard({ f }: { f: FearGreed }) {
  const color = f.value >= 60 ? "#99C35C" : f.value >= 40 ? "#E3B23C" : "#E0694F";
  const meaning =
    f.value >= 75
      ? "People are buying eagerly. Prices can be overheated, and sharp drops are more likely."
      : f.value >= 55
        ? "The mood is positive and buyers are confident."
        : f.value >= 45
          ? "The mood is balanced: neither fearful nor greedy."
          : f.value >= 25
            ? "People are nervous and selling. Prices are often weak."
            : "People are scared and dumping coins. Historically, some investors see this as a time to look for bargains.";
  const pts = f.history.map((h, i) => `${(i / Math.max(1, f.history.length - 1)) * 100},${40 - (h.value / 100) * 40}`).join(" ");
  return (
    <div className="card p-5">
      <div className="flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0">
          <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#334E2B" strokeWidth="4" />
            <circle cx="18" cy="18" r="15.5" fill="none" stroke={color} strokeWidth="4" strokeDasharray={`${(f.value / 100) * 97.4} 97.4`} strokeLinecap="round" />
          </svg>
          <div className="absolute inset-0 grid place-items-center num text-xl font-bold">{f.value}</div>
        </div>
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-widest text-muted">Market mood today</div>
          <div className="font-display text-2xl font-bold" style={{ color }}>
            {f.label}
          </div>
          <p className="text-sm text-muted">{meaning}</p>
        </div>
      </div>
      {f.history.length > 2 && (
        <div className="mt-3">
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-10 w-full">
            <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="flex justify-between text-[10px] text-muted">
            <span>30 days ago</span>
            <span>0 = extreme fear · 100 = extreme greed</span>
            <span>today</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function CoinDetail({ c, link, linksPending, hideMood = false }: { c: TopCoin; link: CoinLinks | null; linksPending: boolean; hideMood?: boolean }) {
  const [mood, setMood] = useState<CoinMood | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/api/markets/coin?id=${encodeURIComponent(c.id)}&name=${encodeURIComponent(c.name)}&symbol=${encodeURIComponent(c.symbol)}`)
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) setErr(j.error ?? `HTTP ${r.status}`);
        else setMood(j);
      })
      .catch((e) => setErr(String(e)));
  }, [c]);

  const move =
    c.change24h == null
      ? ""
      : `${c.name} is ${c.change24h >= 0 ? "up" : "down"} ${Math.abs(c.change24h).toFixed(1)}% today${c.change7d != null ? ` and ${c.change7d >= 0 ? "up" : "down"} ${Math.abs(c.change7d).toFixed(1)}% this week` : ""}.`;

  return (
    <div className="card p-4 md:p-5 space-y-5 fade-in">
      <p className="text-sm">{move}</p>

      {!hideMood && <section>
        <h3 className="text-xs uppercase tracking-widest text-muted">Mood</h3>
        {!mood && !err && <Skeleton className="mt-2 h-10" />}
        {err && <p className="mt-1 text-xs text-grade-red">{err}</p>}
        {mood && (
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div>
              <div className="text-sm">
                {mood.votesUpPct != null ? (
                  <>
                    <span className="num font-semibold text-grade-green">{mood.votesUpPct.toFixed(0)}%</span> of CoinGecko users who voted today feel good about it
                  </>
                ) : (
                  "No community votes today"
                )}
              </div>
              {mood.votesUpPct != null && (
                <div className="mt-1 h-2 rounded-full bg-grade-red/50 overflow-hidden">
                  <div className="h-full bg-grade-green" style={{ width: `${mood.votesUpPct}%` }} />
                </div>
              )}
            </div>
            <div className="text-sm">
              Recent headlines: <span className="font-semibold">{mood.tone.label}</span>
              <div className="text-xs text-muted">
                {mood.tone.positive} positive · {mood.tone.negative} negative · {mood.tone.neutral} neutral
              </div>
            </div>
          </div>
        )}
      </section>}

      <section>
        <h3 className="text-xs uppercase tracking-widest text-muted">Moves together with</h3>
        {linksPending && <p className="mt-1 text-xs text-muted">Comparing 90 days of prices… (first load can take ~30 seconds)</p>}
        {link && (
          <div className="mt-2 space-y-1.5 text-sm">
            {link.withBtc && link.id !== "bitcoin" && (
              <p>
                With <strong>Bitcoin</strong>: {link.withBtc.word}
                {link.withBtc.r != null && <span className="num text-xs text-muted"> (link {link.withBtc.r.toFixed(2)} of 1)</span>}
              </p>
            )}
            <div className="flex flex-wrap gap-1.5">
              {link.closest.map((l) => (
                <span key={l.id} className="rounded-full border border-line px-2.5 py-0.5 text-xs">
                  {l.symbol} <span className="num text-muted">{l.r?.toFixed(2)}</span>
                </span>
              ))}
            </div>
            {link.mostIndependent && (
              <p className="text-xs text-muted">
                Least linked: {link.mostIndependent.symbol} ({link.mostIndependent.word}).
              </p>
            )}
            <p className="text-[11px] text-muted">
              “Link” compares daily price moves over 90 days: 1 = they always move the same way, 0 = no connection. When coins are strongly linked, news about one (especially
              Bitcoin) often moves the others.
            </p>
          </div>
        )}
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-widest text-muted">Latest news</h3>
        {mood && mood.news.length === 0 && <p className="mt-1 text-sm text-muted">No recent headlines mention {c.name}.</p>}
        {mood && mood.news.length > 0 && (
          <ul className="mt-2 space-y-2">
            {mood.news.map((n) => (
              <li key={n.url} className="flex gap-2">
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.tone === "positive" ? "bg-grade-green" : n.tone === "negative" ? "bg-grade-red" : "bg-muted"}`}
                  title={`${n.tone} headline`}
                />
                <div className="min-w-0">
                  <a href={n.url} target="_blank" rel="noreferrer" className="text-sm hover:text-lime-300">
                    {n.title}
                  </a>
                  <div className="text-[11px] text-muted">
                    {n.source}
                    {n.publishedAt ? ` · ${ago(n.publishedAt)}` : ""}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {mood && <p className="mt-2 text-[11px] text-muted">Headlines from {mood.newsSource}. Dots show a rough keyword-based tone.</p>}
      </section>
    </div>
  );
}
