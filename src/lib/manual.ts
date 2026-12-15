/**
 * Checks for numbers the user types in themselves (one financial year). Pure and client-safe.
 * Uses the same thresholds as the automatic checks, but on a single year, so it says so.
 */
import { STOCK_RULES, BUFFETT } from "./config";
import type { Rule } from "./secRules";

export type ManualInputs = {
  revenue?: number;
  grossProfit?: number;
  sga?: number;
  rnd?: number;
  depreciation?: number;
  interest?: number;
  operatingIncome?: number;
  netIncome?: number;
  equity?: number;
  retainedEarnings?: number;
  totalLiabilities?: number;
  treasuryStock?: number;
  cash?: number;
  longTermDebt?: number;
  currentDebt?: number;
  operatingCashFlow?: number;
  capex?: number;
  shares?: number;
  price?: number;
  epsNow?: number;
  epsPast?: number;
  epsYears?: number;
};

const has = (...xs: (number | undefined)[]) => xs.every((x) => x != null && Number.isFinite(x));
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

function check(id: string, label: string, ok: boolean | null, value: string, detail: string): Rule {
  return { id, label, pass: ok, value, detail };
}
const missing = (id: string, label: string, needs: string): Rule => ({ id, label, pass: null, value: "—", detail: `Fill in ${needs}.` });

export function manualBusinessChecks(i: ManualInputs): Rule[] {
  const R = STOCK_RULES;
  const out: Rule[] = [];
  out.push(
    has(i.netIncome, i.equity) && i.equity! > 0
      ? check("roe", `ROE ≥ ${R.minAvgRoePct}%`, i.netIncome! / i.equity! >= R.minAvgRoePct / 100, pct(i.netIncome! / i.equity!), "Net income ÷ shareholders’ equity (this year only).")
      : missing("roe", `ROE ≥ ${R.minAvgRoePct}%`, "net income and equity"),
  );
  out.push(
    has(i.operatingCashFlow, i.capex)
      ? check("fcf", "Free cash flow positive", i.operatingCashFlow! - Math.abs(i.capex!) > 0, `$${fmt(i.operatingCashFlow! - Math.abs(i.capex!))}`, "Operating cash flow minus capital spending (this year only).")
      : missing("fcf", "Free cash flow positive", "operating cash flow and capital spending"),
  );
  out.push(
    has(i.netIncome, i.revenue) && i.revenue! > 0
      ? check("margin", `Net margin ≥ ${R.minNetMarginPct}%`, i.netIncome! / i.revenue! >= R.minNetMarginPct / 100, pct(i.netIncome! / i.revenue!), "Net income ÷ revenue.")
      : missing("margin", `Net margin ≥ ${R.minNetMarginPct}%`, "net income and revenue"),
  );
  out.push(
    has(i.retainedEarnings, i.equity) && i.equity! > 0
      ? check("retained", `Retained earnings > ${R.minRetainedToEquity * 100}% of equity`, i.retainedEarnings! / i.equity! > R.minRetainedToEquity, pct(i.retainedEarnings! / i.equity!), "Retained earnings ÷ shareholders’ equity.")
      : missing("retained", `Retained earnings > ${R.minRetainedToEquity * 100}% of equity`, "retained earnings and equity"),
  );
  if (has(i.epsNow, i.epsPast, i.epsYears) && i.epsYears! > 0) {
    if (i.epsNow! > 0 && i.epsPast! > 0) {
      const g = Math.pow(i.epsNow! / i.epsPast!, 1 / i.epsYears!) - 1;
      out.push(check("eps", `EPS growth ≥ ${R.minEpsCagrPct}%/yr`, g * 100 >= R.minEpsCagrPct, `${pct(g)}/yr`, `From $${i.epsPast} to $${i.epsNow} over ${i.epsYears} years.`));
    } else out.push(check("eps", `EPS growth ≥ ${R.minEpsCagrPct}%/yr`, false, "negative EPS", "EPS was zero or negative at the start or end."));
  } else out.push(missing("eps", `EPS growth ≥ ${R.minEpsCagrPct}%/yr`, "EPS now, EPS in the past, and the number of years between them"));
  out.push(
    has(i.price, i.epsNow) && i.epsNow! > 0
      ? { id: "pe", label: "Valuation: P/E", pass: null, value: (i.price! / i.epsNow!).toFixed(1), detail: "Shown only: comparing with the company’s own 5-year median needs past prices, which manual mode doesn’t have.", soft: true }
      : { ...missing("pe", "Valuation: P/E", "share price and EPS now"), soft: true },
  );
  return out;
}

