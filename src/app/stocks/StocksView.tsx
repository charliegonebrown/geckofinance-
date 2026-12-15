"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ErrorBox, Pill, Skeleton, NotAdvice } from "@/components/ui";
import { usd } from "@/lib/tokenScore";
import { shortIssuer } from "@/lib/format";
import type { RwaToken } from "@/lib/rwa";

type Row = RwaToken & {
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  holders: number | null;
  liquidityRating: "good" | "ok" | "poor" | "unknown";
};

const ratingColor = { good: "green", ok: "amber", poor: "red", unknown: "gray" } as const;
const ratingWord = { good: "Good", ok: "Fair", poor: "Thin", unknown: "n/a" } as const;

export function StocksView() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [issuer, setIssuer] = useState("all");

  const [progress, setProgress] = useState<{ checked: number; total: number } | null>(null);

  useEffect(() => {
    let alive = true;
    let tries = 0;
    // The list is built in chunks on the server; keep asking until it's complete.
    const load = () =>
      fetch("/api/stocks", { cache: "no-store" })
        .then(async (r) => {
          const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
          if (!alive) return;
          if (!r.ok) {
            if ((r.status === 504 || r.status === 502) && tries++ < 6) return void setTimeout(load, 1500);
            setError(r.status === 504 ? "The stock list is taking too long to build. Pull down to refresh in a minute." : j.error ?? `HTTP ${r.status}`);
            return;
          }
          setError(null);
          setRows(j.rows);
          if (j.complete === false && tries++ < 20) {
            setProgress({ checked: j.checked, total: j.total });
            setTimeout(load, 1500);
          } else setProgress(null);
        })
        .catch((e) => alive && setError(String(e)));
    load();
    return () => {
      alive = false;
    };
  }, []);

  const issuers = useMemo(() => [...new Set((rows ?? []).map((r) => r.issuerName ?? "Unknown"))].sort(), [rows]);
  const shown = useMemo(
    () =>
      (rows ?? []).filter(
        (r) =>
          (issuer === "all" || (r.issuerName ?? "Unknown") === issuer) &&
          (!q || `${r.ticker} ${r.rwaName} ${r.tokenSymbol}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [rows, q, issuer],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl md:text-3xl font-bold">Tokenized stocks on Solana</h1>
        <p className="text-sm text-muted mt-1">
          From CoinGecko’s RWA endpoints. Tap a stock for the company-quality grade (SEC EDGAR) and the token’s premium/discount and exit liquidity.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search ticker or company…"
          className="rounded-full border border-line bg-ink/60 px-4 py-2.5 text-sm outline-none focus:border-lime-300 w-full sm:w-64"
        />
        <select value={issuer} onChange={(e) => setIssuer(e.target.value)} className="rounded-full border border-line bg-ink/60 px-4 py-2.5 text-sm outline-none w-full sm:w-auto">
          <option value="all">All issuers</option>
          {issuers.map((i) => (
            <option key={i}>{i}</option>
          ))}
        </select>
      </div>
      {error && <ErrorBox message={error} />}
      {progress && (
        <div className="card p-4">
          <div className="flex justify-between text-xs text-muted">
            <span>Finding every tokenized stock on Solana…</span>
            <span className="num">
              {progress.checked} of {progress.total} checked
            </span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-moss-800 overflow-hidden">
            <div className="h-full bg-lime-300 transition-all" style={{ width: `${Math.round((progress.checked / Math.max(1, progress.total)) * 100)}%` }} />
          </div>
        </div>
      )}
      {!rows && !error && (
        <div className="space-y-2">
          <Skeleton className="h-12" />
          <Skeleton className="h-96" />
          <p className="text-xs text-muted">Building the tokenized-stock index from CoinGecko (first load can take up to a minute, then it’s cached).</p>
        </div>
      )}
      {rows && (
        <>
        {/* Phone: one card per stock */}
        <ul className="md:hidden space-y-2.5 fade-in">
          {shown.map((r) => (
            <li key={r.mint}>
              <Link href={`/token/${r.mint}`} className="card block p-4 active:border-lime-300">
                <div className="flex items-center gap-3">
                  {r.rwaImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.rwaImage} alt="" className="h-10 w-10 shrink-0 rounded-full bg-ink" />
                  ) : (
                    <div className="h-10 w-10 shrink-0 rounded-full bg-moss-800" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold">{r.ticker}</span>
                    </div>
                    <div className="text-xs text-muted truncate">{r.rwaName}</div>
                    {r.issuerName && <div className="mt-0.5 text-[10px] uppercase tracking-wide text-muted/80">via {shortIssuer(r.issuerName)}</div>}
                  </div>
                  <div className="num text-right font-semibold">{usd(r.priceUsd)}</div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-muted">Liquidity</div>
                    <div className="num">{usd(r.liquidityUsd)}</div>
                  </div>
                  <div>
                    <div className="text-muted">24h vol</div>
                    <div className="num">{usd(r.volume24hUsd)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-muted mb-0.5">Exit $10k</div>
                    <Pill color={ratingColor[r.liquidityRating]}>{ratingWord[r.liquidityRating]}</Pill>
                  </div>
                </div>
              </Link>
            </li>
          ))}
          {shown.length === 0 && <li className="p-6 text-sm text-muted">No matches.</li>}
        </ul>
        <div className="card overflow-x-auto fade-in hidden md:block">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                <th className="p-3 font-medium">Stock</th>
                <th className="p-3 font-medium">Token</th>
                <th className="p-3 font-medium">Issuer</th>
                <th className="p-3 font-medium text-right">Price</th>
                <th className="p-3 font-medium text-right">Liquidity</th>
                <th className="p-3 font-medium text-right">24h vol</th>
                <th className="p-3 font-medium text-right">Holders</th>
                <th className="p-3 font-medium">Exit $10k</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.mint} className="border-b border-line/50 hover:bg-moss-800/30">
                  <td className="p-3">
                    <Link href={`/token/${r.mint}`} className="flex items-center gap-2 hover:text-lime-300">
                      {r.rwaImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.rwaImage} alt="" className="h-7 w-7 rounded-full bg-ink" />
                      ) : (
                        <div className="h-7 w-7 rounded-full bg-moss-800" />
                      )}
                      <div>
                        <div className="font-semibold">{r.ticker}</div>
                        <div className="text-xs text-muted max-w-[180px] truncate">{r.rwaName}</div>
                      </div>
                    </Link>
                  </td>
                  <td className="p-3 num text-xs">{r.tokenSymbol}</td>
                  <td className="p-3 text-xs">{shortIssuer(r.issuerName) ?? "n/a"}</td>
                  <td className="p-3 num text-right">{usd(r.priceUsd)}</td>
                  <td className="p-3 num text-right">{usd(r.liquidityUsd)}</td>
                  <td className="p-3 num text-right">{usd(r.volume24hUsd)}</td>
                  <td className="p-3 num text-right">{r.holders?.toLocaleString() ?? <span className="text-muted" title="Open the stock to see holders">—</span>}</td>
                  <td className="p-3">
                    <Pill color={ratingColor[r.liquidityRating]}>{ratingWord[r.liquidityRating]}</Pill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <p className="p-6 text-sm text-muted">No matches.</p>}
        </div>
        </>
      )}
      <NotAdvice />
    </div>
  );
}
