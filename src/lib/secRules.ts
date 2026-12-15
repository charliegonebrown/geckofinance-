/**
 * Pure functions that turn SEC EDGAR "companyfacts" JSON into full-year 10-K series
 * and evaluate the six company-quality rules. No network access here.
 */
import { STOCK_RULES } from "./config";

export type Fact = {
  start?: string;
  end: string;
  val: number;
  accn: string;
  fy?: number;
  fp?: string;
  form: string;
  filed: string;
};

export type Point = { end: string; val: number; filed: string };

export type Rule = {
  id: string;
  label: string;
  pass: boolean | null; // null = could not be computed
  value: string;
  detail: string;
  soft?: boolean;
};

const DAY = 86_400_000;
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / DAY;

function factsFor(companyfacts: any, tag: string, unit: string): Fact[] {
  const arr = companyfacts?.facts?.["us-gaap"]?.[tag]?.units?.[unit];
  return Array.isArray(arr) ? arr : [];
}

const isAnnualForm = (f: Fact) => f.form === "10-K" || f.form === "10-K/A" || f.form === "10-KT";

/** Full-year (~12 month) duration values from 10-K filings, one per period end, latest filing wins. */
export function annualDuration(facts: Fact[]): Point[] {
  const byEnd = new Map<string, Point>();
  for (const f of facts) {
    if (!isAnnualForm(f) || !f.start) continue;
    const d = days(f.start, f.end);
    if (d < 340 || d > 380) continue;
    const prev = byEnd.get(f.end);
    if (!prev || f.filed > prev.filed) byEnd.set(f.end, { end: f.end, val: f.val, filed: f.filed });
  }
  return [...byEnd.values()].sort((a, b) => a.end.localeCompare(b.end));
}

/** Balance-sheet (instant) values from 10-K filings, one per date, latest filing wins. */
export function annualInstant(facts: Fact[]): Point[] {
  const byEnd = new Map<string, Point>();
  for (const f of facts) {
    if (!isAnnualForm(f) || f.start) continue;
    const prev = byEnd.get(f.end);
    if (!prev || f.filed > prev.filed) byEnd.set(f.end, { end: f.end, val: f.val, filed: f.filed });
  }
  return [...byEnd.values()].sort((a, b) => a.end.localeCompare(b.end));
}

