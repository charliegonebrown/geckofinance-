import { test } from "node:test";
import assert from "node:assert/strict";
import { annualDuration, splitAdjustedEps, extractFinancials, evaluateRules, type Fact } from "../src/lib/secRules";
import { makeCompanyFacts } from "./fixtures";

test("annualDuration keeps full-year 10-K values and latest filing per period", () => {
  const facts: Fact[] = [
    { start: "2022-01-01", end: "2022-12-31", val: 10, accn: "a", form: "10-K", filed: "2023-02-01" },
    { start: "2022-01-01", end: "2022-12-31", val: 11, accn: "b", form: "10-K", filed: "2024-02-01" }, // restated
    { start: "2022-10-01", end: "2022-12-31", val: 3, accn: "a", form: "10-K", filed: "2023-02-01" }, // quarter: ignored
    { start: "2023-01-01", end: "2023-12-31", val: 12, accn: "q", form: "10-Q", filed: "2024-01-01" }, // 10-Q: ignored
  ];
  const s = annualDuration(facts);
  assert.equal(s.length, 1);
  assert.equal(s[0].val, 11);
});

test("EPS is split-adjusted using overlapping periods", () => {
  // 4:1 split reported in the 2024 10-K; older filing only on the pre-split basis
  const f = (end: string, val: number, accn: string, filed: string): Fact => ({ start: `${end.slice(0, 4)}-01-01`, end, val, accn, form: "10-K", filed });
  const facts: Fact[] = [
    f("2024-12-31", 2.0, "new", "2025-02-01"),
    f("2023-12-31", 1.5, "new", "2025-02-01"),
    f("2022-12-31", 1.25, "new", "2025-02-01"),
    // older filing: pre-split (x4)
    f("2022-12-31", 5.0, "old", "2023-02-01"),
    f("2021-12-31", 4.4, "old", "2023-02-01"),
    f("2020-12-31", 4.0, "old", "2023-02-01"),
  ];
  const { series, splitsDetected } = splitAdjustedEps(facts);
  const by = Object.fromEntries(series.map((p) => [p.end.slice(0, 4), p.val]));
  assert.equal(by["2024"], 2.0);
  assert.equal(by["2022"], 1.25);
  assert.ok(Math.abs(by["2021"] - 1.1) < 1e-9);
  assert.ok(Math.abs(by["2020"] - 1.0) < 1e-9);
  assert.deepEqual(splitsDetected, [4]);
});

test("quality rules on a strong synthetic company", () => {
  const cf = makeCompanyFacts({ strong: true });
  const fin = extractFinancials(cf);
  const prices = {
    current: 100,
    source: "test",
    closeAt: (iso: string) => 150, // historic P/E higher than now
  };
  const rules = evaluateRules(fin, prices);
  const byId = Object.fromEntries(rules.map((r) => [r.id, r]));
  assert.equal(rules.length, 6);
  assert.equal(byId.roe.pass, true);
  assert.equal(byId.fcf.pass, true);
  assert.equal(byId.margin.pass, true);
  assert.equal(byId.retained.pass, true);
  assert.equal(byId.eps.pass, true, byId.eps.detail);
  assert.equal(byId.pe.pass, true);
  assert.ok(byId.pe.soft);
});

test("quality rules on a weak company, and missing prices give n/a not a guess", () => {
  const cf = makeCompanyFacts({ strong: false });
  const rules = evaluateRules(extractFinancials(cf), null);
  const byId = Object.fromEntries(rules.map((r) => [r.id, r]));
  assert.equal(byId.roe.pass, false);
  assert.equal(byId.margin.pass, false);
  assert.equal(byId.eps.pass, false);
  assert.equal(byId.pe.pass, null);
  assert.equal(byId.pe.value, "n/a");
});
