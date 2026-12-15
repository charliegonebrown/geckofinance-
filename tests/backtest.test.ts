import { test } from "node:test";
import assert from "node:assert/strict";
import { pointInTimeScore, forwardOutcome, aliveAt, bucketStats, spearman, verdict, type Candle, type Observation } from "../src/lib/backtestCore";

const DAY = 86_400;
const T0 = 1_700_000_000;

function series(days: number, price: (d: number) => number, vol: (d: number) => number): Candle[] {
  return Array.from({ length: days }, (_, d) => {
    const p = price(d);
    return [T0 + d * DAY, p, p, p, p, vol(d)] as Candle;
  });
}

test("point-in-time score ignores the future", () => {
  // price goes 1 -> 10 after day 100; scoring at day 50 must not see the later ATH
  const cs = series(200, (d) => (d < 100 ? 1 : 10), () => 1000);
  const at50 = pointInTimeScore(cs, T0 + 50 * DAY, T0, 1_000_000);
  assert.equal(at50.drawdown, 0);
  assert.equal(at50.price, 1);
  const cs2 = series(200, (d) => (d < 100 ? 10 : 1), () => 1000);
  const at150 = pointInTimeScore(cs2, T0 + 150 * DAY, T0, 1_000_000);
  assert.ok(Math.abs(at150.drawdown! - 90) < 1e-9);
});

test("dead tokens count as -100%", () => {
  // trades for 60 days then stops
  const cs = series(60, () => 1, () => 500);
  const now = T0 + 400 * DAY;
  const t = T0 + 30 * DAY;
  const out = forwardOutcome(cs, t, 90, now)!;
  assert.equal(out.died, true);
  assert.equal(out.ret, -1);
  assert.equal(aliveAt(cs, t), true);
  assert.equal(aliveAt(cs, T0 + 100 * DAY), false);
});

test("a -96% crash counts as died; a horizon in the future is skipped", () => {
  const cs = series(200, (d) => (d < 50 ? 1 : 0.04), () => 500);
  const now = T0 + 199 * DAY;
  const out = forwardOutcome(cs, T0 + 10 * DAY, 90, now)!;
  assert.equal(out.died, true);
  assert.equal(forwardOutcome(cs, T0 + 150 * DAY, 90, now), null);
  const ok = forwardOutcome(series(200, (d) => 1 + d / 100, () => 500), T0 + 10 * DAY, 30, now)!;
  assert.equal(ok.died, false);
  assert.ok(Math.abs(ok.ret - (1.4 / 1.1 - 1)) < 1e-9);
});

test("bucket stats and verdict", () => {
  const obs: Observation[] = [];
  for (let i = 0; i < 60; i++) obs.push({ token: `a${i}`, date: 0, score: 10, r30: -0.5, r90: -1, died90: true });
  for (let i = 0; i < 60; i++) obs.push({ token: `b${i}`, date: 0, score: 90, r30: 0.1, r90: 0.2, died90: false });
  const s = bucketStats(obs);
  const low = s.find((b) => b.bucket === "0-20")!;
  const high = s.find((b) => b.bucket === "80-100")!;
  assert.equal(low.median90, -100);
  assert.equal(low.diedPct90, 100);
  assert.equal(high.median90, 20);
  assert.equal(high.n, 60);
  const rho = spearman(
    obs.map((o) => o.score),
    obs.map((o) => o.r90!),
  );
  assert.ok(rho! > 0.9);
  assert.match(verdict(s, rho), /Higher scores/);
  assert.match(verdict(s, -0.01), /No useful signal|Weak signal/);
});
