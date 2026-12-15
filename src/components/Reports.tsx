"use client";

import Link from "next/link";
import type { TokenGrade } from "@/lib/tokenData";
import type { StockGrade } from "@/lib/stockGrade";
import type { BucketStats } from "@/lib/backtest";
import { usd, pct } from "@/lib/tokenScore";
import { Bar, GradeRing, Pill, SourcesPanel, NotAdvice, colorText } from "./ui";

export type CryptoPayload = TokenGrade & { history: BucketStats | null };

function short(a: string) {
  return `${a.slice(0, 4)}…${a.slice(-4)}`;
}

function TokenHeader({ image, name, symbol, mint, typeLabel }: { image: string | null; name: string; symbol: string; mint: string; typeLabel: string }) {
  return (
    <div className="flex items-center gap-4 min-w-0">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="h-14 w-14 shrink-0 rounded-full border border-line bg-ink" />
      ) : (
        <div className="h-14 w-14 shrink-0 rounded-full border border-line bg-moss-800 grid place-items-center font-bold">{symbol.slice(0, 3)}</div>
      )}
      <div className="min-w-0">
        <div className="text-xs uppercase tracking-widest text-muted break-words">{typeLabel}</div>
        <h1 className="font-display text-2xl md:text-3xl font-bold leading-tight break-words line-clamp-2">
          {name} <span className="text-muted text-xl">{symbol}</span>
        </h1>
        <button
          className="num text-xs text-muted hover:text-lime-300"
          onClick={() => navigator.clipboard?.writeText(mint).catch(() => {})}
          title="Copy mint address"
        >
          {short(mint)} ⧉
        </button>
      </div>
    </div>
  );
}

export function HistoryCallout({ history, score }: { history: BucketStats | null; score: number | null }) {
  if (score == null) return null;
  if (!history)
    return (
      <div className="card p-4 text-sm text-muted">
        Backtest evidence isn’t available yet. <Link href="/backtest" className="text-lime-300 underline">See how it’s computed</Link>.
      </div>
    );
  return (
    <div className="card p-4 text-sm">
      <div className="text-xs uppercase tracking-widest text-muted mb-1">Backtest evidence · score bucket {history.bucket}</div>
      <p>
        Historically, Solana tokens with a similar score had a median 90-day return of{" "}
        <strong className={`num ${history.median90 != null && history.median90 < 0 ? "text-grade-red" : "text-grade-green"}`}>{pct(history.median90, 0)}</strong>, and{" "}
        <strong className="num text-grade-red">{pct(history.diedPct90, 0)}</strong> died within 90 days{" "}
        <span className="text-muted">(n = {history.n90}).</span>
      </p>
      <Link href="/backtest" className="mt-1 inline-block text-xs text-lime-300 underline">
        Full backtest and its limitations →
      </Link>
    </div>
  );
}

