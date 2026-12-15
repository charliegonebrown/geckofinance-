import { test } from "node:test";
import assert from "node:assert/strict";
import { intrinsicValue, extractFinancials } from "../src/lib/secRules";
import { sectorFromSic } from "../src/lib/companyProfile";
import { shortIssuer } from "../src/lib/format";
import { makeCompanyFacts } from "./fixtures";
import { DCF } from "../src/lib/config";

function withShares(cf: any, shares: number) {
  const years = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
  cf.facts["us-gaap"].WeightedAverageNumberOfDilutedSharesOutstanding = {
    units: { shares: years.map((y) => ({ start: `${y}-01-01`, end: `${y}-12-31`, val: shares, accn: `acc-${y + 1}`, fy: y, fp: "FY", form: "10-K", filed: `${y + 1}-02-15` })) },
  };
  return cf;
}

test("DCF matches a hand calculation and applies the margin of safety", () => {
  const fin = extractFinancials(withShares(makeCompanyFacts({ strong: true }), 100e6));
  const iv = intrinsicValue(fin, 50);
  assert.ok(iv.available, iv.reason);
  // recompute independently
  const fcf = fin.ocf.slice(-3).map((p) => p.val - fin.capex.find((c) => c.end === p.end)!.val);
  let cf = fcf.reduce((a, b) => a + b, 0) / 3;
  const g = iv.inputs.growth!;
  let pv = 0;
  for (let y = 1; y <= 10; y++) {
    const r = y <= 5 ? g : g + ((DCF.terminalGrowth - g) * (y - 5)) / 5;
    cf *= 1 + r;
    pv += cf / 1.1 ** y;
  }
  pv += (cf * 1.03) / (0.1 - 0.03) / 1.1 ** 10;
  assert.ok(Math.abs(iv.perShare! - pv / 100e6) < 1e-6);
  assert.ok(Math.abs(iv.buyBelow! - iv.perShare! * 0.7) < 1e-9);
  assert.ok(g <= DCF.maxGrowth);
});

test("verdicts and unavailable cases", () => {
  const fin = extractFinancials(withShares(makeCompanyFacts({ strong: true }), 100e6));
  const iv = intrinsicValue(fin, null);
  assert.equal(intrinsicValue(fin, iv.buyBelow! * 0.9).verdict, "below-buy");
  assert.equal(intrinsicValue(fin, iv.perShare! * 0.9).verdict, "below-value");
  assert.equal(intrinsicValue(fin, iv.perShare! * 1.2).verdict, "above-value");
  const cf = makeCompanyFacts({ strong: true }) as any;
  delete cf.facts["us-gaap"].WeightedAverageNumberOfDilutedSharesOutstanding;
  const noShares = intrinsicValue(extractFinancials(cf), 10);
  assert.equal(noShares.available, false);
  assert.match(noShares.reason!, /share count/);
});

test("sector mapping and issuer names", () => {
  assert.equal(sectorFromSic("3571"), "Technology");
  assert.equal(sectorFromSic("3674"), "Technology");
  assert.equal(sectorFromSic("2834"), "Healthcare");
  assert.equal(sectorFromSic("6022"), "Financials");
  assert.equal(sectorFromSic("3711"), "Consumer: autos");
  assert.equal(sectorFromSic("3760"), "Industrials: aerospace & defense");
  assert.equal(sectorFromSic(null), null);
  assert.equal(shortIssuer("Backpack Securities"), "Backpack");
  assert.equal(shortIssuer("xStocks"), "xStocks");
});

test("sentence splitting keeps abbreviations", async () => {
  const { firstSentences } = await import("../src/lib/companyProfile");
  assert.equal(firstSentences("Apple Inc. is a U.S. company. It makes phones. Third.", 2), "Apple Inc. is a U.S. company. It makes phones.");
  assert.equal(firstSentences("One sentence only", 2), "One sentence only");
});

test("Buffett checklist: strong company passes, weak company fails the right rules", async () => {
  const { extractBuffett, evaluateBuffett, latestBalance } = await import("../src/lib/buffett");
  const strongCf = makeCompanyFacts({ strong: true });
  const strong = evaluateBuffett(extractBuffett(strongCf), extractFinancials(strongCf));
  assert.equal(strong.length, 11);
  const failed = strong.filter((r) => r.pass !== true).map((r) => `${r.id}:${r.value}:${r.detail}`);
  assert.deepEqual(failed, []);
  const byId = Object.fromEntries(strong.map((r) => [r.id, r]));
  assert.equal(byId["b-gross"].value, "60.0%");
  assert.equal(byId["b-ltd"].value, "2.0 yrs");

  const weakCf = makeCompanyFacts({ strong: false });
  const weak = Object.fromEntries(evaluateBuffett(extractBuffett(weakCf), extractFinancials(weakCf)).map((r) => [r.id, r]));
  for (const id of ["b-gross", "b-sga", "b-int", "b-net", "b-eps", "b-ltd", "b-de"]) assert.equal(weak[id].pass, false, id);

  const bal = latestBalance(extractBuffett(strongCf), extractFinancials(strongCf));
  assert.ok(bal.cash! > 0 && bal.totalDebt! > 0);
});

test("intrinsic value adds cash and subtracts debt", () => {
  const fin = extractFinancials(withShares(makeCompanyFacts({ strong: true }), 100e6));
  const plain = intrinsicValue(fin, 50);
  const adj = intrinsicValue(fin, 50, { cash: 3e9, totalDebt: 1e9, asOf: "2025-12-31" });
  assert.ok(Math.abs(adj.perShare! - plain.perShare! - 2e9 / 100e6) < 1e-6);
  assert.equal(adj.inputs.cash, 3e9);
});
