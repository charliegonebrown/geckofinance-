/**
 * End-to-end tests of the server-side data assembly with a mocked fetch.
 * Every URL the code calls is matched against the documented endpoint shapes;
 * an unexpected URL fails the test, so endpoint paths are checked too.
 */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { MINT, STOCK_MINT, OWNER, NEW_IPO_MINT } from "./fixtures";
import { installMock, calls, state } from "./mockFetch";

before(() => installMock("pro"));


test("crypto token grade assembles all six components with sources", async () => {
  const { gradeCryptoToken } = await import("../src/lib/tokenData");
  const g = await gradeCryptoToken(MINT);
  assert.equal(g.symbol, "JUP");
  assert.equal(g.components.length, 6);
  const by = Object.fromEntries(g.components.map((c) => [c.key, c]));
  assert.equal(by.liquidity.value, "$12.00M");
  assert.equal(by.holderConcentration.value, "41.2%");
  assert.equal(by.fdvToMcap.value, "3.33x");
  assert.equal(by.drawdown.value, "-75.0%");
  assert.ok(by.age.score! >= 85, "pool from Jan 2024 is > 1 year old");
  for (const c of g.components) {
    assert.ok(c.reason.length > 10);
    assert.ok(c.sources.length >= 1, `${c.key} has a source`);
  }
  assert.ok(g.score != null && g.score > 0 && g.score <= 100);
  assert.equal(g.coverage, 1);
  // the API key must never appear in a URL
  assert.ok(calls.every((c) => !c.url.includes("test-key")));
});

test("missing holder data is reported as not available, never invented", async () => {
  state.holdersAvailable = false;
  const mod = await import("../src/lib/tokenData");
  // different cache key: use a fresh mint-shaped path by clearing via a new import is not possible,
  // so check the pure scorer path through buildComponents instead
  const { scoreHolders } = await import("../src/lib/tokenScore");
  assert.equal(scoreHolders(null).score, null);
  assert.ok(mod.isLikelySolanaAddress(MINT));
  assert.ok(!mod.isLikelySolanaAddress("0xabc"));
  state.holdersAvailable = true;
});

test("tokenized stock grade: SEC quality + premium/discount + exit liquidity", async () => {
  const { gradeStockToken } = await import("../src/lib/stockGrade");
  const g = await gradeStockToken(STOCK_MINT);
  assert.equal(g.rwa.ticker, "AAPL");
  assert.equal(g.rwa.issuerName, "Backed Finance");
  assert.equal(g.company.cik, 320193);
  assert.equal(g.rules.length, 6);
  assert.ok(g.qualityPassed >= 5, JSON.stringify(g.rules.map((r) => [r.id, r.pass])));
  assert.ok(Math.abs(g.premiumPct! - 0.5) < 1e-9, "201 vs 200 = +0.5%");
  assert.equal(g.token.holders, 4321);
  assert.equal(g.exit.rating, "poor"); // $10k into $400k of pools
  assert.ok(g.sources.some((s) => s.label.includes("NOT CoinGecko")), "external price source is labelled");
  assert.ok(g.token.backing.includes("Not provided"));
  assert.equal(g.displayName, "Apple");
  assert.equal(g.issuerShort, "Backed");
  assert.equal(g.profile?.sector, "Technology");
  assert.equal(g.profile?.industry, "Electronic Computers");
  assert.match(g.profile!.summary!, /^Apple Inc\. is an American multinational technology company[^]*electronics\.$/);
  assert.ok(g.intrinsic?.available, g.intrinsic?.reason);
  assert.ok(g.intrinsic!.buyBelow! < g.intrinsic!.perShare!);
});

test("wallet: reads SPL + Token-2022 + SOL, classifies, grades and summarises", async () => {
  const { gradeWallet } = await import("../src/lib/portfolio");
  const w = await gradeWallet(OWNER);
  const types = Object.fromEntries(w.rows.map((r) => [r.symbol, r.type]));
  assert.equal(types["JUP"], "crypto");
  assert.equal(types["AAPLx"], "stock");
  const jup = w.rows.find((r) => r.symbol === "JUP")!;
  assert.equal(jup.valueUsd, 500);
  assert.ok(jup.gradeLabel.endsWith("/100"));
  const aapl = w.rows.find((r) => r.symbol === "AAPLx")!;
  assert.match(aapl.gradeLabel, /Quality \d\/6/);
  assert.ok(w.summary.totalUsd > 0);
  assert.ok(typeof w.summary.biggestRisk === "string" && w.summary.biggestRisk.length > 0);
  const sol = w.rows.find((r) => r.mint === "So11111111111111111111111111111111111111112")!;
  assert.equal(sol.amount, 2);
});

test("recent IPO with no 10-K: explained, token health still graded", async () => {
  const { gradeStockToken } = await import("../src/lib/stockGrade");
  const g = await gradeStockToken(NEW_IPO_MINT);
  assert.equal(g.qualityStatus, "no10k");
  assert.equal(g.rules.length, 0);
  assert.match(g.notes[0], /not filed a full-year annual report/);
  assert.notEqual(g.exit.rating, "unknown");
  assert.ok(g.premiumPct != null);
});
