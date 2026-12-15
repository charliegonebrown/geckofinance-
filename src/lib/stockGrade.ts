/** Tokenized-stock grade: company quality from SEC EDGAR + token health from CoinGecko. */
import { cached } from "./cache";
import { companyFacts, companyFactsUrl, lookupCik } from "./sec";
import { extractFinancials, evaluateRules, intrinsicValue, type IntrinsicValue, type Rule, type StockFinancials } from "./secRules";
import { companyProfile, shortIssuer, type CompanyProfile } from "./companyProfile";
import { extractBuffett, evaluateBuffett, latestBalance, type BuffettInputs } from "./buffett";
import { sharePrices, toPriceLookup } from "./prices";
import { tokenMarkets, rwaByMint, type RwaToken } from "./rwa";
import { exitChecks, premiumPct, type ExitCheck } from "./slippage";
import type { GradeColor, Source } from "./tokenScore";
import { usd } from "./tokenScore";

export type StockGrade = {
  kind: "stock";
  mint: string;
  rwa: RwaToken;
  company: { name: string | null; cik: number | null; secUrl: string | null };
  /** Clean display name (CoinGecko's name for the underlying stock, e.g. "Micron Technology"). */
  displayName: string;
  issuerShort: string | null;
  profile: CompanyProfile | null;
  /** Discounted-cash-flow intrinsic value with margin of safety. Informational, not scored. */
  intrinsic: IntrinsicValue | null;
  rules: Rule[];
  /** Buffett's rules of thumb (separate checklist, not part of the backtested 6/6). */
  buffett: Rule[];
  buffettPassed: number;
  buffettAvailable: number;
  /** ok = rules scored; no10k = SEC-registered but no full-year 10-K yet (e.g. recent IPO); ifrs = files 20-F/IFRS; noCik = not in SEC list */
  qualityStatus: "ok" | "no10k" | "ifrs" | "noCik";
  qualityPassed: number;
  qualityAvailable: number;
  score: number | null; // passed/6 scaled to 0-100, for portfolio summaries
  color: GradeColor;
  token: {
    priceUsd: number | null;
    liquidityUsd: number | null;
    volume24hUsd: number | null;
    holders: number | null;
    issuer: string | null;
    backing: string;
  };
  share: { price: number | null; time: string | null; source: string | null };
  premiumPct: number | null;
  exit: { checks: ExitCheck[]; rating: ExitCheck["rating"] };
  flags: string[];
  sources: Source[];
  notes: string[];
  fetchedAt: string;
};

type FinResult = { fin: StockFinancials | null; ifrs: boolean; buffett: BuffettInputs | null };

async function financialsForCik(cik: number): Promise<FinResult> {
  return cached(`fin:${cik}`, 24 * 3600_000, async () => {
    const cf = await companyFacts(cik);
    if (!cf) return { fin: null, ifrs: false, buffett: null };
    return { fin: extractFinancials(cf), ifrs: !!cf?.facts?.["ifrs-full"], buffett: extractBuffett(cf) };
  });
}

export function stockColor(passed: number, available: number): GradeColor {
  if (available === 0) return "gray";
  if (passed >= 5) return "green";
  if (passed >= 3) return "amber";
  return "red";
}

