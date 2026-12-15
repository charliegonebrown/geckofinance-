/**
 * Buffett's financial-statement rules of thumb, as set out in Mary Buffett & David Clark,
 * "Warren Buffett and the Interpretation of Financial Statements". All inputs are full-year
 * 10-K values from SEC EDGAR companyfacts. Ratios that the book asks to be *consistent* use
 * the average of the last BUFFETT.avgYears fiscal years; balance-sheet tests use the latest year.
 */
import { mergedSeries, type Point, type Rule, type StockFinancials } from "./secRules";
import { BUFFETT } from "./config";

export type BuffettInputs = {
  revenue: Point[];
  grossProfit: Point[];
  costOfRevenue: Point[];
  sga: Point[];
  rnd: Point[];
  depreciation: Point[];
  interest: Point[];
  operatingIncome: Point[];
  longTermDebt: Point[]; // instant
  currentDebt: Point[]; // instant
  liabilities: Point[]; // instant
  liabilitiesAndEquity: Point[]; // instant
  treasury: Point[]; // instant
  cash: Point[]; // instant
  tags: Record<string, string[]>;
};

export function extractBuffett(cf: any): BuffettInputs {
  const d = (k: string, tags: string[]) => mergedSeries(cf, tags, "USD", "duration");
  const i = (k: string, tags: string[]) => mergedSeries(cf, tags, "USD", "instant");
  const r = {
    revenue: d("revenue", [
      "Revenues",
      "RevenueFromContractWithCustomerExcludingAssessedTax",
      "RevenueFromContractWithCustomerIncludingAssessedTax",
      "SalesRevenueNet",
      "SalesRevenueGoodsNet",
    ]),
    grossProfit: d("grossProfit", ["GrossProfit"]),
    costOfRevenue: d("costOfRevenue", ["CostOfRevenue", "CostOfGoodsAndServicesSold", "CostOfGoodsSold", "CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization"]),
    sga: d("sga", ["SellingGeneralAndAdministrativeExpense", "GeneralAndAdministrativeExpense"]),
    rnd: d("rnd", ["ResearchAndDevelopmentExpense", "ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost"]),
    depreciation: d("depreciation", ["DepreciationDepletionAndAmortization", "DepreciationAndAmortization", "DepreciationAmortizationAndAccretionNet", "Depreciation"]),
    interest: d("interest", ["InterestExpense", "InterestExpenseNonoperating", "InterestExpenseDebt", "InterestPaidNet"]),
    operatingIncome: d("operatingIncome", ["OperatingIncomeLoss"]),
    longTermDebt: i("longTermDebt", ["LongTermDebtNoncurrent", "LongTermDebtAndCapitalLeaseObligations", "LongTermDebt"]),
    currentDebt: i("currentDebt", ["LongTermDebtCurrent", "DebtCurrent", "ShortTermBorrowings", "CommercialPaper"]),
    liabilities: i("liabilities", ["Liabilities"]),
    liabilitiesAndEquity: i("liabilitiesAndEquity", ["LiabilitiesAndStockholdersEquity"]),
    treasury: i("treasury", ["TreasuryStockValue", "TreasuryStockCommonValue"]),
    cash: i("cash", ["CashAndCashEquivalentsAtCarryingValue", "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents", "Cash"]),
  };
  const tags: Record<string, string[]> = {};
  const out: any = { tags };
  for (const [k, v] of Object.entries(r)) {
    out[k] = v.series;
    tags[k] = v.tags;
  }
  return out as BuffettInputs;
}

const DAY = 86_400_000;
const at = (s: Point[], end: string) => s.find((p) => p.end === end)?.val;
function near(s: Point[], end: string): number | undefined {
  let best: Point | undefined;
  for (const p of s) {
    const dd = Math.abs(Date.parse(p.end) - Date.parse(end)) / DAY;
    if (dd <= 10 && (!best || dd < Math.abs(Date.parse(best.end) - Date.parse(end)) / DAY)) best = p;
  }
  return best?.val;
}
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const yr = (e: string) => e.slice(0, 4);

/** Average of numerator/denominator over the last N fiscal years where both exist. */
function avgRatio(ends: string[], num: (e: string) => number | undefined, den: (e: string) => number | undefined) {
  const rows: { y: string; r: number }[] = [];
  for (const e of ends) {
    const n = num(e);
    const dv = den(e);
    if (n == null || dv == null || dv <= 0) continue;
    rows.push({ y: yr(e), r: n / dv });
  }
  if (!rows.length) return null;
  return { avg: rows.reduce((s, x) => s + x.r, 0) / rows.length, rows };
}

export type BalanceSheet = { cash: number | null; totalDebt: number | null; asOf: string | null };

