/** Top crypto coins: prices, market mood, news, and how they move together. */
import { cg, cgMaybe, num, IS_DEMO } from "./coingecko";
import { cached, mapLimit } from "./cache";
import { parseRss, mentions, toneSummary, headlineTone, type NewsItem } from "./news";
import { dailyReturns, pearson, linkWord } from "./correlation";

export type TopCoin = {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  price: number | null;
  change24h: number | null;
  change7d: number | null;
  marketCap: number | null;
  rank: number | null;
  spark: number[]; // last 7 days, ~42 points
};

const STABLES = new Set(["usdt", "usdc", "dai", "usde", "usds", "fdusd", "tusd", "pyusd", "usd1", "busd", "susde", "usdtb", "rlusd"]);
const WRAPPED = /^(wrapped|staked|lido|bridged|wbtc|weth|steth|wsteth|cbbtc|weeth|jitosol|msol)/i;

/** Coins always shown in Markets, even if they drop out of the top by market cap. */
export const PINNED_COINS = ["bitcoin", "ethereum", "solana", "hyperliquid", "jupiter-exchange-solana"];

/** Top coins by market cap, skipping stablecoins and wrapped/staked copies (they just mirror another coin). Pinned coins are always included. */
export async function topCoins(n = 10): Promise<TopCoin[]> {
  const q = { vs_currency: "usd", price_change_percentage: "24h,7d", sparkline: true };
  const r = (await cg<any[]>("/coins/markets", { ...q, order: "market_cap_desc", per_page: 100, page: 1 }, 300)) ?? [];
  const top = r
    .filter((c) => !STABLES.has(String(c.symbol).toLowerCase()) && !WRAPPED.test(String(c.id)) && !WRAPPED.test(String(c.name)))
    .slice(0, n);
  const missing = PINNED_COINS.filter((id) => !top.some((c) => c.id === id));
  if (missing.length) {
    const extra = (await cgMaybe<any[]>("/coins/markets", { ...q, ids: missing.join(",") }, 300)) ?? [];
    top.push(...extra.filter((c) => missing.includes(c.id) && !top.some((t) => t.id === c.id)));
  }
  top.sort((a, b) => (num(a.market_cap_rank) ?? 1e9) - (num(b.market_cap_rank) ?? 1e9));
  return top
    .map((c) => ({
      id: c.id,
      symbol: String(c.symbol).toUpperCase(),
      name: c.name,
      image: c.image ?? null,
      price: num(c.current_price),
      change24h: num(c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h),
      change7d: num(c.price_change_percentage_7d_in_currency),
      marketCap: num(c.market_cap),
      rank: num(c.market_cap_rank),
      spark: downsample((c.sparkline_in_7d?.price ?? []) as number[], 42),
    }));
}

function downsample(xs: number[], n: number): number[] {
  const clean = xs.filter((x) => Number.isFinite(x));
  if (clean.length <= n) return clean;
  const step = clean.length / n;
  return Array.from({ length: n }, (_, i) => clean[Math.floor(i * step)]).concat(clean[clean.length - 1]);
}

export type FearGreed = { value: number; label: string; history: { date: string; value: number }[]; source: string };

/** Crypto Fear & Greed Index from alternative.me (free, not CoinGecko; labelled in the UI). */
export async function fearGreed(): Promise<FearGreed | null> {
  return cached("fng", 30 * 60_000, async () => {
    const res = await fetch("https://api.alternative.me/fng/?limit=30", { next: { revalidate: 1800 } } as RequestInit).catch(() => null);
    if (!res?.ok) return null;
    const j = await res.json().catch(() => null);
    const d: any[] = j?.data ?? [];
    if (!d.length) return null;
    return {
      value: Number(d[0].value),
      label: String(d[0].value_classification),
      history: d.map((x) => ({ date: new Date(Number(x.timestamp) * 1000).toISOString().slice(0, 10), value: Number(x.value) })).reverse(),
      source: "alternative.me Crypto Fear & Greed Index (not CoinGecko)",
    };
  });
}

