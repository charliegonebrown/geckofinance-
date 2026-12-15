/** Mocked fetch for CoinGecko, SEC, Yahoo and Solana RPC, shaped like the documented responses. */
import assert from "node:assert/strict";
import { MINT, STOCK_MINT, NEW_IPO_MINT, tokenResponse, infoResponse, poolsResponse, coinResponse, makeCompanyFacts } from "./fixtures";

export const calls: { url: string; headers: Record<string, string> }[] = [];
export const state = { holdersAvailable: true };

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

export function installMock(plan: "pro" | "demo" = "pro") {
  process.env.COINGECKO_PLAN = plan;
  const cgHost = plan === "pro" ? "pro-api.coingecko.com" : "api.coingecko.com";
  const cgHeader = plan === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";
  const multiMax = plan === "pro" ? 50 : 30;
  process.env.COINGECKO_API_KEY = "test-key";
  process.env.SOLANA_RPC_URL = "https://rpc.test";
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = typeof input === "string" ? input : input.toString();
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({ url, headers });
    const u = new URL(url);
    const p = u.pathname.replace("/api/v3", "");

    if (u.host === "rpc.test") {
      const body = JSON.parse(init.body);
      if (body.method === "getBalance") return respond({ jsonrpc: "2.0", id: 1, result: { value: 2_000_000_000 } });
      const program = body.params[1].programId;
      const accounts =
        program === "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
          ? [{ account: { data: { parsed: { info: { mint: MINT, tokenAmount: { uiAmountString: "1000", decimals: 6 } } } } } }]
          : [{ account: { data: { parsed: { info: { mint: STOCK_MINT, tokenAmount: { uiAmountString: "3", decimals: 8 } } } } } }];
      return respond({ jsonrpc: "2.0", id: 1, result: { value: accounts } });
    }
    if (u.host === cgHost) {
      assert.equal(headers[cgHeader], "test-key", `CoinGecko key must be sent as the ${cgHeader} header`);
      if (p === `/onchain/networks/solana/tokens/${MINT}`) return respond(tokenResponse());
      if (p === `/onchain/networks/solana/tokens/${MINT}/info`) return respond(infoResponse(MINT, state.holdersAvailable));
      if (p === `/onchain/networks/solana/tokens/${MINT}/pools`) return respond(poolsResponse());
      if (p === `/onchain/networks/solana/tokens/${MINT}/top_holders`) {
        assert.equal(plan, "pro", "top_holders is Pro-only and must not be called on Demo");
        return respond({ data: { attributes: { holders: [] } } });
      }
      if (p === `/coins/jupiter-exchange-solana`) return respond(coinResponse());
      if (p.startsWith(`/onchain/networks/solana/tokens/multi/`)) {
        const addrs = p.split("/").pop()!.split(",");
        assert.ok(addrs.length <= multiMax, `multi endpoint takes at most ${multiMax} addresses on ${plan}`);
        return respond({
          data: addrs
            .filter((a) => a === MINT || a === STOCK_MINT || a === NEW_IPO_MINT || a === "So11111111111111111111111111111111111111112")
            .map((a) => ({
              attributes: {
                address: a,
                name: a === MINT ? "Jupiter" : a === STOCK_MINT ? "Apple xStock" : "Wrapped SOL",
                symbol: a === MINT ? "JUP" : a === STOCK_MINT ? "AAPLx" : "SOL",
                price_usd: a === MINT ? "0.5" : a === STOCK_MINT ? "201" : "150",
                total_reserve_in_usd: a === STOCK_MINT ? "400000" : "50000000",
                volume_usd: { h24: "123456" },
              },
            })),
        });
      }
      if (p === `/onchain/networks/solana/tokens/${NEW_IPO_MINT}/info`) return respond({ data: { attributes: { holders: { count: 99 } } } });
      if (p === `/onchain/networks/solana/tokens/${STOCK_MINT}/info`) return respond({ data: { attributes: { holders: { count: 4321 } } } });
      if (p === "/simple/price") {
        const ids = (u.searchParams.get("ids") ?? "").split(",");
        return respond(Object.fromEntries(ids.filter((id) => id === "microsoft-xstock").map((id) => [id, { usd: 487.5, usd_24h_vol: 12345 }])));
      }
      if (p === "/rwas/markets") {
        assert.equal(u.searchParams.get("asset_type"), "stock");
        return respond([
          { id: "apple", symbol: "aapl", name: "Apple", asset_type: "stock", image: "https://x/apple.png", tokenized_market_data: {} },
          { id: "spacex", symbol: "spcx", name: "SpaceX", asset_type: "stock", image: "https://x/spacex.png", tokenized_market_data: {} },
        ]);
      }
      if (p === "/rwas/spacex") {
        return respond({ id: "spacex", symbol: "spcx", name: "SpaceX", tokens: [{ id: "spacex-bp", symbol: "spcx", name: "SpaceX (Backpack)", platforms: { solana: NEW_IPO_MINT }, issuer_details: { id: "bp", name: "Backpack Securities" } }] });
      }
      if (p === "/rwas/apple") {
        assert.equal(u.searchParams.get("tokens"), "true");
        return respond({
          id: "apple",
          symbol: "aapl",
          name: "Apple",
          asset_type: "stock",
          tokens: [
            { id: "apple-xstock", symbol: "aaplx", name: "Apple xStock", platforms: { solana: STOCK_MINT }, issuer_details: { id: "backed", name: "Backed Finance" } },
            { id: "apple-eth", symbol: "aaplon", name: "Apple (ETH)", platforms: { ethereum: "0xabc" }, issuer_details: { id: "x", name: "X" } },
          ],
        });
      }
      // wSOL and anything else unknown in this fixture
      if (p.includes("So11111111111111111111111111111111111111112")) return respond({ errors: [{ status: "404" }] }, 404);
      return respond({ error: `unexpected ${p}` }, 500);
    }
    if (u.host === "www.sec.gov" && p === "/files/company_tickers.json") {
      assert.match(headers["User-Agent"], /^TokenGrade .+@/, "SEC requests need a descriptive User-Agent");
      return respond({ "0": { cik_str: 320193, ticker: "AAPL", title: "Apple Inc." }, "1": { cik_str: 1181412, ticker: "SPCX", title: "Space Exploration Technologies Corp" } });
    }
    if (u.host === "data.sec.gov" && p.startsWith("/submissions/")) {
      return respond(p.includes("320193") ? { name: "Apple Inc.", sic: "3571", sicDescription: "ELECTRONIC COMPUTERS", exchanges: ["Nasdaq"], website: "" } : { name: "Space Exploration Technologies Corp", sic: "3760", sicDescription: "GUIDED MISSILES & SPACE VEHICLES & PARTS", exchanges: ["Nasdaq"] });
    }
    if (u.host === "en.wikipedia.org" && p === "/w/api.php") return respond({ query: { search: [{ title: "Apple Inc." }] } });
    if (u.host === "en.wikipedia.org" && p.startsWith("/api/rest_v1/page/summary/")) {
      return respond({ type: "standard", extract: "Apple Inc. is an American multinational technology company headquartered in Cupertino, California. It designs consumer electronics. Third sentence.", content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Apple_Inc." } } });
    }
    if (u.host === "data.sec.gov" && p === "/api/xbrl/companyfacts/CIK0001181412.json") {
      return respond({ cik: 1181412, entityName: "Space Exploration Technologies Corp", facts: { dei: { EntityCommonStockSharesOutstanding: { units: { shares: [] } } } } });
    }
    if (u.host === "data.sec.gov" && p === "/api/xbrl/companyfacts/CIK0000320193.json") {
      assert.match(headers["User-Agent"], /^TokenGrade/);
      return respond(makeCompanyFacts({ strong: true }));
    }
    if (u.host === "query1.finance.yahoo.com") {
      const ts: number[] = [];
      const close: number[] = [];
      for (let y = 2015; y <= 2026; y++) for (let m = 0; m < 12; m++) {
        ts.push(Date.UTC(y, m, 1) / 1000);
        close.push(100 + (y - 2015) * 10);
      }
      return respond({ chart: { result: [{ meta: { regularMarketPrice: 200, regularMarketTime: 1765756800 }, timestamp: ts, indicators: { quote: [{ close }] } }] } });
    }
    return respond({ error: `unmocked ${url}` }, 500);
  }) as typeof fetch;
}
