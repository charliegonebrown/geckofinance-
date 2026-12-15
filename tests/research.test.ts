import { test, before } from "node:test";
import assert from "node:assert/strict";
import { installMock } from "./mockFetch";
import { manualBusinessChecks, manualEdgeChecks } from "../src/lib/manual";
import { dcf } from "../src/lib/dcf";

before(() => installMock("pro"));

test("ticker search finds by ticker and by name", async () => {
  const { searchTickers } = await import("../src/lib/research");
  assert.equal((await searchTickers("aapl"))[0].ticker, "AAPL");
  assert.equal((await searchTickers("space"))[0].ticker, "SPCX");
});

test("research: full checks + editable valuation defaults for an established company", async () => {
  const { researchCompany } = await import("../src/lib/research");
  const r = (await researchCompany("aapl"))!;
  assert.equal(r.status, "ok");
  assert.equal(r.rules.length, 6);
  assert.equal(r.edge.length, 11);
  assert.ok(r.valuation!.fcfStart! > 0 && r.valuation!.shares! > 0);
  assert.equal(r.history.length, 10);
  assert.equal(r.history.at(-1)!.year, "2025");
});

test("research: recent IPO is explained, unknown ticker returns null", async () => {
  const { researchCompany } = await import("../src/lib/research");
  const r = (await researchCompany("SPCX"))!;
  assert.equal(r.status, "no10k");
  assert.match(r.note!, /hasn't filed a full-year annual report/);
  assert.equal(await researchCompany("ZZZZZ"), null);
});

test("manual entry: one-year checks", () => {
  const i = {
    revenue: 1000e6, grossProfit: 600e6, sga: 100e6, depreciation: 30e6, operatingIncome: 300e6, interest: 10e6, netIncome: 220e6,
    equity: 1000e6, retainedEarnings: 700e6, totalLiabilities: 500e6, cash: 400e6, longTermDebt: 200e6, operatingCashFlow: 300e6, capex: 40e6,
    shares: 100e6, price: 50, epsNow: 2.2, epsPast: 1, epsYears: 10,
  };
  const biz = Object.fromEntries(manualBusinessChecks(i).map((r) => [r.id, r]));
  assert.equal(biz.roe.pass, true);
  assert.equal(biz.fcf.pass, true);
  assert.equal(biz.eps.pass, true); // 8.2%/yr
  assert.equal(biz.pe.pass, null);
  const edge = Object.fromEntries(manualEdgeChecks(i).map((r) => [r.id, r]));
  for (const k of ["b-gross", "b-sga", "b-rnd", "b-dep", "b-int", "b-net", "b-ltd", "b-de", "b-cash", "b-capex"]) assert.equal(edge[k].pass, true, k);
  assert.equal(edge["b-eps"].pass, null);
  const blank = manualBusinessChecks({});
  assert.ok(blank.every((r) => r.pass === null));
});

test("dcf guards bad inputs", () => {
  const base = { fcfStart: 100, growth: 0.05, highGrowthYears: 5, years: 10, discountRate: 0.1, terminalGrowth: 0.03, shares: 10, cash: 0, debt: 0, marginOfSafety: 0.3 };
  assert.equal(dcf(base).ok, true);
  assert.equal(dcf({ ...base, discountRate: 0.02 }).ok, false);
  assert.equal(dcf({ ...base, fcfStart: -5 }).ok, false);
  assert.equal(dcf({ ...base, shares: 0 }).ok, false);
  assert.ok(dcf({ ...base, cash: 100 }).perShare! - dcf(base).perShare! === 10);
});

test("token price falls back to CoinGecko's coin price when no Solana pool price exists", async () => {
  const { tokenMarkets } = await import("../src/lib/rwa");
  const mint = "MSFTxNoPoolMintForTestsAAAAAAAAAAAAAAAAAAA";
  const m = await tokenMarkets([mint], false, new Map([[mint, "microsoft-xstock"]]));
  assert.equal(m.get(mint)?.priceUsd, 487.5);
  assert.match(m.get(mint)!.priceSource, /simple\/price/);
});

test("stock index builds in time-limited chunks and reports progress", async () => {
  const { buildPartial } = await import("../src/lib/rwa");
  const partial = await buildPartial(undefined, undefined, Date.now() - 1); // deadline already passed
  assert.equal(partial.complete, false);
  assert.equal(partial.checked, 0);
  assert.ok(partial.total >= 2);
  const full = await buildPartial();
  assert.equal(full.complete, true);
  assert.equal(full.checked, full.total);
  assert.ok(full.tokens.some((t) => t.ticker === "AAPL"));
});