export type Link = { id: string; symbol: string; r: number | null; word: string };
export type CoinLinks = { id: string; symbol: string; withBtc: Link | null; closest: Link[]; mostIndependent: Link | null };

/** 90-day daily-return correlations between the top coins (one market_chart call per coin, cached 6h). */
export async function coinLinks(coins: TopCoin[]): Promise<{ links: CoinLinks[]; days: number }> {
  return cached(`links:${coins.map((c) => c.id).join(",")}`, 6 * 3600_000, async () => {
    const series = await mapLimit(coins, IS_DEMO ? 1 : 4, async (c) => {
      const r = await cgMaybe<any>(`/coins/${c.id}/market_chart`, { vs_currency: "usd", days: 90, interval: "daily" }, 6 * 3600);
      return dailyReturns((r?.prices ?? []) as [number, number][]);
    });
    const links: CoinLinks[] = coins.map((c, i) => {
      const others: Link[] = coins
        .map((o, j) => {
          if (j === i) return null;
          const { r } = pearson(series[i], series[j]);
          return { id: o.id, symbol: o.symbol, r, word: linkWord(r) };
        })
        .filter((x): x is Link => !!x);
      const sorted = others.filter((o) => o.r != null).sort((a, b) => b.r! - a.r!);
      return {
        id: c.id,
        symbol: c.symbol,
        withBtc: others.find((o) => o.id === "bitcoin") ?? null,
        closest: sorted.slice(0, 3),
        mostIndependent: sorted.at(-1) ?? null,
      };
    });
    return { links, days: 90 };
  });
}

const FEEDS = [
  { url: "https://cointelegraph.com/rss", source: "Cointelegraph" },
  { url: "https://www.coindesk.com/arc/outboundfeeds/rss/?outputType=xml", source: "CoinDesk" },
];

async function rssAll(): Promise<ReturnType<typeof parseRss>> {
  return cached("rss:all", 10 * 60_000, async () => {
    const lists = await Promise.all(
      FEEDS.map(async (f) => {
        try {
          const res = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 (GeckoFinance news reader)", accept: "application/rss+xml, application/xml, text/xml" }, next: { revalidate: 600 } } as RequestInit);
          if (!res.ok) return [];
          return parseRss(await res.text(), f.source);
        } catch {
          return [];
        }
      }),
    );
    return lists.flat().sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  });
}

export type CoinMood = {
  id: string;
  votesUpPct: number | null;
  news: NewsItem[];
  newsSource: string;
  tone: ReturnType<typeof toneSummary>;
};

/** Community sentiment votes (CoinGecko) + recent headlines for one coin. */
export async function coinMood(id: string, name: string, symbol: string): Promise<CoinMood> {
  return cached(`mood:${id}`, 10 * 60_000, async () => {
    const coinP = cgMaybe<any>(`/coins/${id}`, { localization: false, tickers: false, market_data: false, community_data: false, developer_data: false, sparkline: false }, 1800);
    let news: NewsItem[] = [];
    let newsSource = "";
    if (!IS_DEMO) {
      const r = await cgMaybe<any[]>("/news", { coin_id: id, per_page: 10, type: "news" }, 600);
      if (Array.isArray(r) && r.length) {
        news = r.map((a) => ({ title: String(a.title), url: String(a.url), source: String(a.source_name ?? ""), publishedAt: a.posted_at ?? null, tone: headlineTone(String(a.title)), image: a.image ?? null }));
        newsSource = "CoinGecko News API";
      }
    }
    if (!news.length) {
      const all = await rssAll();
      news = all
        .filter((a) => mentions(`${a.title} ${a.description} ${a.categories.join(" ")}`, name, symbol))
        .slice(0, 10)
        .map(({ title, url, source, publishedAt, tone }) => ({ title, url, source, publishedAt, tone }));
      newsSource = "Cointelegraph & CoinDesk RSS (not CoinGecko)";
    }
    const coin = await coinP;
    return { id, votesUpPct: num(coin?.sentiment_votes_up_percentage), news, newsSource, tone: toneSummary(news) };
  });
}
