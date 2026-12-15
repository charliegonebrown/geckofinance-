/** Same flows on the free Demo plan: demo host + header, 30-address batches, no Pro-only endpoints. */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { MINT, STOCK_MINT, OWNER } from "./fixtures";
import { installMock, calls } from "./mockFetch";

before(() => installMock("demo"));

test("demo plan: crypto grade uses api.coingecko.com with the demo header", async () => {
  const { gradeCryptoToken } = await import("../src/lib/tokenData");
  const g = await gradeCryptoToken(MINT);
  assert.equal(g.components.length, 6);
  assert.ok(calls.every((c) => !c.url.includes("pro-api.coingecko.com")));
  assert.ok(calls.some((c) => c.url.startsWith("https://api.coingecko.com/api/v3/onchain/")));
});

test("demo plan: stock grade and wallet still work", async () => {
  const { gradeStockToken } = await import("../src/lib/stockGrade");
  const s = await gradeStockToken(STOCK_MINT);
  assert.equal(s.rules.length, 6);
  const { gradeWallet, MAX_GRADED_CRYPTO } = await import("../src/lib/portfolio");
  assert.equal(MAX_GRADED_CRYPTO, 4);
  const w = await gradeWallet(OWNER);
  assert.ok(w.rows.find((r) => r.type === "stock"));
  assert.ok(calls.every((c) => !c.url.includes("/top_holders") && !c.url.includes("megafilter")));
});