export function CryptoReport({ g }: { g: CryptoPayload }) {
  return (
    <div className="space-y-6 fade-in">
      <div className="card p-5 md:p-6 grid gap-6 md:grid-cols-[1fr_auto] items-center">
        <div className="space-y-4 min-w-0">
          <TokenHeader image={g.image} name={g.name} symbol={g.symbol} mint={g.mint} typeLabel="Crypto token · Solana" />
          <div className="flex flex-wrap gap-2">
            {g.flags.length ? (
              g.flags.map((f) => (
                <Pill key={f} color="red">
                  ⚠ {f}
                </Pill>
              ))
            ) : (
              <Pill color="green">No red flags in the checks we can run</Pill>
            )}
          </div>
          <div className="text-sm text-muted">
            Price <span className="num text-cream">{usd(g.priceUsd)}</span> · Data coverage <span className="num text-cream">{Math.round(g.coverage * 100)}%</span> of the
            score weight
            {g.safety.gtScore != null && (
              <>
                {" "}
                · GeckoTerminal score <span className="num text-cream">{g.safety.gtScore.toFixed(0)}</span>
              </>
            )}
          </div>
        </div>
        <GradeRing score={g.score} color={g.color} size={150} />
      </div>

      <HistoryCallout history={g.history} score={g.score} />

      <div className="card p-6">
        <h2 className="font-display text-lg font-bold mb-4">Score breakdown</h2>
        <div className="space-y-5">
          {g.components.map((c) => (
            <div key={c.key} className="grid gap-2 md:grid-cols-[220px_1fr_70px] md:items-center">
              <div>
                <div className="font-medium text-sm">{c.label}</div>
                <div className="text-xs text-muted">
                  weight {c.weight} · <span className="num">{c.value}</span>
                </div>
              </div>
              <div>
                <Bar score={c.score} />
                <div className="mt-1.5 text-xs text-muted">{c.reason}</div>
              </div>
              <div className={`num text-right font-semibold ${c.score == null ? "text-muted" : colorText[c.score >= 70 ? "green" : c.score >= 40 ? "amber" : "red"]}`}>
                {c.score == null ? "n/a" : c.score}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-5 text-xs text-muted">
          The overall grade is a weighted average of the components that have data; “n/a” components are left out rather than guessed. Weights live in{" "}
          <code className="num">src/lib/config.ts</code>.
          {(g.safety.mintAuthority || g.safety.freezeAuthority) && (
            <>
              {" "}
              Mint authority: <span className="num">{String(g.safety.mintAuthority ?? "n/a")}</span>, freeze authority:{" "}
              <span className="num">{String(g.safety.freezeAuthority ?? "n/a")}</span> (shown, not scored).
            </>
          )}
        </p>
      </div>

      <SourcesPanel sources={g.components.flatMap((c) => c.sources.map((s) => ({ ...s, label: `${c.label}: ${s.label}` })))} />
      <NotAdvice />
    </div>
  );
}

const ratingColor = { good: "green", ok: "amber", poor: "red", unknown: "gray" } as const;
const ratingWord = { good: "Good", ok: "Fair", poor: "Poor", unknown: "Unknown" } as const;

export function StockReport({ g }: { g: StockGrade }) {
  const qColor = g.color;
  return (
    <div className="space-y-6 fade-in">
      <div className="card p-5 md:p-6 grid gap-6 md:grid-cols-[1fr_auto] items-center">
        <div className="space-y-4 min-w-0">
          <TokenHeader
            image={g.rwa.rwaImage}
            name={g.rwa.tokenName || g.rwa.rwaName}
            symbol={g.rwa.tokenSymbol}
            mint={g.mint}
            typeLabel={`Tokenized stock · ${g.rwa.ticker}${g.company.name ? ` · ${g.company.name}` : ""}`}
          />
          <div className="flex flex-wrap gap-2">
            {g.flags.map((f) => (
              <Pill key={f} color="amber">
                ⚠ {f}
              </Pill>
            ))}
          </div>
        </div>
        <div className="flex gap-6 items-center">
          {g.rules.length ? (
            <GradeRing score={g.score} color={qColor} label={`${g.qualityPassed}/6`} sublabel="Company quality" />
          ) : (
            <GradeRing
              score={{ good: 85, ok: 55, poor: 20, unknown: null }[g.exit.rating]}
              color={ratingColor[g.exit.rating]}
              label={ratingWord[g.exit.rating]}
              sublabel="Token health"
            />
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5">
          <div className="text-xs uppercase tracking-widest text-muted">Company quality</div>
          <div className={`mt-1 font-display text-3xl font-bold ${colorText[qColor]}`}>
            {g.rules.length ? `${g.qualityPassed}/6` : g.qualityStatus === "no10k" ? "No 10-K yet" : "n/a"}
          </div>
          <div className="text-xs text-muted">
            {g.rules.length
              ? `${g.qualityAvailable}/6 rules computable from SEC 10-K data`
              : g.qualityStatus === "no10k"
                ? "Recent IPO: graded after its first annual report"
                : "Not scorable from SEC 10-K data"}
          </div>
        </div>
        <div className="card p-5">
          <div className="text-xs uppercase tracking-widest text-muted">Premium / discount</div>
          <div
            className={`mt-1 font-display text-3xl font-bold num ${
              g.premiumPct == null ? "text-muted" : Math.abs(g.premiumPct) < 1 ? "text-grade-green" : Math.abs(g.premiumPct) < 3 ? "text-grade-amber" : "text-grade-red"
            }`}
          >
            {g.premiumPct == null ? "n/a" : `${g.premiumPct > 0 ? "+" : ""}${g.premiumPct.toFixed(2)}%`}
          </div>
          <div className="text-xs text-muted">
            Token <span className="num">{usd(g.token.priceUsd)}</span> (CoinGecko) vs share <span className="num">{usd(g.share.price)}</span>
            {g.share.source && <> ({g.share.source})</>}
          </div>
        </div>
        <div className="card p-5">
          <div className="text-xs uppercase tracking-widest text-muted">Exit liquidity</div>
          <div className={`mt-1 font-display text-3xl font-bold ${colorText[ratingColor[g.exit.rating]]}`}>{ratingWord[g.exit.rating]}</div>
          <div className="text-xs text-muted space-y-0.5">
            {g.exit.checks.map((c) => (
              <div key={c.sizeUsd}>
                Sell {usd(c.sizeUsd)}: ~<span className="num">{c.impactPct == null ? "n/a" : `${c.impactPct.toFixed(2)}%`}</span> price impact
              </div>
            ))}
            <div>On-chain pools: {usd(g.token.liquidityUsd)}</div>
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="font-display text-lg font-bold mb-1">Company quality rules</h2>
        <p className="text-xs text-muted mb-4">Full-year 10-K values from SEC EDGAR companyfacts. EPS is split-adjusted. Valuation is a soft signal.</p>
        {g.rules.length === 0 ? (
          <p className="text-sm text-muted">{g.notes[0]}</p>
        ) : (
          <ul className="divide-y divide-line/60">
            {g.rules.map((r) => (
              <li key={r.id} className="py-3 grid gap-1 md:grid-cols-[28px_1fr_140px] md:items-start">
                <span className={`text-lg leading-none ${r.pass == null ? "text-muted" : r.pass ? "text-grade-green" : "text-grade-red"}`}>
                  {r.pass == null ? "–" : r.pass ? "✓" : "✗"}
                </span>
                <div>
                  <div className="text-sm font-medium">
                    {r.label} {r.soft && <span className="ml-1 rounded bg-moss-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted">soft</span>}
                  </div>
                  <div className="text-xs text-muted">{r.detail}</div>
                </div>
                <div className="num text-sm md:text-right">{r.value}</div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card p-6 grid gap-3 md:grid-cols-4 text-sm">
        <div>
          <div className="text-xs text-muted">Issuer</div>
          <div>{g.token.issuer ?? "n/a"}</div>
        </div>
        <div>
          <div className="text-xs text-muted">Holders</div>
          <div className="num">{g.token.holders?.toLocaleString() ?? "n/a"}</div>
        </div>
        <div>
          <div className="text-xs text-muted">24h volume (on-chain)</div>
          <div className="num">{usd(g.token.volume24hUsd)}</div>
        </div>
        <div>
          <div className="text-xs text-muted">Backing type</div>
          <div className="text-xs">{g.token.backing}</div>
        </div>
      </div>

      {g.notes.length > 0 && (
        <ul className="text-xs text-muted list-disc pl-5 space-y-1">
          {g.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <SourcesPanel sources={g.sources} />
      <NotAdvice />
    </div>
  );
}
