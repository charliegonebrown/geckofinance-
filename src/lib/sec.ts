/** SEC EDGAR access: server-side only, descriptive User-Agent, max 10 requests/second, cached. */
import { cached, makeSpacer } from "./cache";

const UA = () => process.env.SEC_USER_AGENT || "TokenGrade odusanyaseyi73@gmail.com";
const secSpacer = makeSpacer(110); // < 10 req/s

async function secFetch(url: string): Promise<any> {
  await secSpacer();
  const res = await fetch(url, {
    headers: { "User-Agent": UA(), "Accept-Encoding": "gzip, deflate", Accept: "application/json" },
    // companyfacts files can be several MB, above the Next data-cache limit, so we cache in memory instead.
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`SEC ${res.status} for ${url}`);
  return res.json();
}

export type TickerEntry = { cik: number; ticker: string; title: string };

export function normalizeTicker(t: string): string {
  return t.trim().toUpperCase().replace(/\./g, "-").replace(/\s+/g, "");
}

export async function tickerMap(): Promise<Map<string, TickerEntry>> {
  return cached("sec:tickers", 24 * 3600_000, async () => {
    const j = await secFetch("https://www.sec.gov/files/company_tickers.json");
    const m = new Map<string, TickerEntry>();
    for (const v of Object.values<any>(j ?? {})) {
      m.set(normalizeTicker(String(v.ticker)), { cik: Number(v.cik_str), ticker: String(v.ticker), title: String(v.title) });
    }
    return m;
  });
}

export async function lookupCik(ticker: string): Promise<TickerEntry | null> {
  const m = await tickerMap();
  return m.get(normalizeTicker(ticker)) ?? null;
}

export const cik10 = (cik: number) => String(cik).padStart(10, "0");

export function companyFactsUrl(cik: number) {
  return `https://data.sec.gov/api/xbrl/companyfacts/CIK${cik10(cik)}.json`;
}

/** Raw companyfacts JSON (large). Prefer caching derived results instead of this. */
export async function companyFacts(cik: number): Promise<any> {
  return secFetch(companyFactsUrl(cik));
}

/** Company metadata (name, SIC industry code, exchanges, website) from the submissions API. */
export async function submissions(cik: number): Promise<any> {
  return cached(`sec:sub:${cik}`, 24 * 3600_000, () => secFetch(`https://data.sec.gov/submissions/CIK${cik10(cik)}.json`));
}
