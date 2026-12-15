/** Plain-English company overview: sector (from the SEC SIC code) and a short description (Wikipedia). */
import { cached } from "./cache";
import { submissions } from "./sec";

export type CompanyProfile = {
  sector: string | null;
  industry: string | null; // SEC SIC description, cleaned up
  sic: string | null;
  exchanges: string[];
  website: string | null;
  summary: string | null;
  summarySource: { label: string; url: string } | null;
};

/** Map a 4-digit SIC code to a familiar sector name. */
export function sectorFromSic(sicRaw: string | number | null | undefined): string | null {
  const sic = Number(sicRaw);
  if (!Number.isFinite(sic) || sic <= 0) return null;
  const inR = (a: number, b: number) => sic >= a && sic <= b;
  if (inR(3570, 3579) || inR(3670, 3679) || inR(7370, 7379) || sic === 3661 || sic === 3663 || sic === 3669 || sic === 3577 || sic === 3825) return "Technology";
  if (inR(2830, 2836) || inR(3841, 3851) || inR(8000, 8099) || sic === 5122 || sic === 8731) return "Healthcare";
  if (inR(6000, 6399) || inR(6700, 6799) || inR(6400, 6411)) return "Financials";
  if (inR(6500, 6553) || sic === 6798) return "Real estate";
  if (inR(1300, 1399) || inR(2900, 2999) || sic === 4922 || sic === 4923) return "Energy";
  if (inR(4900, 4991)) return "Utilities";
  if (inR(4800, 4899) || inR(2710, 2741) || inR(7810, 7841)) return "Communication services";
  if (inR(3710, 3716) || sic === 3751 || inR(5500, 5599)) return "Consumer: autos";
  if (inR(5200, 5999) || inR(7000, 7099) || inR(5810, 5813) || sic === 2300 || inR(3940, 3949) || inR(7900, 7999)) return "Consumer discretionary";
  if (inR(2000, 2099) || inR(2100, 2199) || sic === 2844 || inR(5400, 5499) || sic === 5141) return "Consumer staples";
  if (inR(3720, 3729) || inR(3760, 3769) || sic === 3812) return "Industrials: aerospace & defense";
  if (inR(1000, 1499) || inR(2600, 2699) || inR(2800, 2829) || inR(2840, 2899) || inR(3300, 3399)) return "Materials";
  if (inR(1500, 1799) || inR(3400, 3569) || inR(3580, 3669) || inR(3700, 3799) || inR(4000, 4799) || inR(8700, 8748)) return "Industrials";
  if (inR(7000, 8999)) return "Services";
  if (inR(2000, 3999)) return "Manufacturing";
  return null;
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\bAnd\b/g, "and").replace(/\bOf\b/g, "of");

const UA = "TokenGrade/1.0 (hackathon research tool; odusanyaseyi73@gmail.com)";

async function wikiJson(url: string): Promise<any> {
  const res = await fetch(url, { headers: { "User-Agent": UA, accept: "application/json" }, next: { revalidate: 86400 } } as RequestInit);
  if (!res.ok) return null;
  return res.json();
}

const COMPANY_WORDS = /\b(company|corporation|conglomerate|manufacturer|maker|retailer|bank|firm|provider|developer|operator|platform|business|holding|semiconductor|airline|insurer|producer)\b/i;

/** Two-sentence description of the company from Wikipedia, if a matching company article is found. */
/** First n sentences, without breaking on abbreviations like "Inc." or "U.S.". */
export function firstSentences(text: string, n: number): string {
  const re = /(?<!\b(?:Inc|Corp|Co|Ltd|Jr|Sr|St|Mr|Mrs|Dr|No|vs|U\.S|U\.K|N\.V|S\.A|plc))[.!?](?=\s+["'(]?[A-Z0-9])/g;
  let count = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (++count === n) return text.slice(0, m.index + 1).trim();
  }
  return text.trim();
}

const BAD_TITLE = /(initial public offering|\bIPO\b|stock|share price|list of|history of|acquisition|merger|lawsuit|controversy|\(disambiguation\))/i;

async function trySummary(title: string, name: string): Promise<{ text: string; url: string } | null> {
  if (BAD_TITLE.test(title)) return null;
  const sum = await wikiJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`);
  const extract: string = sum?.extract ?? "";
  if (!extract || sum?.type === "disambiguation") return null;
  const firstWord = name.split(/\s+/)[0].toLowerCase();
  if (!extract.toLowerCase().includes(firstWord) || !COMPANY_WORDS.test(extract)) return null;
  // the article should be ABOUT the company: its first sentence should start with the name
  const lead = extract.slice(0, 80).toLowerCase();
  if (!lead.includes(firstWord)) return null;
  return { text: firstSentences(extract, 2), url: sum?.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}` };
}

/** Two-sentence description of the company from its own Wikipedia article. */
export async function wikiSummary(name: string, ticker: string): Promise<{ text: string; url: string } | null> {
  // 1) the article titled exactly like the company (e.g. "SpaceX", "Apple Inc.")
  for (const t of [name, `${name} Inc.`, `${name} Corporation`]) {
    const r = await trySummary(t, name);
    if (r) return r;
  }
  // 2) search, skipping articles about IPOs, stock, lists, etc.
  const q = encodeURIComponent(`${name} company`);
  const search = await wikiJson(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${q}&srlimit=5&format=json&origin=*`);
  for (const h of (search?.query?.search ?? []) as any[]) {
    const r = await trySummary(String(h.title), name);
    if (r) return r;
  }
  void ticker;
  return null;
}

export async function companyProfile(cik: number | null, name: string, ticker: string): Promise<CompanyProfile> {
  return cached(`profile:${cik ?? ticker}`, 24 * 3600_000, async () => {
    const [sub, wiki] = await Promise.all([cik ? submissions(cik).catch(() => null) : Promise.resolve(null), wikiSummary(name, ticker).catch(() => null)]);
    const sic = sub?.sic ? String(sub.sic) : null;
    const industry = sub?.sicDescription ? titleCase(String(sub.sicDescription)) : null;
    const website = typeof sub?.website === "string" && sub.website ? sub.website : null;
    return {
      sector: sectorFromSic(sic),
      industry,
      sic,
      exchanges: Array.isArray(sub?.exchanges) ? sub.exchanges.filter(Boolean) : [],
      website,
      summary: wiki?.text ?? null,
      summarySource: wiki ? { label: "Wikipedia", url: wiki.url } : null,
    };
  });
}

export { shortIssuer } from "./format";
