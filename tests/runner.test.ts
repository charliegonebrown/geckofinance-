import { test } from "node:test";
import assert from "node:assert/strict";
import { runBacktest } from "../src/lib/backtestRunner";

const DAY = 86_400;
const NOW = 1_780_000_000;

test("in-browser/script backtest runner produces bucketed results (demo universe)", async () => {
  // 30 tokens: half die after ~60 days, half keep rising
  const tokens = Array.from({ length: 30 }, (_, k) => ({ addr: `Tok${k}`, pool: `Pool${k}`, dies: k % 2 === 0 }));
  const calls: string[] = [];
  const get = async (path: string, params: Record<string, any> = {}) => {
    calls.push(path);
    if (path === "/onchain/networks/solana/pools") {
      if (params.page > 1) return { data: [], included: [] };
      return {
        data: tokens.map((t) => ({
          attributes: { address: t.pool, pool_created_at: new Date((NOW - 300 * DAY) * 1000).toISOString(), reserve_in_usd: "100000" },
          relationships: { base_token: { data: { id: `solana_${t.addr}` } } },
        })),
        included: tokens.map((t) => ({ id: `solana_${t.addr}`, attributes: { address: t.addr, symbol: t.addr } })),
      };
    }
    if (path.startsWith("/onchain/networks/solana/tokens/multi/")) {
      return { data: path.split("/").pop()!.split(",").map((a) => ({ attributes: { address: a, normalized_total_supply: "1000000" } })) };
    }
    const m = path.match(/pools\/(Pool\d+)\/ohlcv\/day/);
    if (m) {
      if (params.before_timestamp) return { data: { attributes: { ohlcv_list: [] } } };
      const t = tokens.find((x) => x.pool === m[1])!;
      const list: number[][] = [];
      for (let d = 280; d >= 0; d--) {
        const ts = NOW - d * DAY;
        const age = 280 - d;
        if (t.dies && age > 150) continue; // stops trading
        const price = t.dies ? 1 - age / 200 : 1 + age / 100;
        list.push([ts, price, price, price, price, 5000]);
      }
      return { data: { attributes: { ohlcv_list: list } } };
    }
    throw new Error(`unexpected ${path}`);
  };
  const progress: number[] = [];
  const r = await runBacktest({ get, plan: "demo", pages: 2, now: NOW, onProgress: (_m, f) => progress.push(f) });
  assert.equal(r.status, "ok");
  assert.equal(r.universe.pools, 30);
  assert.ok(r.observations > 100);
  const total = r.buckets.reduce((s, b) => s + b.n, 0);
  assert.equal(total, r.observations);
  assert.ok(r.buckets.some((b) => (b.diedPct90 ?? 0) > 0), "dead tokens are counted");
  assert.ok(progress.at(-1)! > 0.99);
  assert.ok(!calls.includes("/onchain/pools/megafilter"), "demo plan never calls the Pro-only megafilter");
});