export function latestBalance(b: BuffettInputs, fin: StockFinancials): BalanceSheet {
  const end = fin.equity.at(-1)?.end ?? b.cash.at(-1)?.end ?? null;
  if (!end) return { cash: null, totalDebt: null, asOf: null };
  const cash = near(b.cash, end) ?? null;
  const lt = near(b.longTermDebt, end);
  const cur = near(b.currentDebt, end);
  const totalDebt = lt == null && cur == null ? null : (lt ?? 0) + (cur ?? 0);
  return { cash, totalDebt, asOf: end };
}

export function evaluateBuffett(b: BuffettInputs, fin: StockFinancials): Rule[] {
  const R = BUFFETT;
  const fy = fin.netIncome.map((p) => p.end);
  const recent = fy.slice(-R.avgYears);
  const span = recent.length ? `${yr(recent[0])}–${yr(recent[recent.length - 1])} average` : "";
  const gross = (e: string) => at(b.grossProfit, e) ?? (at(b.revenue, e) != null && at(b.costOfRevenue, e) != null ? at(b.revenue, e)! - at(b.costOfRevenue, e)! : undefined);
  const rev = (e: string) => at(b.revenue, e) ?? at(fin.revenue, e);
  const rules: Rule[] = [];
  const na = (id: string, label: string, detail: string): Rule => ({ id, label, pass: null, value: "n/a", detail });
  const ratioRule = (id: string, label: string, r: ReturnType<typeof avgRatio>, ok: (x: number) => boolean, missing: string, why: string): Rule =>
    r
      ? { id, label, pass: ok(r.avg), value: pct(r.avg), detail: `${span}. ${why}` }
      : na(id, label, missing);

  // 1) Gross margin >= 40%
  rules.push(
    ratioRule("b-gross", `Gross margin ≥ ${R.minGrossMargin * 100}%`, avgRatio(recent, gross, rev), (x) => x >= R.minGrossMargin,
      "No gross profit or cost-of-revenue figure (common for banks and insurers).", "A high, steady gross margin means the company isn't competing on price alone."),
  );

  // 2) SG&A <= 30% of gross profit
  rules.push(
    ratioRule("b-sga", `SG&A ≤ ${R.maxSgaToGross * 100}% of gross profit`, avgRatio(recent, (e) => at(b.sga, e), gross), (x) => x <= R.maxSgaToGross,
      "SG&A or gross profit not reported.", "Strong businesses don't need heavy overhead to sell."),
  );

  // 3) R&D <= 30% of gross profit (no R&D line reported = 0)
  {
    const label = `R&D ≤ ${R.maxRndToGross * 100}% of gross profit`;
    if (!b.rnd.length) {
      const g = avgRatio(recent, gross, rev);
      rules.push(g ? { id: "b-rnd", label, pass: true, value: "0%", detail: "No R&D expense is reported in the 10-K, so it is treated as zero." } : na("b-rnd", label, "Gross profit not reported."));
    } else
      rules.push(
        ratioRule("b-rnd", label, avgRatio(recent, (e) => at(b.rnd, e) ?? 0, gross), (x) => x <= R.maxRndToGross,
          "Gross profit not reported.", "Heavy R&D means the advantage has to be re-earned with new products."),
      );
  }

  // 4) Depreciation <= 10% of gross profit
  rules.push(
    ratioRule("b-dep", `Depreciation ≤ ${R.maxDepToGross * 100}% of gross profit`, avgRatio(recent, (e) => at(b.depreciation, e), gross), (x) => x <= R.maxDepToGross,
      "Depreciation or gross profit not reported.", "Low depreciation means the business doesn't need constant reinvestment in equipment."),
  );

  // 5) Interest expense <= 15% of operating income
  {
    const label = `Interest ≤ ${R.maxInterestToOpInc * 100}% of operating income`;
    const r = avgRatio(recent, (e) => (b.interest.length ? at(b.interest, e) ?? 0 : 0), (e) => at(b.operatingIncome, e));
    if (!r) rules.push(na("b-int", label, "Operating income not reported or negative."));
    else rules.push({ id: "b-int", label, pass: r.avg <= R.maxInterestToOpInc, value: pct(r.avg), detail: `${span}. ${b.interest.length ? "" : "No interest expense reported, treated as zero. "}Great businesses rarely need much debt.` });
  }

  // 6) Net margin >= 20%
  rules.push(
    ratioRule("b-net", `Net margin ≥ ${R.minNetMargin * 100}%`, avgRatio(recent, (e) => at(fin.netIncome, e), rev), (x) => x >= R.minNetMargin,
      "Revenue not reported.", "Over 20% of sales kept as profit usually signals a lasting advantage; under 10% suggests fierce competition."),
  );

  // 7) EPS consistent and rising over ~10 years
  {
    const label = "EPS consistent and rising (10 years)";
    const eps = fin.eps.slice(-10);
    if (eps.length < 5) rules.push(na("b-eps", label, "Fewer than 5 years of annual EPS."));
    else {
      const allPositive = eps.every((p) => p.val > 0);
      let ups = 0;
      for (let k = 1; k < eps.length; k++) if (eps[k].val > eps[k - 1].val) ups++;
      const share = ups / (eps.length - 1);
      const higher = eps[eps.length - 1].val > eps[0].val;
      rules.push({
        id: "b-eps",
        label,
        pass: allPositive && higher && share >= R.minEpsUpShare,
        value: `up ${ups}/${eps.length - 1} yrs`,
        detail: `Split-adjusted EPS ${yr(eps[0].end)}–${yr(eps[eps.length - 1].end)}: ${allPositive ? "positive every year" : "had a loss year"}, ${higher ? "higher" : "not higher"} at the end. Needs positive every year and up in ≥ ${R.minEpsUpShare * 100}% of years.`,
      });
    }
  }

  const lastEnd = fin.equity.at(-1)?.end ?? fy.at(-1) ?? null;
  const ni = fin.netIncome.at(-1)?.val;

  // 8) Long-term debt payable from <= 4 years of net earnings
  {
    const label = `Long-term debt ≤ ${R.maxDebtYears} years of net earnings`;
    if (!lastEnd || ni == null) rules.push(na("b-ltd", label, "No net income figure."));
    else {
      const ltd = near(b.longTermDebt, lastEnd);
      if (ltd == null) rules.push({ id: "b-ltd", label, pass: true, value: "0 yrs", detail: "No long-term debt is reported in the latest 10-K." });
      else if (ni <= 0) rules.push({ id: "b-ltd", label, pass: false, value: "loss year", detail: "Net earnings were negative, so debt can't be paid from profits." });
      else {
        const yrs = ltd / ni;
        rules.push({ id: "b-ltd", label, pass: yrs <= R.maxDebtYears, value: `${yrs.toFixed(1)} yrs`, detail: `Long-term debt $${(ltd / 1e9).toFixed(2)}B ÷ net earnings $${(ni / 1e9).toFixed(2)}B (${yr(lastEnd)}).` });
      }
    }
  }

  // 9) Treasury-adjusted debt (total liabilities) to equity < 0.80
  {
    const label = `Adjusted debt-to-equity < ${R.maxAdjDebtToEquity}`;
    const eq = lastEnd ? at(fin.equity, lastEnd) : undefined;
    let liab = lastEnd ? near(b.liabilities, lastEnd) : undefined;
    if (liab == null && lastEnd && eq != null) {
      const le = near(b.liabilitiesAndEquity, lastEnd);
      if (le != null) liab = le - eq;
    }
    const tr = lastEnd ? Math.abs(near(b.treasury, lastEnd) ?? 0) : 0;
    if (!lastEnd || eq == null || liab == null) rules.push(na("b-de", label, "Total liabilities or equity not reported."));
    else {
      const adjEq = eq + tr;
      if (adjEq <= 0) rules.push({ id: "b-de", label, pass: false, value: "neg. equity", detail: "Equity (plus treasury stock) is negative." });
      else {
        const r = liab / adjEq;
        rules.push({
          id: "b-de",
          label,
          pass: r < R.maxAdjDebtToEquity,
          value: r.toFixed(2),
          detail: `Total liabilities ÷ (equity + treasury stock bought back), ${yr(lastEnd)}. Adding back buybacks stops companies that return cash to owners from looking over-borrowed.`,
        });
      }
    }
  }

  // 10) More cash than debt
  {
    const label = "More cash than debt";
    const cash = lastEnd ? near(b.cash, lastEnd) : undefined;
    const lt = lastEnd ? near(b.longTermDebt, lastEnd) : undefined;
    const cur = lastEnd ? near(b.currentDebt, lastEnd) : undefined;
    if (cash == null) rules.push(na("b-cash", label, "Cash not reported."));
    else {
      const debt = (lt ?? 0) + (cur ?? 0);
      rules.push({
        id: "b-cash",
        label,
        pass: cash > debt,
        value: `${(cash / 1e9).toFixed(1)}B vs ${(debt / 1e9).toFixed(1)}B`,
        detail: `Cash and equivalents vs total debt (long-term + current), ${lastEnd ? yr(lastEnd) : ""}. Cash protects a company when times get hard.`,
      });
    }
  }

  // 11) Capex <= 25% of net earnings
  rules.push(
    ratioRule("b-capex", `Capex ≤ ${R.maxCapexToEarnings * 100}% of net earnings`, avgRatio(recent, (e) => at(fin.capex, e), (e) => at(fin.netIncome, e)), (x) => x <= R.maxCapexToEarnings,
      "Capex or positive net earnings not reported.", "Businesses that spend little of their profit on equipment can hand the rest to owners."),
  );

  return rules;
}
