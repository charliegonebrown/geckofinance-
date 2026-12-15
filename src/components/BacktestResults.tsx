"use client";

import type { BacktestResult } from "@/lib/backtest";

type Ok = Extract<BacktestResult, { status: "ok" }>;

const fmt = (x: number | null, suffix = "%") => (x == null ? "n/a" : `${x > 0 && suffix === "%" ? "+" : ""}${x.toFixed(0)}${suffix}`);

/** Renders backtest results: the published file or a visitor's own in-browser run. */
export function BacktestResults({ b, title }: { b: Ok; title?: string }) {
  const maxDied = Math.max(1, ...b.buckets.map((x) => x.diedPct90 ?? 0));
  return (
    <div className="space-y-6">
      <div>
        {title && <h2 className="font-display text-xl font-bold">{title}</h2>}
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
    </div>
  );
}
