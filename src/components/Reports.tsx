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
          <div className="flex items-center gap-4 min-w-0">
            {g.rwa.rwaImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={g.rwa.rwaImage} alt="" className="h-14 w-14 shrink-0 rounded-full border border-line bg-ink" />
            ) : (
              <div className="h-14 w-14 shrink-0 rounded-full border border-line bg-moss-800 grid place-items-center font-bold">{g.rwa.ticker.slice(0, 4)}</div>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-2xl md:text-3xl font-bold leading-tight break-words">{g.displayName}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="num rounded-md bg-lime-300/15 px-1.5 py-0.5 font-semibold text-lime-300">{g.rwa.ticker}</span>
                {g.profile?.sector && <span className="rounded-md border border-line px-1.5 py-0.5 text-muted">{g.profile.sector}</span>}
                <span className="text-muted">Tokenized stock</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span>
              Token <span className="num text-cream">{g.rwa.tokenSymbol}</span>
              {g.issuerShort && (
                <>
                  {" "}
                  by <span className="text-cream">{g.issuerShort}</span>
                </>
              )}
            </span>
            <button className="num hover:text-lime-300" onClick={() => navigator.clipboard?.writeText(g.mint).catch(() => {})} title="Copy mint address">
              {short(g.mint)} ⧉
            </button>
          </div>
          {g.flags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {g.flags.map((f) => (
                <Pill key={f} color="amber">
                  ⚠ {f}
                </Pill>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-6 items-center">
          {g.rules.length ? (
            <GradeRing score={g.score} color={qColor} label={`${g.qualityPassed}/6`} sublabel="Business quality" />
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

      <CompanyOverview g={g} />
      <InShort g={g} />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5">
          <div className="text-xs uppercase tracking-widest text-muted">How good is the business?</div>
          <div className={`mt-1 font-display text-3xl font-bold ${colorText[qColor]}`}>
            {g.rules.length ? `${g.qualityPassed} of 6` : g.qualityStatus === "no10k" ? "Too new" : "n/a"}
          </div>
          <p className="mt-1 text-sm text-muted">
            {g.rules.length
              ? `Passes ${g.qualityPassed} of 6 checks on profits, cash and growth from its yearly reports.`
              : g.qualityStatus === "no10k"
                ? "It only recently listed, so it hasn't published a full yearly report to check yet."
                : "Its yearly reports aren't in the US SEC format we read, so we can't check it."}
          </p>
        </div>
        <div className="card p-5">
          <div className="text-xs uppercase tracking-widest text-muted">Token price vs real share</div>
          <div
            className={`mt-1 font-display text-3xl font-bold num ${
              g.premiumPct == null ? "text-muted" : Math.abs(g.premiumPct) < 1 ? "text-grade-green" : Math.abs(g.premiumPct) < 3 ? "text-grade-amber" : "text-grade-red"
            }`}
          >
            {g.premiumPct == null ? "n/a" : `${g.premiumPct > 0 ? "+" : ""}${g.premiumPct.toFixed(2)}%`}
          </div>
          <p className="mt-1 text-sm text-muted">
            {g.premiumPct == null
              ? "We couldn't get the real share price to compare."
              : Math.abs(g.premiumPct) < 0.05
                ? "The token costs the same as one real share."
                : `The token costs ${Math.abs(g.premiumPct).toFixed(2)}% ${g.premiumPct > 0 ? "more" : "less"} than one real ${g.rwa.ticker} share${Math.abs(g.premiumPct) < 1 ? ", which is normal" : ""}.`}
          </p>
          <p className="mt-1 text-[11px] text-muted">
            Token <span className="num">{usd(g.token.priceUsd)}</span> (CoinGecko) · share <span className="num">{usd(g.share.price)}</span>
            {g.share.source ? ` (${g.share.source.replace(" (not CoinGecko)", "")})` : ""}
          </p>
        </div>
        <div className="card p-5">
          <div className="text-xs uppercase tracking-widest text-muted">Can you sell it easily?</div>
          <div className={`mt-1 font-display text-3xl font-bold ${colorText[ratingColor[g.exit.rating]]}`}>{plainExit[g.exit.rating]}</div>
          <p className="mt-1 text-sm text-muted">
            {g.exit.checks[0].impactPct == null
              ? "No trading pools found on Solana, so selling may be hard."
              : `Selling $1,000 moves the price about ${g.exit.checks[0].impactPct.toFixed(2)}%; selling $10,000 about ${(g.exit.checks[1].impactPct ?? 0).toFixed(2)}%.`}
          </p>
          <p className="mt-1 text-[11px] text-muted">Money in Solana trading pools: {usd(g.token.liquidityUsd)}</p>
        </div>
      </div>

      <BuffettCard g={g} />
      <IntrinsicCard g={g} />

      <div className="card p-6">
        <h2 className="font-display text-lg font-bold mb-1">The 6 business checks</h2>
        <p className="text-xs text-muted mb-4">From the company’s yearly reports (10-K) filed with the US SEC. The last one is about price, so it counts as a soft signal.</p>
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
                    {RULE_PLAIN[r.id]?.title ?? r.label} {r.soft && <span className="ml-1 rounded bg-moss-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted">soft</span>}
                  </div>
                  {RULE_PLAIN[r.id] && <div className="text-xs text-cream/80">{RULE_PLAIN[r.id].why}</div>}
                  <div className="text-[11px] text-muted">
                    {r.label}. {r.detail}
                  </div>
                </div>
                <div className="num text-sm md:text-right">{r.value}</div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card p-6 grid gap-3 md:grid-cols-4 text-sm">
        <div>
          <div className="text-xs text-muted">Token issued by</div>
          <div>{g.token.issuer ?? "n/a"}</div>
        </div>
        <div>
          <div className="text-xs text-muted">Wallets holding it</div>
          <div className="num">{g.token.holders?.toLocaleString() ?? "n/a"}</div>
        </div>
        <div>
          <div className="text-xs text-muted">Traded in last 24h</div>
          <div className="num">{usd(g.token.volume24hUsd)}</div>
        </div>
        <div>
          <div className="text-xs text-muted">What backs the token</div>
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

function CompanyOverview({ g }: { g: StockGrade }) {
  const p = g.profile;
  if (!p || (!p.summary && !p.industry)) return null;
  return (
    <div className="card p-5 md:p-6">
      <h2 className="font-display text-lg font-bold mb-2">What {g.displayName} does</h2>
      {p.summary ? (
        <p className="text-sm leading-relaxed text-cream/90">{p.summary}</p>
      ) : (
        <p className="text-sm text-muted">No short description found.</p>
      )}
      <dl className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted">Sector</dt>
          <dd>{p.sector ?? "n/a"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Industry</dt>
          <dd>{p.industry ?? "n/a"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Listed on</dt>
          <dd>{p.exchanges.length ? p.exchanges.join(", ") : "n/a"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Official name</dt>
          <dd className="break-words">{g.company.name ?? "n/a"}</dd>
        </div>
      </dl>
      {p.summarySource && (
        <p className="mt-3 text-[11px] text-muted">
          Description:{" "}
          <a href={p.summarySource.url} target="_blank" rel="noreferrer" className="underline">
            {p.summarySource.label}
          </a>
          . Sector from the SEC industry (SIC) code.
        </p>
      )}
    </div>
  );
}

function IntrinsicCard({ g }: { g: StockGrade }) {
  const iv = g.intrinsic;
  if (!iv)
    return (
      <div className="card p-5 md:p-6">
        <h2 className="font-display text-lg font-bold">What is one share really worth?</h2>
        <p className="mt-2 text-sm text-muted">
          {g.qualityStatus === "no10k"
            ? `This estimate uses the cash ${g.displayName} has produced over several full years. It only recently listed and hasn't published a full yearly report yet, so we can't work it out until it does.`
            : "We couldn't find the yearly cash-flow figures needed to work this out."}
        </p>
      </div>
    );
  const mos = Math.round(iv.inputs.marginOfSafety * 100);
  const verdict = {
    "below-buy": { text: `Looks cheap: the price is more than ${mos}% below the estimated worth`, color: "text-grade-green" },
    "below-value": { text: `Slightly below the estimated worth, but without the full ${mos}% cushion`, color: "text-grade-amber" },
    "above-value": { text: "Looks expensive: the price is above the estimated worth", color: "text-grade-red" },
  } as const;
  const v = iv.verdict ? verdict[iv.verdict] : null;
  // position markers on a simple bar from 0 to max(price, intrinsic) * 1.15
  const max = Math.max(iv.price ?? 0, iv.perShare ?? 0) * 1.15 || 1;
  const pos = (x: number | null) => `${Math.min(100, Math.max(0, ((x ?? 0) / max) * 100))}%`;
  return (
    <div className="card p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">What is one share really worth?</h2>
        <span className="rounded bg-moss-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted">estimate · not in the grade</span>
      </div>
      <p className="mt-1 text-sm text-muted">
        “Intrinsic value” estimates what a share is worth from the cash the business should earn in future. Careful investors only buy well below that number, leaving a
        cushion (the “margin of safety”) in case the estimate is too optimistic.
      </p>
      {!iv.available ? (
        <p className="mt-2 text-sm text-muted">Not available: {iv.reason}</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div>
              <div className="text-xs text-muted">Estimated worth</div>
              <div className="num text-xl md:text-2xl font-bold">{usd(iv.perShare)}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Cheap if below ({mos}% cushion)</div>
              <div className="num text-xl md:text-2xl font-bold text-lime-300">{usd(iv.buyBelow)}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Share price</div>
              <div className="num text-xl md:text-2xl font-bold">{usd(iv.price)}</div>
            </div>
          </div>
          <div className="relative mt-5 h-3 rounded-full bg-moss-800">
            <div className="absolute inset-y-0 left-0 rounded-full bg-grade-green/40" style={{ width: pos(iv.buyBelow) }} />
            <div className="absolute inset-y-0 rounded-r-full bg-grade-amber/40" style={{ left: pos(iv.buyBelow), width: `calc(${pos(iv.perShare)} - ${pos(iv.buyBelow)})` }} />
            {iv.price != null && <div className="absolute -top-1.5 h-6 w-1 rounded bg-cream" style={{ left: pos(iv.price) }} title="Share price" />}
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] text-muted">
            <span>green = cheap zone</span>
            <span>white mark = price</span>
          </div>
          {v && (
            <p className={`mt-3 text-sm font-medium ${v.color}`}>
              {v.text}
              
            </p>
          )}
          <details className="mt-3 text-xs text-muted">
            <summary className="cursor-pointer select-none">How this is calculated</summary>
            <ul className="mt-2 list-disc pl-5 space-y-1">
              <li>
                Starting free cash flow: <span className="num text-cream">{usd(iv.inputs.fcfStart)}</span>, average of {iv.inputs.fcfYears.join(", ")} (operating cash flow − capex, 10-K).
              </li>
              <li>
                Growth: <span className="num text-cream">{((iv.inputs.growth ?? 0) * 100).toFixed(1)}%</span>/yr for 5 years ({iv.inputs.growthSource}), fading to{" "}
                {(iv.inputs.terminalGrowth * 100).toFixed(0)}% by year 10, then {(iv.inputs.terminalGrowth * 100).toFixed(0)}% forever.
              </li>
              <li>
                Discounted at <span className="num text-cream">{(iv.inputs.discountRate * 100).toFixed(0)}%</span>/yr; divided by{" "}
                <span className="num text-cream">{iv.inputs.shares ? (iv.inputs.shares / 1e6).toFixed(0) + "M" : "n/a"}</span> diluted shares.
              </li>
              <li>
                {iv.inputs.cash != null || iv.inputs.debt != null ? (
                  <>
                    Adds cash <span className="num text-cream">{usd(iv.inputs.cash ?? 0)}</span> and subtracts debt{" "}
                    <span className="num text-cream">{usd(iv.inputs.debt ?? 0)}</span>
                    {iv.inputs.balanceAsOf ? ` (balance sheet ${iv.inputs.balanceAsOf.slice(0, 4)})` : ""}, so the value reflects what the company owns and owes.
                  </>
                ) : (
                  "Cash and debt weren't found in the 10-K data, so they're not included."
                )}
              </li>
              <li>Small changes to growth or discount rate move the result a lot, so treat it as a rough range; the margin of safety is there to absorb that.</li>
              <li>Your own 2014–2026 backtest found DCF didn’t improve stock picks, so it’s shown for context and not scored. Settings live in <code className="num">src/lib/config.ts</code>.</li>
            </ul>
          </details>
        </>
      )}
    </div>
  );
}

function BuffettCard({ g }: { g: StockGrade }) {
  if (!g.buffett?.length) return null;
  const color = g.buffettAvailable === 0 ? "text-muted" : g.buffettPassed / g.buffettAvailable >= 0.75 ? "text-grade-green" : g.buffettPassed / g.buffettAvailable >= 0.5 ? "text-grade-amber" : "text-grade-red";
  return (
    <div className="card p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">Does it have a lasting edge?</h2>
        <div className={`num text-2xl font-bold ${color}`}>
          {g.buffettPassed}/{g.buffett.length}
        </div>
      </div>
      <p className="text-sm text-muted mt-1">
        Great long-term investments are usually businesses that rivals find hard to copy and that don’t rely on borrowing. These 11 classic value-investing rules of thumb
        check for exactly that. Shown separately from the 6 business checks.
      </p>
      <ul className="mt-3 divide-y divide-line/60">
        {g.buffett.map((r) => (
          <li key={r.id} className="py-2.5 grid grid-cols-[22px_1fr_auto] gap-2 items-start">
            <span className={`leading-none text-base ${r.pass == null ? "text-muted" : r.pass ? "text-grade-green" : "text-grade-red"}`}>{r.pass == null ? "–" : r.pass ? "✓" : "✗"}</span>
            <div className="min-w-0">
              <div className="text-sm font-medium">{BUFFETT_PLAIN[r.id] ?? r.label}</div>
              <div className="text-[11px] text-muted">
                {r.label}. {r.detail}
              </div>
            </div>
            <div className="num text-sm text-right whitespace-nowrap">{r.value}</div>
          </li>
        ))}
      </ul>
      <details className="mt-3 text-[11px] text-muted">
        <summary className="cursor-pointer select-none">Where these rules come from</summary>
        <p className="mt-1">
          Thresholds follow Mary Buffett &amp; David Clark, <em>Warren Buffett and the Interpretation of Financial Statements</em>. Ratios are 5-year averages of yearly
          (10-K) figures; debt checks use the latest year.
        </p>
      </details>
    </div>
  );
}

const plainExit = { good: "Yes", ok: "Mostly", poor: "Hard", unknown: "Unknown" } as const;

const RULE_PLAIN: Record<string, { title: string; why: string }> = {
  roe: { title: "Makes good profit on shareholders’ money", why: "For every $100 owners have in the business, it earns $15 or more a year (5-year average)." },
  fcf: { title: "Brings in real cash, year after year", why: "After paying for equipment and buildings, cash was left over in at least 8 of every 10 years." },
  margin: { title: "Keeps a healthy slice of each sale", why: "At least $10 of every $100 in sales ends up as profit." },
  retained: { title: "Built mostly from its own profits", why: "More than half of what owners have in the business came from profits it kept, not new money raised." },
  eps: { title: "Profit per share keeps growing", why: "Earnings for each share grew at least 7% a year on average, over up to 10 years." },
  pe: { title: "Not expensive compared with its own past", why: "The share price is lower, relative to profits, than its typical level over the last 5 years." },
};

const BUFFETT_PLAIN: Record<string, string> = {
  "b-gross": "Can charge well above its costs",
  "b-sga": "Doesn’t need huge overhead to sell",
  "b-rnd": "Doesn’t depend on constant new inventions",
  "b-dep": "Doesn’t need constant new equipment",
  "b-int": "Pays little in interest on loans",
  "b-net": "Keeps $20+ of every $100 in sales as profit",
  "b-eps": "Profit per share rises steadily",
  "b-ltd": "Could pay off long-term debt in 4 years of profit",
  "b-de": "Owes little compared with what owners have in it",
  "b-cash": "Has more cash than debt",
  "b-capex": "Spends little of its profit on equipment",
};

function InShort({ g }: { g: StockGrade }) {
  const parts: string[] = [];
  if (g.rules.length) parts.push(`The business passes ${g.qualityPassed} of 6 quality checks${g.buffett.length ? ` and ${g.buffettPassed} of ${g.buffett.length} lasting-edge checks` : ""}.`);
  else if (g.qualityStatus === "no10k") parts.push(`${g.displayName} listed recently, so there isn’t a full yearly report to judge the business yet.`);
  else parts.push("We can’t judge the business from SEC reports.");
  if (g.premiumPct != null) parts.push(Math.abs(g.premiumPct) < 1 ? "The token tracks the real share price closely." : `The token is ${Math.abs(g.premiumPct).toFixed(1)}% ${g.premiumPct > 0 ? "more expensive" : "cheaper"} than the real share.`);
  parts.push(g.exit.rating === "good" ? "It’s easy to sell normal amounts." : g.exit.rating === "ok" ? "Selling larger amounts moves the price a bit." : g.exit.rating === "poor" ? "Selling even $10,000 could move the price a lot." : "We couldn’t find trading pools to sell into.");
  if (g.intrinsic?.verdict) parts.push(g.intrinsic.verdict === "below-buy" ? "On our estimate, the price looks cheap." : g.intrinsic.verdict === "below-value" ? "On our estimate, the price is fair to slightly cheap." : "On our estimate, the price looks expensive.");
  return (
    <div className="card border-lime-300/30 p-5">
      <div className="text-xs uppercase tracking-widest text-lime-300">In short</div>
      <p className="mt-1.5 text-sm leading-relaxed">{parts.join(" ")}</p>
    </div>
  );
}
