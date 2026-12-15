import { test } from "node:test";
import assert from "node:assert/strict";
import {
  interp,
  scoreLiquidity,
  scoreVolumeToMcap,
  scoreAge,
  scoreHolders,
  scoreFdv,
  scoreDrawdown,
  buildComponents,
  overallScore,
  coverage,
  gradeColor,
  bucketOf,
} from "../src/lib/tokenScore";
import { priceImpactPct, exitChecks, premiumPct } from "../src/lib/slippage";

test("interp clamps and interpolates", () => {
  const c = [
    [0, 0],
    [10, 100],
  ] as const;
  assert.equal(interp(c, -5), 0);
  assert.equal(interp(c, 5), 50);
  assert.equal(interp(c, 50), 100);
});

test("liquidity scores on a log scale", () => {
  assert.equal(scoreLiquidity(10_000).score, 0);
  assert.equal(scoreLiquidity(1_000_000).score, 70);
  assert.equal(scoreLiquidity(50_000_000).score, 100);
  assert.equal(scoreLiquidity(null).score, null);
  assert.ok(scoreLiquidity(20_000).flag);
});

test("volume/mcap flags wash-trading extremes and dead volume", () => {
  assert.equal(scoreVolumeToMcap(1e5, 1e7).score, 60); // 1% of mcap
  const healthy = scoreVolumeToMcap(5e5, 1e7); // 5%
  assert.equal(healthy.score, 100);
  assert.equal(healthy.flag, undefined);
  const wash = scoreVolumeToMcap(5e7, 1e7); // 500%
  assert.ok(wash.score! < 30);
  assert.match(wash.flag!, /inflated/);
  const dead = scoreVolumeToMcap(100, 1e7);
  assert.match(dead.flag!, /Almost no trading/);
  assert.equal(scoreVolumeToMcap(1, null).score, null);
});

test("age, holders, fdv, drawdown behave sensibly", () => {
  assert.ok(scoreAge(2).score! < scoreAge(400).score!);
  assert.equal(scoreAge(1000).score, 100);
  assert.equal(scoreHolders(null).score, null);
  assert.match(scoreHolders(null).value, /not available/);
  assert.equal(scoreHolders(15).score, 100);
  assert.equal(scoreHolders(90).score, 0);
  assert.equal(scoreFdv(1e9, 1e9).score, 100);
  assert.equal(scoreFdv(10e9, 1e9).score, 0);
  assert.equal(scoreFdv(1e9, null).score, null);
  assert.equal(scoreDrawdown(10).score, 100);
  assert.equal(scoreDrawdown(99.5).score, 0);
});

test("overall score re-weights over available components only", () => {
  const comps = buildComponents({
    liquidityUsd: 10_000_000, // 100
    volume24hUsd: null,
    marketCapUsd: null,
    mcapForVolume: null,
    fdvUsd: null,
    ageDays: 1000, // 100
    top10Pct: null,
    drawdownPct: 99.5, // 0
  });
  // weights: liquidity 25, age 15, drawdown 15 => (100*25 + 100*15 + 0*15)/55
  assert.equal(overallScore(comps), Math.round(4000 / 55));
  assert.ok(Math.abs(coverage(comps) - 55 / 100) < 1e-9);
  assert.equal(overallScore(buildComponents({ liquidityUsd: null, volume24hUsd: null, marketCapUsd: null, mcapForVolume: null, fdvUsd: null, ageDays: null, top10Pct: null, drawdownPct: null })), null);
});

test("grade colours and buckets", () => {
  assert.equal(gradeColor(85), "green");
  assert.equal(gradeColor(55), "amber");
  assert.equal(gradeColor(10), "red");
  assert.equal(gradeColor(null), "gray");
  assert.equal(bucketOf(0), "0-20");
  assert.equal(bucketOf(59.9), "40-60");
  assert.equal(bucketOf(100), "80-100");
});

test("slippage and premium", () => {
  assert.equal(priceImpactPct(1000, null), null);
  // $1k into $2M pool (1M a side) ~ 0.1%
  assert.ok(Math.abs(priceImpactPct(1000, 2_000_000)! - 0.0999) < 0.001);
  assert.equal(exitChecks(2_000_000).rating, "good");
  assert.equal(exitChecks(50_000).rating, "poor");
  assert.equal(exitChecks(null).rating, "unknown");
  assert.ok(Math.abs(premiumPct(101, 100)! - 1) < 1e-9);
  assert.equal(premiumPct(null, 100), null);
});