/** Merge several tags (in priority order) into one series keyed by period end. */
export function mergedSeries(cf: any, tags: string[], unit: string, kind: "duration" | "instant"): { series: Point[]; tags: string[] } {
  const out = new Map<string, Point>();
  const used: string[] = [];
  for (const tag of tags) {
    const facts = factsFor(cf, tag, unit);
    if (!facts.length) continue;
    const s = kind === "duration" ? annualDuration(facts) : annualInstant(facts);
    let added = false;
    for (const p of s) {
      if (!out.has(p.end)) {
        out.set(p.end, p);
        added = true;
      }
    }
    if (added) used.push(tag);
  }
  return { series: [...out.values()].sort((a, b) => a.end.localeCompare(b.end)), tags: used };
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Annual EPS adjusted for stock splits. Newer 10-Ks restate older years on the
 * post-split basis; for years that only appear in pre-split filings we find the
 * filing's split factor from periods that overlap with newer filings.
 */
export function splitAdjustedEps(facts: Fact[]): { series: Point[]; splitsDetected: number[] } {
  const annual = facts.filter((f) => isAnnualForm(f) && f.start && days(f.start, f.end) >= 340 && days(f.start, f.end) <= 380);
  const filings = new Map<string, { filed: string; vals: Map<string, number> }>();
  for (const f of annual) {
    const g = filings.get(f.accn) ?? { filed: f.filed, vals: new Map<string, number>() };
    g.vals.set(f.end, f.val);
    if (f.filed > g.filed) g.filed = f.filed;
    filings.set(f.accn, g);
  }
  const ordered = [...filings.values()].sort((a, b) => b.filed.localeCompare(a.filed));
  const series = new Map<string, number>();
  const splits: number[] = [];
  let carry = 1;
  for (const fl of ordered) {
    const ratios: number[] = [];
    for (const [end, v] of fl.vals) {
      const cur = series.get(end);
      if (cur != null && cur !== 0 && v !== 0 && Math.sign(cur) === Math.sign(v)) ratios.push(v / cur);
    }
    let factor = carry;
    if (ratios.length) {
      const r = median(ratios);
      factor = Math.abs(r - 1) > 0.15 && r > 0 ? r : 1;
      if (factor !== 1 && Math.abs(factor - carry) > 0.15) splits.push(Number(factor.toFixed(2)));
      carry = factor;
    }
    for (const [end, v] of fl.vals) if (!series.has(end)) series.set(end, v / factor);
  }
  return {
    series: [...series.entries()].map(([end, val]) => ({ end, val, filed: "" })).sort((a, b) => a.end.localeCompare(b.end)),
    splitsDetected: splits,
  };
}

const fmtPct = (x: number) => `${(x * 100).toFixed(1)}%`;
const yr = (end: string) => end.slice(0, 4);

export type StockFinancials = {
  netIncome: Point[];
  revenue: Point[];
  equity: Point[];
  retained: Point[];
  ocf: Point[];
  capex: Point[];
  eps: Point[];
  splitsDetected: number[];
  tagsUsed: Record<string, string[]>;
};

export function extractFinancials(cf: any): StockFinancials {
  const ni = mergedSeries(cf, ["NetIncomeLoss", "ProfitLoss", "NetIncomeLossAvailableToCommonStockholdersBasic"], "USD", "duration");
  const rev = mergedSeries(
    cf,
    [
      "Revenues",
      "RevenueFromContractWithCustomerExcludingAssessedTax",
      "RevenueFromContractWithCustomerIncludingAssessedTax",
      "SalesRevenueNet",
      "SalesRevenueGoodsNet",
    ],
    "USD",
    "duration",
  );
  const eq = mergedSeries(cf, ["StockholdersEquity", "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"], "USD", "instant");
  const re = mergedSeries(cf, ["RetainedEarningsAccumulatedDeficit"], "USD", "instant");
  const ocf = mergedSeries(cf, ["NetCashProvidedByUsedInOperatingActivities", "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations"], "USD", "duration");
  const capex = mergedSeries(cf, ["PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets"], "USD", "duration");
  let epsFacts = factsFor(cf, "EarningsPerShareDiluted", "USD/shares");
  let epsTag = "EarningsPerShareDiluted";
  if (!epsFacts.length) {
    epsFacts = factsFor(cf, "EarningsPerShareBasic", "USD/shares");
    epsTag = "EarningsPerShareBasic";
  }
  const eps = splitAdjustedEps(epsFacts);
  return {
    netIncome: ni.series,
    revenue: rev.series,
    equity: eq.series,
    retained: re.series,
    ocf: ocf.series,
    capex: capex.series,
    eps: eps.series,
    splitsDetected: eps.splitsDetected,
    tagsUsed: {
      netIncome: ni.tags,
      revenue: rev.tags,
      equity: eq.tags,
      retained: re.tags,
      ocf: ocf.tags,
      capex: capex.tags,
      eps: epsFacts.length ? [epsTag] : [],
    },
  };
}

const at = (s: Point[], end: string) => s.find((p) => p.end === end)?.val;

/** Find the instant value closest to (within 10 days of) a fiscal year end. */
function near(s: Point[], end: string): number | undefined {
  let best: Point | undefined;
  for (const p of s) if (Math.abs(days(p.end, end)) <= 10 && (!best || Math.abs(days(p.end, end)) < Math.abs(days(best.end, end)))) best = p;
  return best?.val;
}

export type PriceLookup = {
  current: number | null;
  /** Close of the month containing the given date, split-adjusted. */
  closeAt: (isoDate: string) => number | null;
  source: string;
};

export function evaluateRules(fin: StockFinancials, prices: PriceLookup | null): Rule[] {
  const R = STOCK_RULES;
  const rules: Rule[] = [];
  const fyEnds = fin.netIncome.map((p) => p.end);

  // 1) 5-year average ROE
  {
    const ends = fyEnds.slice(-R.roeYears);
    const roes: { y: string; roe: number }[] = [];
    let negEq = false;
    for (const end of ends) {
      const ni = at(fin.netIncome, end);
      const eq = near(fin.equity, end);
      const idx = fyEnds.indexOf(end);
      const prevEq = idx > 0 ? near(fin.equity, fyEnds[idx - 1]) : undefined;
      if (ni == null || eq == null) continue;
      const avg = prevEq != null ? (eq + prevEq) / 2 : eq;
      if (avg <= 0) {
        negEq = true;
        continue;
      }
      roes.push({ y: yr(end), roe: ni / avg });
    }
    if (roes.length >= 3) {
      const avg = roes.reduce((s, r) => s + r.roe, 0) / roes.length;
      rules.push({
        id: "roe",
        label: `${R.roeYears}-year average ROE ≥ ${R.minAvgRoePct}%`,
        pass: avg * 100 >= R.minAvgRoePct,
        value: fmtPct(avg),
        detail: roes.map((r) => `${r.y}: ${fmtPct(r.roe)}`).join(", ") + (negEq ? " (years with negative equity skipped)" : ""),
      });
    } else {
      rules.push({
        id: "roe",
        label: `${R.roeYears}-year average ROE ≥ ${R.minAvgRoePct}%`,
        pass: negEq ? false : null,
        value: negEq ? "negative equity" : "n/a",
        detail: negEq ? "Shareholders' equity is negative, so ROE is not meaningful; counted as a fail." : "Fewer than 3 years of net income and equity in 10-K data.",
      });
    }
  }

  // 2) Free cash flow positive in >= 80% of years
  {
    const ends = fin.ocf.map((p) => p.end).slice(-R.fcfMaxYears);
    const capexMissing = fin.capex.length === 0;
    const years = ends.map((end) => {
      const o = at(fin.ocf, end)!;
      const c = at(fin.capex, end) ?? 0;
      return { y: yr(end), fcf: o - c };
    });
    if (years.length >= 3) {
      const share = years.filter((y) => y.fcf > 0).length / years.length;
      rules.push({
        id: "fcf",
        label: `Free cash flow positive in ≥ ${R.minFcfPositiveShare * 100}% of years`,
        pass: share >= R.minFcfPositiveShare,
        value: `${years.filter((y) => y.fcf > 0).length}/${years.length} years`,
        detail:
          `Operating cash flow minus capex, ${years[0].y}–${years[years.length - 1].y}.` +
          (capexMissing ? " Capex not reported in XBRL, so operating cash flow was used alone." : ""),
      });
    } else rules.push({ id: "fcf", label: `Free cash flow positive in ≥ ${R.minFcfPositiveShare * 100}% of years`, pass: null, value: "n/a", detail: "Fewer than 3 years of cash-flow data." });
  }

  // 3) Net margin (latest fiscal year)
  {
    const end = [...fyEnds].reverse().find((e) => at(fin.revenue, e) != null);
    if (end) {
      const m = at(fin.netIncome, end)! / at(fin.revenue, end)!;
      rules.push({ id: "margin", label: `Net margin ≥ ${R.minNetMarginPct}%`, pass: m * 100 >= R.minNetMarginPct, value: fmtPct(m), detail: `Fiscal year ending ${end}.` });
    } else rules.push({ id: "margin", label: `Net margin ≥ ${R.minNetMarginPct}%`, pass: null, value: "n/a", detail: "No matching revenue figure in 10-K data." });
  }

  // 4) Retained earnings > 50% of equity
  {
    const end = fin.equity.length ? fin.equity[fin.equity.length - 1].end : null;
    const reVal = end ? near(fin.retained, end) : undefined;
    const eq = end ? at(fin.equity, end) : undefined;
    if (end && reVal != null && eq != null && eq > 0) {
      const r = reVal / eq;
      rules.push({ id: "retained", label: `Retained earnings > ${R.minRetainedToEquity * 100}% of equity`, pass: r > R.minRetainedToEquity, value: fmtPct(r), detail: `As of ${end}.` });
    } else if (eq != null && eq <= 0) {
      rules.push({ id: "retained", label: `Retained earnings > ${R.minRetainedToEquity * 100}% of equity`, pass: false, value: "negative equity", detail: "Equity is negative; counted as a fail." });
    } else rules.push({ id: "retained", label: `Retained earnings > ${R.minRetainedToEquity * 100}% of equity`, pass: null, value: "n/a", detail: "Retained earnings not reported in 10-K data." });
  }

  // 5) EPS growth >= 7%/yr over up to 10 years
  {
    const eps = fin.eps;
    if (eps.length >= 4) {
      const last = eps[eps.length - 1];
      const cutoff = Date.parse(last.end) - R.epsMaxYears * 365.25 * DAY - 30 * DAY;
      const first = eps.find((p) => Date.parse(p.end) >= cutoff)!;
      const n = days(first.end, last.end) / 365.25;
      if (first.val > 0 && last.val > 0 && n >= 3) {
        const cagr = Math.pow(last.val / first.val, 1 / n) - 1;
        rules.push({
          id: "eps",
          label: `EPS growth ≥ ${R.minEpsCagrPct}%/yr`,
          pass: cagr * 100 >= R.minEpsCagrPct,
          value: `${fmtPct(cagr)}/yr`,
          detail:
            `Split-adjusted EPS $${first.val.toFixed(2)} (${yr(first.end)}) → $${last.val.toFixed(2)} (${yr(last.end)}), ${n.toFixed(1)} years.` +
            (fin.splitsDetected.length ? ` Split adjustment applied (factor ${fin.splitsDetected.join(", ")}).` : ""),
        });
      } else
        rules.push({
          id: "eps",
          label: `EPS growth ≥ ${R.minEpsCagrPct}%/yr`,
          pass: false,
          value: "negative EPS",
          detail: `EPS was ≤ 0 at the start or end (${yr(first.end)}: ${first.val.toFixed(2)}, ${yr(last.end)}: ${last.val.toFixed(2)}), so steady growth can't be shown.`,
        });
    } else rules.push({ id: "eps", label: `EPS growth ≥ ${R.minEpsCagrPct}%/yr`, pass: null, value: "n/a", detail: "Fewer than 4 years of annual EPS." });
  }

  // 6) P/E below own 5-year median (soft valuation signal)
  {
    const label = `Valuation: P/E below its own ${R.peMedianYears}-year median`;
    const eps = fin.eps;
    if (!prices || prices.current == null) {
      rules.push({ id: "pe", label, pass: null, value: "n/a", detail: "No share-price history available, so P/E can't be computed.", soft: true });
    } else if (!eps.length || eps[eps.length - 1].val <= 0) {
      rules.push({ id: "pe", label, pass: null, value: "n/a", detail: "Latest EPS is not positive, so P/E is not meaningful.", soft: true });
    } else {
      const latest = eps[eps.length - 1];
      const cur = prices.current / latest.val;
      const hist: { y: string; pe: number }[] = [];
      for (const p of eps.slice(-R.peMedianYears)) {
        const px = prices.closeAt(p.end);
        if (px != null && p.val > 0) hist.push({ y: yr(p.end), pe: px / p.val });
      }
      if (hist.length >= 3) {
        const med = median(hist.map((h) => h.pe));
        rules.push({
          id: "pe",
          label,
          pass: cur < med,
          value: `${cur.toFixed(1)} vs ${med.toFixed(1)}`,
          detail: `Current P/E uses latest 10-K EPS ($${latest.val.toFixed(2)}). Year-end P/Es: ${hist.map((h) => `${h.y}: ${h.pe.toFixed(1)}`).join(", ")}. Prices from ${prices.source}.`,
          soft: true,
        });
      } else rules.push({ id: "pe", label, pass: null, value: `${cur.toFixed(1)} now`, detail: "Not enough year-end prices to build a 5-year median.", soft: true });
    }
  }

  return rules;
}
