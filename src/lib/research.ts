/**
 * Company research for any US company that files with the SEC (thousands of tickers, not
 * just tokenized ones): the 6 business checks, the 11 lasting-edge checks, a company
 * overview, 10 years of key figures, and editable valuation inputs.
 */
import { cached } from "./cache";
import { companyFacts, lookupCik, tickerMap } from "./sec";
import { extractFinancials, evaluateRules, intrinsicValue, type IntrinsicValue, type Rule, type StockFinancials, type Point } from "./secRules";
import { extractBuffett, evaluateBuffett, latestBalance, type BuffettInputs } from "./buffett";
import { companyProfile, type CompanyProfile } from "./companyProfile";
import { sharePrices, toPriceLookup } from "./prices";
import { DCF } from "./config";

/** "MICROSOFT CORP" -> "Microsoft", "Coca-Cola Co" -> "Coca-Cola" (for matching the Wikipedia article). */
export function cleanName(title: string): string {
  let t = title.replace(/[,.]/g, " ").replace(/\b(Inc|Corp|Corporation|Co|Company|Ltd|Plc|Holdings?|Group|Class [A-C]|\/[A-Z]+\/?)\b/gi, "").replace(/\s+/g, " ").trim();
  if (t === t.toUpperCase()) t = t.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
  return t || title;
}

export type FinResult = { fin: StockFinancials | null; ifrs: boolean; buffett: BuffettInputs | null };

export async function financialsForCik(cik: number): Promise<FinResult> {
  return cached(`fin:${cik}`, 24 * 3600_000, async () => {
    const cf = await companyFacts(cik);
    if (!cf) return { fin: null, ifrs: false, buffett: null };
    return { fin: extractFinancials(cf), ifrs: !!cf?.facts?.["ifrs-full"], buffett: extractBuffett(cf) };
  });
}

export type TickerHit = { ticker: string; name: string; cik: number };

/** Ticker/name search over SEC's company_tickers.json. */
export async function searchTickers(q: string, limit = 8): Promise<TickerHit[]> {
  const query = q.trim().toLowerCase();
  if (!query) return [];
  const m = await tickerMap();
  const exact: TickerHit[] = [];
  const starts: TickerHit[] = [];
  const nameHits: TickerHit[] = [];
  for (const e of m.values()) {
    const t = e.ticker.toLowerCase();
    const n = e.title.toLowerCase();
    const hit = { ticker: e.ticker, name: e.title, cik: e.cik };
    if (t === query) exact.push(hit);
    else if (t.startsWith(query)) starts.push(hit);
    else if (n.includes(query)) nameHits.push(hit);
    if (exact.length + starts.length >= limit * 3 && nameHits.length >= limit) break;
  }
  starts.sort((a, b) => a.ticker.length - b.ticker.length);
  nameHits.sort((a, b) => a.name.toLowerCase().indexOf(query) - b.name.toLowerCase().indexOf(query) || a.name.length - b.name.length);
  const seen = new Set<number>();
  return [...exact, ...starts, ...nameHits].filter((h) => (seen.has(h.cik) ? false : (seen.add(h.cik), true))).slice(0, limit);
}

export type YearRow = { year: string; revenue: number | null; netIncome: number | null; fcf: number | null; eps: number | null };

export type ValuationDefaults = {
  fcfStart: number | null;
  fcfYears: string[];
  growth: number;
  growthSource: string;
  highGrowthYears: number;
  years: number;
  discountRate: number;
  terminalGrowth: number;
  marginOfSafety: number;
  shares: number | null;
  cash: number | null;
  debt: number | null;
  price: number | null;
  priceSource: string | null;
};

export type Research = {
  ticker: string;
  name: string;
  cik: number;
  profile: CompanyProfile | null;
  status: "ok" | "no10k" | "ifrs";
  note: string | null;
  rules: Rule[];
  edge: Rule[];
  intrinsic: IntrinsicValue | null;
  valuation: ValuationDefaults | null;
  history: YearRow[];
  sources: { label: string; url: string }[];
  fetchedAt: string;
};

const at = (s: Point[], end: string) => s.find((p) => p.end === end)?.val ?? null;

export async function researchCompany(tickerInput: string): Promise<Research | null> {
  const entry = await lookupCik(tickerInput);
  if (!entry) return null;
  return cached(`research:${entry.cik}`, 30 * 60_000, async () => {
    const [r, prices, profile] = await Promise.all([
      financialsForCik(entry.cik).catch(() => ({ fin: null, ifrs: false, buffett: null }) as FinResult),
      sharePrices(entry.ticker).catch(() => null),
      companyProfile(entry.cik, cleanName(entry.title), entry.ticker).catch(() => null),
    ]);
    const sources = [
      { label: "SEC EDGAR companyfacts (10-K figures)", url: `https://data.sec.gov/api/xbrl/companyfacts/CIK${String(entry.cik).padStart(10, "0")}.json` },
      { label: "SEC EDGAR filings", url: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${entry.cik}` },
    ];
    if (prices) sources.push({ label: `Share price: ${prices.source}`, url: prices.sourceUrl });
    if (profile?.summarySource) sources.push({ label: "Company description: Wikipedia", url: profile.summarySource.url });

    const base = { ticker: entry.ticker, name: entry.title, cik: entry.cik, profile, sources, fetchedAt: new Date().toISOString() };
    if (!r.fin || !r.fin.netIncome.length) {
      return {
        ...base,
        status: r.ifrs ? "ifrs" : "no10k",
        note: r.ifrs
          ? "This company reports under IFRS (form 20-F), not US-GAAP 10-Ks, so the checks can't be read automatically. Use “Enter numbers yourself” with figures from its annual report."
          : "This company hasn't filed a full-year annual report (10-K) yet, usually because it listed recently. Use “Enter numbers yourself” if you have its figures.",
        rules: [],
        edge: [],
        intrinsic: null,
        valuation: null,
        history: [],
      } satisfies Research;
    }
    const fin = r.fin;
    const balance = r.buffett ? latestBalance(r.buffett, fin) : null;
    const intrinsic = intrinsicValue(fin, prices?.current ?? null, balance);
    const ends = fin.netIncome.map((p) => p.end).slice(-10);
    const history: YearRow[] = ends.map((e) => {
      const o = at(fin.ocf, e);
      const c = at(fin.capex, e);
      return { year: e.slice(0, 4), revenue: at(fin.revenue, e), netIncome: at(fin.netIncome, e), fcf: o == null ? null : o - (c ?? 0), eps: at(fin.eps, e) };
    });
    return {
      ...base,
      status: "ok",
      note: null,
      rules: evaluateRules(fin, toPriceLookup(prices)),
      edge: r.buffett ? evaluateBuffett(r.buffett, fin) : [],
      intrinsic,
      valuation: {
        fcfStart: intrinsic.inputs.fcfStart,
        fcfYears: intrinsic.inputs.fcfYears,
        growth: intrinsic.inputs.growth ?? DCF.fallbackGrowth,
        growthSource: intrinsic.inputs.growthSource || "default rate",
        highGrowthYears: DCF.highGrowthYears,
        years: DCF.years,
        discountRate: DCF.discountRate,
        terminalGrowth: DCF.terminalGrowth,
        marginOfSafety: DCF.marginOfSafety,
        shares: intrinsic.inputs.shares,
        cash: balance?.cash ?? null,
        debt: balance?.totalDebt ?? null,
        price: prices?.current ?? null,
        priceSource: prices?.source ?? null,
      },
      history,
    } satisfies Research;
  });
}
