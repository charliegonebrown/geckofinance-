import { test, before } from "node:test";
import assert from "node:assert/strict";
import { parseRss, headlineTone, mentions, toneSummary } from "../src/lib/news";
import { dailyReturns, pearson, linkWord } from "../src/lib/correlation";

const RSS = `<?xml version="1.0"?><rss><channel>
<item><title><![CDATA[Bitcoin surges past $150K as ETF inflows jump]]></title><link>https://cointelegraph.com/news/a</link><pubDate>Tue, 15 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[<p>BTC rallies</p>]]></description><category>Bitcoin</category></item>
<item><title>Solana DEX hacked, $20M drained</title><link>https://cointelegraph.com/news/b</link><pubDate>Tue, 15 Dec 2026 09:00:00 GMT</pubDate><description>Attack on a SOL protocol</description></item>
<item><title>Fed minutes due Wednesday</title><link>https://cointelegraph.com/news/c</link><pubDate>Tue, 15 Dec 2026 08:00:00 GMT</pubDate><description>Macro</description></item>
</channel></rss>`;

test("RSS parsing, headline tone and coin matching", () => {
  const items = parseRss(RSS, "Cointelegraph");
  assert.equal(items.length, 3);
  assert.equal(items[0].title, "Bitcoin surges past $150K as ETF inflows jump");
  assert.equal(items[0].tone, "positive");
  assert.equal(items[1].tone, "negative");
  assert.equal(items[2].tone, "neutral");
  assert.equal(items[0].publishedAt, "2026-12-15T10:00:00.000Z");
  assert.ok(mentions(`${items[1].title} ${items[1].description}`, "Solana", "SOL"));
  assert.ok(!mentions(items[2].title, "Solana", "SOL"));
  assert.ok(!mentions("Absolutely solid week", "XRP", "SOL"), "symbol must be a whole word");
  assert.equal(headlineTone("Ether price drops after exploit"), "negative");
  assert.equal(toneSummary(items.slice(0, 1)).label, "Mostly positive");
});

test("correlation of daily returns", () => {
  const day = 86_400_000;
  const a: [number, number][] = [];
  const b: [number, number][] = [];
  const c: [number, number][] = [];
  let pa = 100, pb = 50, pc = 10;
  for (let i = 0; i < 90; i++) {
    const shock = Math.sin(i * 1.7) * 0.03;
    pa *= 1 + shock;
    pb *= 1 + shock * 1.5;
    pc *= 1 + Math.cos(i * 2.9) * 0.02;
    a.push([i * day, pa]);
    b.push([i * day, pb]);
    c.push([i * day, pc]);
  }
  const ra = dailyReturns(a), rb = dailyReturns(b), rc = dailyReturns(c);
  assert.ok(pearson(ra, rb).r! > 0.99);
  assert.ok(Math.abs(pearson(ra, rc).r!) < 0.4);
  assert.equal(linkWord(0.9), "moves almost together");
  assert.equal(linkWord(null), "not enough data");
});

before(() => {
  process.env.COINGECKO_API_KEY = "k";
  process.env.COINGECKO_PLAN = "demo";
  globalThis.fetch = (async (input: any) => {
    const u = new URL(String(input));
    const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } });
    if (u.pathname.endsWith("/coins/markets")) {
      return json([
        { id: "bitcoin", symbol: "btc", name: "Bitcoin", current_price: 150000, price_change_percentage_24h_in_currency: 2, price_change_percentage_7d_in_currency: 5, market_cap: 3e12, market_cap_rank: 1 },
        { id: "tether", symbol: "usdt", name: "Tether", current_price: 1, market_cap: 2e11, market_cap_rank: 3 },
        { id: "wrapped-bitcoin", symbol: "wbtc", name: "Wrapped Bitcoin", current_price: 150000, market_cap: 1e10, market_cap_rank: 12 },
        { id: "solana", symbol: "sol", name: "Solana", current_price: 300, price_change_percentage_24h_in_currency: -4, market_cap: 1.5e11, market_cap_rank: 5 },
      ]);
    }
    if (u.pathname.includes("/market_chart")) {
      const prices = Array.from({ length: 91 }, (_, i) => [Date.UTC(2026, 8, 1) + i * 86_400_000, 100 * (1 + Math.sin(i) * 0.05)]);
      return json({ prices });
    }
    if (u.pathname.endsWith("/coins/solana")) return json({ id: "solana", sentiment_votes_up_percentage: 71.4 });
    if (u.host === "cointelegraph.com") return new Response(RSS, { status: 200 });
    if (u.host === "www.coindesk.com") return new Response("<rss></rss>", { status: 200 });
    if (u.host === "api.alternative.me") return json({ data: [{ value: "72", value_classification: "Greed", timestamp: "1765756800" }, { value: "60", value_classification: "Greed", timestamp: "1765670400" }] });
    return new Response("{}", { status: 404 });
  }) as typeof fetch;
});

test("top coins skip stablecoins and wrapped copies; mood + news on the free plan", async () => {
  const m = await import("../src/lib/markets");
  const coins = await m.topCoins(10);
  assert.deepEqual(coins.map((c) => c.symbol), ["BTC", "SOL"]);
  const mood = await m.coinMood("solana", "Solana", "SOL");
  assert.equal(mood.votesUpPct, 71.4);
  assert.equal(mood.news.length, 1);
  assert.equal(mood.news[0].tone, "negative");
  assert.match(mood.newsSource, /not CoinGecko/);
  const fng = await m.fearGreed();
  assert.equal(fng?.value, 72);
  const links = await m.coinLinks(coins);
  const sol = links.links.find((l) => l.id === "solana")!;
  assert.ok(sol.withBtc && sol.withBtc.r! > 0.99);
});
