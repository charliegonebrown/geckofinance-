"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletButton } from "@/components/WalletButton";
import { ErrorBox, Pill, Skeleton, NotAdvice, colorText } from "@/components/ui";
import { usd, pct } from "@/lib/tokenScore";
import type { Row, Summary } from "@/lib/portfolio";

type Resp = { rows: Row[]; summary: Summary; skipped: number; notes: string[] };

export function WalletView() {
  const { publicKey } = useWallet();
  const [manual, setManual] = useState("");
  const [owner, setOwner] = useState<string | null>(null);
  const [data, setData] = useState<Resp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (publicKey) setOwner(publicKey.toBase58());
  }, [publicKey]);

  useEffect(() => {
    if (!owner) return;
    let alive = true;
    setLoading(true);
    setError(null);
    setData(null);
    fetch(`/api/wallet/${owner}`)
      .then(async (r) => {
        const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        if (!alive) return;
        if (!r.ok) setError(j.error ?? `HTTP ${r.status}`);
        else setData(j);
      })
      .catch((e) => alive && setError(String(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [owner]);

  return (
    <div className="space-y-6">
      <div className="card p-5 md:p-6 flex flex-col md:flex-row md:items-center gap-4 justify-between">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold">Your wallet, graded</h1>
          <p className="text-sm text-muted mt-1">Connect Phantom or Solflare (read-only: we only read your public address), or paste any wallet address.</p>
        </div>
        <div className="flex flex-col gap-2 md:items-end">
          <WalletButton />
          <form
            className="flex gap-2 w-full md:w-auto"
            onSubmit={(e) => {
              e.preventDefault();
              if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(manual.trim())) setOwner(manual.trim());
              else setError("That doesn't look like a Solana address.");
            }}
          >
            <input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="…or paste a wallet address"
              className="num min-w-0 flex-1 sm:w-64 sm:flex-none rounded-full border border-line bg-ink/60 px-4 py-2.5 text-xs outline-none focus:border-lime-300"
            />
            <button className="rounded-full border border-lime-300 px-4 text-xs font-semibold text-lime-300 hover:bg-lime-300 hover:text-moss-950 transition">View</button>
          </form>
        </div>
      </div>

      {!owner && !error && (
        <div className="card p-10 text-center text-muted">
          <p>Connect a wallet to see a grade for every token and tokenized stock you hold.</p>
          <p className="text-xs mt-2">
            Just want one token? <Link href="/home" className="text-lime-300 underline">Paste a mint address</Link>.
          </p>
        </div>
      )}
      {error && <ErrorBox message={error} />}
      {loading && (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-28" />
          <Skeleton className="h-64" />
          <p className="text-xs text-muted">Reading SPL balances from Solana and grading each holding. The first load can take up to a minute.</p>
        </div>
      )}

      {data && (
        <div className="space-y-6 fade-in">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="card p-5">
              <div className="text-xs uppercase tracking-widest text-muted">Portfolio value</div>
              <div className="num text-3xl font-bold mt-1">{usd(data.summary.totalUsd)}</div>
              <div className="text-xs text-muted">{data.rows.length} holdings · priced by CoinGecko</div>
            </div>
            <div className="card p-5">
              <div className="text-xs uppercase tracking-widest text-muted">In low-grade assets</div>
              <div className={`num text-3xl font-bold mt-1 ${data.summary.lowGradePct >= 50 ? "text-grade-red" : data.summary.lowGradePct >= 20 ? "text-grade-amber" : "text-grade-green"}`}>
                {pct(data.summary.lowGradePct, 0)}
              </div>
              <div className="text-xs text-muted">
                {usd(data.summary.lowGradeUsd)} graded red{data.summary.ungradedUsd > 0 ? ` · ${usd(data.summary.ungradedUsd)} not graded` : ""}
              </div>
            </div>
            <div className="card p-5 border-grade-amber/40">
              <div className="text-xs uppercase tracking-widest text-muted">Biggest risk</div>
              <div className="text-sm mt-2">{data.summary.biggestRisk}</div>
            </div>
          </div>

          {/* Phone: one card per holding */}
          <ul className="md:hidden space-y-2.5">
            {data.rows.map((r) => (
              <li key={r.mint}>
                <Link href={`/token/${r.mint}`} className="card block p-4 active:border-lime-300">
                  <div className="flex items-center gap-3">
                    {r.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.image} alt="" className="h-10 w-10 shrink-0 rounded-full bg-ink" />
                    ) : (
                      <div className="h-10 w-10 shrink-0 rounded-full bg-moss-800" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate">{r.symbol}</div>
                      <div className="text-xs text-muted truncate">
                        {r.type === "stock" ? "Tokenized stock" : r.type === "crypto" ? "Crypto" : "Unknown"}
                        {r.name ? ` · ${r.name}` : ""}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="num font-semibold">{usd(r.valueUsd)}</div>
                      <div className="mt-1">
                        <Pill color={r.color}>{r.gradeLabel}</Pill>
                      </div>
                    </div>
                  </div>
                  {r.history && (
                    <div className="mt-2 text-[11px] text-muted">
                      Historically, tokens with this score: <span className={`num ${colorText[(r.history.median90 ?? 0) < 0 ? "red" : "green"]}`}>{pct(r.history.median90, 0)}</span> median 90-day
                      return, <span className="num text-grade-red">{pct(r.history.diedPct90, 0)}</span> died.
                    </div>
                  )}
                  {(r.error || r.flags.length > 0) && (
                    <div className={`mt-2 text-xs ${r.error ? "text-grade-red" : "text-muted"}`}>{r.error ?? r.flags.join(" · ")}</div>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          <div className="card overflow-x-auto hidden md:block">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted">
                <tr className="border-b border-line">
                  <th className="p-3 font-medium">Asset</th>
                  <th className="p-3 font-medium">Type</th>
                  <th className="p-3 font-medium text-right">Value</th>
                  <th className="p-3 font-medium">Grade</th>
                  <th className="p-3 font-medium">Top flags</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.mint} className="border-b border-line/50 align-top hover:bg-moss-800/30">
                    <td className="p-3">
                      <Link href={`/token/${r.mint}`} className="flex items-center gap-2 hover:text-lime-300">
                        {r.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={r.image} alt="" className="h-7 w-7 rounded-full bg-ink" />
                        ) : (
                          <div className="h-7 w-7 rounded-full bg-moss-800" />
                        )}
                        <div>
                          <div className="font-semibold">{r.symbol}</div>
                          <div className="text-xs text-muted max-w-[180px] truncate">{r.name}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="p-3">
                      <span className="text-xs rounded-full border border-line px-2 py-0.5">{r.type === "stock" ? "Tokenized stock" : r.type === "crypto" ? "Crypto" : "Unknown"}</span>
                    </td>
                    <td className="p-3 text-right num">
                      {usd(r.valueUsd)}
                      <div className="text-xs text-muted">{r.amount.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                    </td>
                    <td className="p-3">
                      <Pill color={r.color}>{r.gradeLabel}</Pill>
                      {r.history && (
                        <div className="mt-1.5 text-[11px] text-muted max-w-[220px]">
                          Historically, tokens with this score: <span className={`num ${colorText[(r.history.median90 ?? 0) < 0 ? "red" : "green"]}`}>{pct(r.history.median90, 0)}</span> median
                          90-day return, <span className="num text-grade-red">{pct(r.history.diedPct90, 0)}</span> died.
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-xs text-muted">
                      {r.error ? <span className="text-grade-red">{r.error}</span> : r.flags.length ? r.flags.join(" · ") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.notes.map((n) => (
            <p key={n} className="text-xs text-muted">
              {n}
            </p>
          ))}
          <NotAdvice />
        </div>
      )}
    </div>
  );
}
