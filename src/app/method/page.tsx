import { TOKEN_WEIGHTS, STOCK_RULES } from "@/lib/config";
import { COMPONENT_LABELS } from "@/lib/tokenScore";
import { NotAdvice } from "@/components/ui";

export const metadata = { title: "How it works · GeckoFinance" };

export default function MethodPage() {
  const total = Object.values(TOKEN_WEIGHTS).reduce((a, b) => a + b, 0);
  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="font-display text-3xl font-bold">How the grades work</h1>
      <section className="card p-6 space-y-3 text-sm">
        <h2 className="font-display text-xl font-bold">Crypto tokens: 0–100</h2>
        <p className="text-muted">Six components, each scored 0–100 with a plain-English reason. Components with no data are left out and the rest are re-weighted, never guessed.</p>
        <table className="w-full text-sm">
          <tbody>
            {Object.entries(TOKEN_WEIGHTS).map(([k, w]) => (
              <tr key={k} className="border-t border-line/60">
                <td className="py-2">{COMPONENT_LABELS[k as keyof typeof TOKEN_WEIGHTS]}</td>
                <td className="py-2 num text-right text-muted">{Math.round((w / total) * 100)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-muted">
          <span className="text-grade-green">Green</span> ≥ 70, <span className="text-grade-amber">amber</span> 40–69, <span className="text-grade-red">red</span> &lt; 40.
        </p>
      </section>
      <section className="card p-6 space-y-3 text-sm">
        <h2 className="font-display text-xl font-bold">Tokenized stocks: company quality X/6 + token health</h2>
        <ol className="list-decimal pl-5 space-y-1 text-muted">
          <li>{STOCK_RULES.roeYears}-year average ROE ≥ {STOCK_RULES.minAvgRoePct}%</li>
          <li>Free cash flow (operating cash flow − capex) positive in ≥ {STOCK_RULES.minFcfPositiveShare * 100}% of years</li>
          <li>Net margin ≥ {STOCK_RULES.minNetMarginPct}%</li>
          <li>Retained earnings &gt; {STOCK_RULES.minRetainedToEquity * 100}% of shareholders’ equity</li>
          <li>EPS growth ≥ {STOCK_RULES.minEpsCagrPct}%/yr over up to {STOCK_RULES.epsMaxYears} years (split-adjusted)</li>
          <li>Valuation (soft): P/E below its own {STOCK_RULES.peMedianYears}-year median</li>
        </ol>
        <p className="text-muted">
          Full-year 10-K values from SEC EDGAR companyfacts. Token health shows the premium/discount of the token vs the underlying share, and whether you could exit $1k / $10k
          without large price impact (constant-product estimate from on-chain pool liquidity). Issuer and backing are shown, not scored.
        </p>
        <p className="text-muted">
          <span className="text-grade-green">Green</span> 5–6 rules, <span className="text-grade-amber">amber</span> 3–4, <span className="text-grade-red">red</span> 0–2.
        </p>
      </section>
      <NotAdvice />
    </div>
  );
}
