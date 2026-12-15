/** RSS parsing and a simple headline-tone score. Pure; no network. */

export type NewsItem = { title: string; url: string; source: string; publishedAt: string | null; tone: "positive" | "negative" | "neutral"; image?: string | null };

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();

function tag(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decode(m[1]) : null;
}

export function parseRss(xml: string, source: string): (NewsItem & { description: string; categories: string[] })[] {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  return items
    .map((b) => {
      const title = tag(b, "title") ?? "";
      const url = tag(b, "link") ?? "";
      const pub = tag(b, "pubDate");
      const t = pub ? Date.parse(pub) : NaN;
      const categories = [...b.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)].map((m) => decode(m[1]));
      return { title, url, source, publishedAt: Number.isFinite(t) ? new Date(t).toISOString() : null, tone: headlineTone(title), description: tag(b, "description") ?? "", categories };
    })
    .filter((x) => x.title && /^https?:\/\//.test(x.url));
}

const POS = /\b(surge[sd]?|soar(s|ed)?|rall(y|ies|ied)|jump(s|ed)?|gain(s|ed)?|climb(s|ed)?|record high|all-time high|ath|bull(ish)?|approv(e|es|ed|al)|adopt(s|ed|ion)|partner(s|ship)?|launch(es|ed)?|upgrade[sd]?|inflows?|breakout|rebound(s|ed)?|recover(s|ed|y)?|boost(s|ed)?|wins?|tops?|beats?)\b/i;
const NEG = /\b(plunge[sd]?|crash(es|ed)?|drop(s|ped)?|fall(s|en)?|fell|slump(s|ed)?|tumble[sd]?|sink(s)?|sank|bear(ish)?|hack(s|ed)?|exploit(s|ed)?|lawsuit|sue[sd]?|ban(s|ned)?|fraud|scam|liquidat(ion|ions|ed)|outflows?|sell-?off|dump(s|ed)?|warn(s|ing)?|fear(s)?|probe|investigation|delist(s|ed|ing)?|losses|lose[s]?|risk(s)?|decline[sd]?|down)\b/i;

/** Very rough tone of a headline from keywords. Labelled as such in the UI. */
export function headlineTone(title: string): NewsItem["tone"] {
  const p = POS.test(title);
  const n = NEG.test(title);
  if (p && !n) return "positive";
  if (n && !p) return "negative";
  return "neutral";
}

export function toneSummary(items: { tone: NewsItem["tone"] }[]): { positive: number; negative: number; neutral: number; label: string } {
  const c = { positive: 0, negative: 0, neutral: 0 };
  for (const i of items) c[i.tone]++;
  const label = items.length === 0 ? "No recent headlines" : c.positive > c.negative * 1.5 ? "Mostly positive" : c.negative > c.positive * 1.5 ? "Mostly negative" : "Mixed";
  return { ...c, label };
}

/** Does an article mention this coin? Matches the name, or the symbol as a whole word / $SYMBOL. */
export function mentions(text: string, name: string, symbol: string): boolean {
  const t = text.toLowerCase();
  if (name.length >= 3 && t.includes(name.toLowerCase())) return true;
  const sym = symbol.toUpperCase();
  if (sym.length < 3) return false;
  return new RegExp(`(^|[^A-Za-z0-9])\\$?${sym}([^A-Za-z0-9]|$)`).test(text);
}
