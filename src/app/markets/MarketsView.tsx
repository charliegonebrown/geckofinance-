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
        {q && shown.length === 0 && <p className="text-sm text-muted">No coin in this list matches “{query}”.</p>}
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

const MOOD_ZONES = [
  { to: 25, label: "Extreme fear", color: "#E0694F" },
  { to: 45, label: "Fear", color: "#E8913F" },
  { to: 55, label: "Neutral", color: "#E3B23C" },
  { to: 75, label: "Greed", color: "#A4C639" },
  { to: 100, label: "Extreme greed", color: "#D4F53C" },
];
const moodColor = (v: number) => (MOOD_ZONES.find((z) => v <= z.to) ?? MOOD_ZONES[4]).color;

/** Point on the half-circle gauge: v=0 is the far left, v=100 the far right. */
function gaugePoint(v: number, r: number) {
  const a = Math.PI * (1 - v / 100);
  return { x: 100 + r * Math.cos(a), y: 100 - r * Math.sin(a) };
}

function FearGreedCard({ f }: { f: FearGreed }) {
  const color = moodColor(f.value);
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
  const h = f.history;
  const ago = (n: number) => (h.length > n ? h[h.length - 1 - n].value : null);
  const compare = [
    { label: "Yesterday", v: ago(1) },
    { label: "Last week", v: ago(7) },
    { label: "Last month", v: h.length > 2 ? h[0].value : null },
  ];
  const R = 80;
  let from = 0;
  const arcs = MOOD_ZONES.map((z) => {
    const a = gaugePoint(from + 0.8, R);
    const b = gaugePoint(z.to - 0.8, R);
    from = z.to;
    return { d: `M ${a.x} ${a.y} A ${R} ${R} 0 0 1 ${b.x} ${b.y}`, color: z.color };
  });
  const dot = gaugePoint(f.value, R);
  
  return (
    <div className="card relative overflow-hidden p-5">
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{ background: color }}
      />
      <div className="relative flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-widest text-muted">Market mood today</div>
        <div className="text-[10px] text-muted">Fear &amp; Greed index</div>
      </div>

      <div className="relative mx-auto mt-2 w-full max-w-[300px]">
        <svg viewBox="0 0 200 112" className="w-full overflow-visible">
          <defs>
            <filter id="moodGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>
          {arcs.map((a, i) => (
            <path key={i} d={a.d} fill="none" stroke={a.color} strokeOpacity={0.28} strokeWidth="14" strokeLinecap="butt" />
          ))}
          {arcs.map((a, i) =>
            MOOD_ZONES[i].color === color ? (
              <path key={`on${i}`} d={a.d} fill="none" stroke={a.color} strokeWidth="14" strokeLinecap="butt" />
            ) : null
          )}
          <circle cx={dot.x} cy={dot.y} r="10" fill={color} filter="url(#moodGlow)" />
          <circle cx={dot.x} cy={dot.y} r="7" fill="#0a0b08" stroke={color} strokeWidth="3.5" />
          <text x="100" y="96" fontSize="44" fontWeight="800" fill="#F4F8E9" textAnchor="middle" style={{ fontFamily: "var(--font-display-face, Inter), Inter, sans-serif" }}>
            {f.value}
          </text>
          <text x="20" y="111" fontSize="8" fill="#969e88" textAnchor="middle">0</text>
          <text x="180" y="111" fontSize="8" fill="#969e88" textAnchor="middle">100</text>
        </svg>
      </div>

      <div className="relative mt-3 text-center">
        <div className="font-display text-2xl font-bold" style={{ color }}>
          {f.label}
        </div>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">{meaning}</p>
      </div>

      <div className="relative mt-5 grid grid-cols-3 gap-2">
        {compare.map((c) => (
          <div key={c.label} className="rounded-2xl border border-line/70 bg-black/20 px-2 py-2.5 text-center">
            <div className="text-[10px] uppercase tracking-wider text-muted">{c.label}</div>
            {c.v == null ? (
              <div className="mt-1 text-sm text-muted">n/a</div>
            ) : (
              <div className="mt-1 flex items-center justify-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: moodColor(c.v) }} />
                <span className="num text-lg font-bold">{c.v}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {h.length > 2 && (
        <div className="relative mt-5">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-xs font-semibold text-cream/80">Last 30 days</span>
            <span className="text-[10px] text-muted">0 = extreme fear · 100 = extreme greed</span>
          </div>
          <div className="relative h-20">
            {[25, 50, 75].map((g) => (
              <div key={g} className="absolute inset-x-0 border-t border-dashed border-line/60" style={{ bottom: `${g}%` }} />
            ))}
            <div className="absolute inset-0 flex items-end gap-[3px]">
              {h.map((d, i) => (
                <div
                  key={d.date}
                  title={`${d.date}: ${d.value}`}
                  className="flex-1 rounded-t-sm"
                  style={{
                    height: `${Math.max(4, d.value)}%`,
                    background: moodColor(d.value),
                    opacity: i === h.length - 1 ? 1 : 0.55,
                  }}
                />
              ))}
            </div>
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-muted">
            <span>30 days ago</span>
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
