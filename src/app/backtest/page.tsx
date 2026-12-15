import { backtest } from "@/lib/backtest";
import { NotAdvice } from "@/components/ui";

export const metadata = { title: "Backtest · GeckoFinance" };

const fmt = (x: number | null, suffix = "%") => (x == null ? "n/a" : `${x > 0 && suffix === "%" ? "+" : ""}${x.toFixed(0)}${suffix}`);

export default function BacktestPage() {
  if (backtest.status !== "ok") {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-3xl font-bold">Does the score predict anything?</h1>
        <div className="card p-6 text-sm space-y-3">
          <p className="text-grade-amber font-semibold">No backtest results yet.</p>
          <p className="text-muted">{backtest.message}</p>
          <pre className="num text-xs bg-ink rounded-lg p-3 overflow-x-auto">COINGECKO_API_KEY=your_key npm run backtest</pre>
          <p className="text-muted">We don’t show placeholder numbers: this page fills in once real results exist.</p>
        </div>
        <Method />
      </div>
    );
  }
  const b = backtest;
  const maxDied = Math.max(1, ...b.buckets.map((x) => x.diedPct90 ?? 0));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Does the score predict anything?</h1>
        <p className="text-sm text-muted mt-1">
          Generated {new Date(b.generatedAt).toUTCString()} · {b.universe.tokens} tokens · {b.dates.length} dates ({b.dates[0]} → {b.dates[b.dates.length - 1]})
        </p>
      </div>
      <div className="card p-5 border-lime-300/40">
        <div className="text-xs uppercase tracking-widest text-muted mb-1">Verdict</div>
        <p>{b.verdict}</p>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-xs md:text-sm whitespace-nowrap">
          <thead className="text-left text-xs text-muted">
            <tr className="border-b border-line">
              <th className="p-3 font-medium">Score bucket</th>
              <th className="p-3 font-medium text-right">Median 30d</th>
              <th className="p-3 font-medium text-right">Median 90d</th>
              <th className="p-3 font-medium text-right">Lost &gt;50% (90d)</th>
              <th className="p-3 font-medium">Died within 90d</th>
              <th className="p-3 font-medium text-right">Sample (30d / 90d)</th>
            </tr>
          </thead>
          <tbody>
            {b.buckets.map((x) => (
              <tr key={x.bucket} className="border-b border-line/50">
                <td className="p-3 num font-semibold">{x.bucket}</td>
                <td className={`p-3 num text-right ${(x.median30 ?? 0) < 0 ? "text-grade-red" : "text-grade-green"}`}>{fmt(x.median30)}</td>
                <td className={`p-3 num text-right ${(x.median90 ?? 0) < 0 ? "text-grade-red" : "text-grade-green"}`}>{fmt(x.median90)}</td>
                <td className="p-3 num text-right">{x.lostOver50Pct90 == null ? "n/a" : `${x.lostOver50Pct90.toFixed(0)}%`}</td>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-16 md:w-32 rounded-full bg-moss-800 overflow-hidden">
                      <div className="h-full bg-grade-red" style={{ width: `${((x.diedPct90 ?? 0) / maxDied) * 100}%` }} />
                    </div>
                    <span className="num">{x.diedPct90 == null ? "n/a" : `${x.diedPct90.toFixed(0)}%`}</span>
                  </div>
                </td>
                <td className="p-3 num text-right text-muted">
                  {x.n} / {x.n90}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">Spearman rank correlation between score and 90-day return: <span className="num">{b.spearman90 ?? "n/a"}</span>.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-5 text-sm">
          <div className="font-semibold mb-2">Used in the backtest score</div>
          <ul className="list-disc pl-5 text-muted space-y-1">
            {b.componentsUsed.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
        <div className="card p-5 text-sm">
          <div className="font-semibold mb-2">Left out (no point-in-time data)</div>
          <ul className="list-disc pl-5 text-muted space-y-1">
            {b.componentsExcluded.map((c) => (
              <li key={c.key}>
                <span className="text-cream">{c.key}</span>: {c.why}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="card p-5 text-sm">
        <div className="font-semibold mb-2">Limitations</div>
        <ul className="list-disc pl-5 text-muted space-y-1">
          {b.universe.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </div>
      <Method />
      <NotAdvice />
    </div>
  );
}

function Method() {
  return (
    <div className="card p-5 text-sm text-muted space-y-2">
      <div className="font-semibold text-cream">Method</div>
      <p>
        Every 14 days over the last six months, each Solana token that was trading at that date is scored using only data available then (no look-ahead): token age,
        drawdown from its prior all-time high, and 7-day volume vs FDV. Pools that later died are included and count as roughly −100%. Tokens are grouped into
        score buckets (0–20 … 80–100) and we report each bucket’s median 30- and 90-day return, the share that lost over 50%, the share that died, and the sample size.
      </p>
      <p>The script is <code className="num text-cream">scripts/backtest.ts</code>; results are saved to <code className="num text-cream">data/backtest.json</code>.</p>
    </div>
  );
}