export function manualEdgeChecks(i: ManualInputs): Rule[] {
  const B = BUFFETT;
  const gp = i.grossProfit;
  const out: Rule[] = [];
  const ratio = (id: string, label: string, n: number | undefined, d: number | undefined, ok: (x: number) => boolean, needs: string, zeroIfMissing = false) => {
    const num = n ?? (zeroIfMissing ? 0 : undefined);
    out.push(has(num, d) && d! > 0 ? check(id, label, ok(num! / d!), pct(num! / d!), "This year’s figures.") : missing(id, label, needs));
  };
  ratio("b-gross", `Gross margin ≥ ${B.minGrossMargin * 100}%`, gp, i.revenue, (x) => x >= B.minGrossMargin, "gross profit and revenue");
  ratio("b-sga", `SG&A ≤ ${B.maxSgaToGross * 100}% of gross profit`, i.sga, gp, (x) => x <= B.maxSgaToGross, "SG&A and gross profit");
  ratio("b-rnd", `R&D ≤ ${B.maxRndToGross * 100}% of gross profit`, i.rnd, gp, (x) => x <= B.maxRndToGross, "gross profit", true);
  ratio("b-dep", `Depreciation ≤ ${B.maxDepToGross * 100}% of gross profit`, i.depreciation, gp, (x) => x <= B.maxDepToGross, "depreciation and gross profit");
  ratio("b-int", `Interest ≤ ${B.maxInterestToOpInc * 100}% of operating income`, i.interest, i.operatingIncome, (x) => x <= B.maxInterestToOpInc, "operating income", true);
  ratio("b-net", `Net margin ≥ ${B.minNetMargin * 100}%`, i.netIncome, i.revenue, (x) => x >= B.minNetMargin, "net income and revenue");
  out.push({ id: "b-eps", label: "EPS consistent and rising (10 years)", pass: null, value: "—", detail: "Needs 10 years of EPS; use the company lookup for this one." });
  if (has(i.netIncome)) {
    const ltd = i.longTermDebt ?? 0;
    out.push(
      i.netIncome! > 0
        ? check("b-ltd", `Long-term debt ≤ ${B.maxDebtYears} years of net earnings`, ltd / i.netIncome! <= B.maxDebtYears, `${(ltd / i.netIncome!).toFixed(1)} yrs`, "Long-term debt ÷ net income.")
        : check("b-ltd", `Long-term debt ≤ ${B.maxDebtYears} years of net earnings`, false, "loss", "Net income is negative."),
    );
  } else out.push(missing("b-ltd", `Long-term debt ≤ ${B.maxDebtYears} years of net earnings`, "net income (and long-term debt)"));
  if (has(i.totalLiabilities, i.equity)) {
    const adj = i.equity! + Math.abs(i.treasuryStock ?? 0);
    out.push(
      adj > 0
        ? check("b-de", `Adjusted debt-to-equity < ${B.maxAdjDebtToEquity}`, i.totalLiabilities! / adj < B.maxAdjDebtToEquity, (i.totalLiabilities! / adj).toFixed(2), "Total liabilities ÷ (equity + treasury stock).")
        : check("b-de", `Adjusted debt-to-equity < ${B.maxAdjDebtToEquity}`, false, "neg. equity", "Equity is negative."),
    );
  } else out.push(missing("b-de", `Adjusted debt-to-equity < ${B.maxAdjDebtToEquity}`, "total liabilities and equity"));
  if (has(i.cash)) {
    const debt = (i.longTermDebt ?? 0) + (i.currentDebt ?? 0);
    out.push(check("b-cash", "More cash than debt", i.cash! > debt, `$${fmt(i.cash!)} vs $${fmt(debt)}`, "Cash vs long-term + short-term debt."));
  } else out.push(missing("b-cash", "More cash than debt", "cash"));
  ratio("b-capex", `Capex ≤ ${B.maxCapexToEarnings * 100}% of net earnings`, i.capex != null ? Math.abs(i.capex) : undefined, i.netIncome, (x) => x <= B.maxCapexToEarnings, "capital spending and net income");
  return out;
}

export function fmt(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e12) return `${(n / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return n.toFixed(2);
}