export async function gradeStockToken(mint: string, rwaHint?: RwaToken): Promise<StockGrade> {
  const rwa = rwaHint ?? (await rwaByMint()).get(mint);
  if (!rwa) throw new Error("This mint is not in CoinGecko's tokenized-stock list.");
  const notes: string[] = [];

  const [entry, markets, prices] = await Promise.all([
    lookupCik(rwa.ticker).catch(() => null),
    tokenMarkets([mint], true),
    sharePrices(rwa.ticker).catch(() => null),
  ]);
  const m = markets.get(mint) ?? { priceUsd: null, liquidityUsd: null, volume24hUsd: null, holders: null, priceSource: "" };

  const profileP = companyProfile(entry?.cik ?? null, rwa.rwaName, rwa.ticker).catch(() => null);
  let rules: Rule[] = [];
  let intrinsic: IntrinsicValue | null = null;
  let buffett: Rule[] = [];
  let qualityStatus: StockGrade["qualityStatus"] = "noCik";
  if (entry) {
    const r = await financialsForCik(entry.cik).catch(() => ({ fin: null, ifrs: false, buffett: null }) as FinResult);
    if (r.fin && r.fin.netIncome.length) {
      rules = evaluateRules(r.fin, toPriceLookup(prices));
      if (r.buffett) {
        buffett = evaluateBuffett(r.buffett, r.fin);
        intrinsic = intrinsicValue(r.fin, prices?.current ?? null, latestBalance(r.buffett, r.fin));
      } else intrinsic = intrinsicValue(r.fin, prices?.current ?? null);
      qualityStatus = "ok";
    } else if (r.ifrs) {
      qualityStatus = "ifrs";
      notes.push(`${entry.title} reports under IFRS (20-F), not US-GAAP 10-Ks, so the six quality rules can't be scored from SEC data.`);
    } else {
      qualityStatus = "no10k";
      notes.push(
        `${entry.title} is registered with the SEC but has not filed a full-year annual report (10-K) yet, which usually means a recent IPO. All six quality rules need 10-K data, so company quality will appear after its first 10-K. Token health below is still graded.`,
      );
    }
  } else {
    notes.push(`Ticker ${rwa.ticker} was not found in SEC's company_tickers.json (it may be an ETF, a foreign listing, or a non-US company), so quality rules can't be scored.`);
  }
  const profile = await profileP;
  const qualityPassed = rules.filter((r) => r.pass === true).length;
  const qualityAvailable = rules.filter((r) => r.pass !== null).length;

  const prem = premiumPct(m.priceUsd, prices?.current ?? null);
  const exit = exitChecks(m.liquidityUsd);

  const flags: string[] = [];
  if (prem != null && Math.abs(prem) >= 2) flags.push(`Token trades at a ${prem > 0 ? "premium" : "discount"} of ${Math.abs(prem).toFixed(1)}% to the share`);
  if (exit.rating === "poor") flags.push("Thin on-chain liquidity: a $10k sale moves the price a lot");
  if (exit.rating === "unknown") flags.push("No on-chain liquidity data");
  if (rules.length && qualityPassed <= 2) flags.push("Weak company fundamentals");

  const sources: Source[] = [
    { label: "Tokenized stock list", endpoint: "GET /rwas/markets?asset_type=stock", field: "[].id, symbol", value: rwa.rwaId },
    { label: "Token mint + issuer", endpoint: `GET /rwas/${rwa.rwaId}?tokens=true`, field: "tokens[].platforms.solana, tokens[].issuer_details", value: `${rwa.mint.slice(0, 6)}…, ${rwa.issuerName ?? "n/a"}` },
    { label: "Token price", endpoint: `GET /onchain/networks/solana/tokens/multi/{mints}`, field: "data[].attributes.price_usd", value: usd(m.priceUsd) },
    { label: "Pool liquidity", endpoint: `GET /onchain/networks/solana/tokens/multi/{mints}`, field: "data[].attributes.total_reserve_in_usd", value: usd(m.liquidityUsd) },
    { label: "24h volume", endpoint: `GET /onchain/networks/solana/tokens/multi/{mints}`, field: "data[].attributes.volume_usd.h24", value: usd(m.volume24hUsd) },
    { label: "Holders", endpoint: `GET /onchain/networks/solana/tokens/${mint}/info`, field: "data.attributes.holders.count", value: m.holders != null ? String(m.holders) : "n/a" },
  ];
  if (entry) sources.push({ label: "Company financials (SEC EDGAR)", endpoint: companyFactsUrl(entry.cik), field: "facts.us-gaap.* (10-K, FY)", value: `CIK ${entry.cik}` });
  if (entry && profile?.industry)
    sources.push({ label: "Industry / sector (SEC EDGAR)", endpoint: `https://data.sec.gov/submissions/CIK${String(entry.cik).padStart(10, "0")}.json`, field: "sic, sicDescription", value: `${profile.sic} · ${profile.industry}` });
  if (profile?.summarySource) sources.push({ label: "Company description (NOT CoinGecko)", endpoint: profile.summarySource.url, field: "Wikipedia page summary", value: "first 2 sentences" });
  if (prices) sources.push({ label: "Underlying share price (NOT CoinGecko)", endpoint: prices.sourceUrl, field: "close", value: usd(prices.current) });
  else notes.push("Underlying share price was unavailable, so premium/discount and the P/E rule can't be computed.");
  notes.push("CoinGecko's RWA endpoints give the tokenized price but no reference price for the underlying share, so the share price comes from a public quote source (labelled). Outside US market hours the comparison uses the last close.");

  return {
    kind: "stock",
    mint,
    rwa,
    displayName: rwa.rwaName,
    issuerShort: shortIssuer(rwa.issuerName),
    profile,
    intrinsic,
    company: { name: entry?.title ?? null, cik: entry?.cik ?? null, secUrl: entry ? `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${entry.cik}` : null },
    rules,
    buffett,
    buffettPassed: buffett.filter((r) => r.pass === true).length,
    buffettAvailable: buffett.filter((r) => r.pass !== null).length,
    qualityStatus,
    qualityPassed,
    qualityAvailable,
    score: rules.length ? Math.round((qualityPassed / 6) * 100) : null,
    color: stockColor(qualityPassed, qualityAvailable),
    token: {
      priceUsd: m.priceUsd,
      liquidityUsd: m.liquidityUsd,
      volume24hUsd: m.volume24hUsd,
      holders: m.holders,
      issuer: rwa.issuerName,
      backing: "Not provided by CoinGecko's API; check the issuer's documentation.",
    },
    share: { price: prices?.current ?? null, time: prices?.currentTime ?? null, source: prices?.source ?? null },
    premiumPct: prem,
    exit,
    flags,
    sources,
    notes,
    fetchedAt: new Date().toISOString(),
  };
}
