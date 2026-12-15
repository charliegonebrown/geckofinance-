import { backtest } from "@/lib/backtest";
import { NotAdvice } from "@/components/ui";
import { BacktestResults } from "@/components/BacktestResults";
import { BacktestRunner } from "@/components/BacktestRunner";

export const metadata = { title: "Backtest · GeckoFinance" };


export default function BacktestPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl md:text-3xl font-bold">Does the score predict anything?</h1>
        <p className="mt-1 text-sm text-muted">
          We score Solana tokens as they looked in the past, then check what happened to them 30 and 90 days later, dead tokens included.
        </p>
      </div>
      {backtest.status === "ok" && <BacktestResults b={backtest} title="Published results" />}
      <BacktestRunner />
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
