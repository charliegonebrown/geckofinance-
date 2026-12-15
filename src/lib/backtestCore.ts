/**
 * Pure backtest maths (no network), shared by scripts/backtest.ts and the tests.
 * Candles are daily [unixSeconds, open, high, low, close, volumeUsd], any order.
 */
import { TOKEN_WEIGHTS, DEAD_DRAWDOWN_PCT, DEAD_NO_TRADE_DAYS } from "./config";
import { scoreAge, scoreDrawdown, scoreVolumeToMcap, overallScore, bucketOf, BUCKETS } from "./tokenScore";
import type { BucketStats } from "./backtest";

export type Candle = [number, number, number, number, number, number];
const DAY = 86_400;

export function sortCandles(c: Candle[]): Candle[] {
  return [...c].sort((a, b) => a[0] - b[0]);
}

/** Score using only information available at time t (unix seconds). */
export function pointInTimeScore(
  candles: Candle[],
  t: number,
  poolCreatedAt: number,
  totalSupply: number | null,
): { score: number | null; age: number | null; drawdown: number | null; volToFdv: number | null; price: number | null } {
  const past = candles.filter((c) => c[0] <= t);
  if (!past.length) return { score: null, age: null, drawdown: null, volToFdv: null, price: null };
  const last = past[past.length - 1];
  const price = last[4];
  const ath = Math.max(...past.map((c) => c[4]));
  const ddPct = ath > 0 ? Math.max(0, (1 - price / ath) * 100) : null;
  const ageDays = (t - poolCreatedAt) / DAY;
  // average daily volume over the last 7 days up to t (no-trade days count as zero)
  const week = past.filter((c) => c[0] > t - 7 * DAY);
  const vol24 = week.reduce((s, c) => s + (c[5] || 0), 0) / 7;
  const fdv = totalSupply != null && price > 0 ? totalSupply * price : null;

  const parts = [
    { ...scoreAge(ageDays), weight: TOKEN_WEIGHTS.age },
    { ...scoreDrawdown(ddPct), weight: TOKEN_WEIGHTS.drawdown },
    { ...scoreVolumeToMcap(vol24, fdv), weight: TOKEN_WEIGHTS.volumeToMcap },
  ];
  return { score: overallScore(parts), age: ageDays, drawdown: ddPct, volToFdv: fdv ? vol24 / fdv : null, price };
}

/** Was the token tradeable at t? (at least one candle with volume in the 7 days up to t) */
export function aliveAt(candles: Candle[], t: number): boolean {
  return candles.some((c) => c[0] <= t && c[0] > t - 7 * DAY && (c[5] ?? 0) > 0);
}

/** Forward outcome after h days. A dead token (stopped trading or lost >= 95%) counts as -100%. */
export function forwardOutcome(candles: Candle[], t: number, h: number, nowSec: number): { ret: number; died: boolean } | null {
  const end = t + h * DAY;
  if (end > nowSec) return null; // horizon not reached yet
  const start = candles.filter((c) => c[0] <= t).at(-1);
  if (!start || start[4] <= 0) return null;
  const tradedRecently = candles.some((c) => c[0] <= end && c[0] > end - DEAD_NO_TRADE_DAYS * DAY && (c[5] ?? 0) > 0);
  const endCandle = candles.filter((c) => c[0] <= end).at(-1)!;
  const ret = endCandle[4] / start[4] - 1;
  const died = !tradedRecently || ret <= -DEAD_DRAWDOWN_PCT / 100;
  return { ret: died ? -1 : ret, died };
}

export type Observation = { token: string; date: number; score: number; r30: number | null; r90: number | null; died90: boolean | null };

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const share = (xs: boolean[]) => (xs.length ? (xs.filter(Boolean).length / xs.length) * 100 : null);
const r1 = (x: number | null) => (x == null ? null : Math.round(x * 10) / 10);

export function bucketStats(obs: Observation[]): BucketStats[] {
  return BUCKETS.map((b) => {
    const o = obs.filter((x) => bucketOf(x.score) === b);
    const r30 = o.map((x) => x.r30).filter((x): x is number => x != null);
    const o90 = o.filter((x) => x.r90 != null);
    const r90 = o90.map((x) => x.r90!);
    return {
      bucket: b,
      n: o.length,
      n90: o90.length,
      median30: r1(median(r30) == null ? null : median(r30)! * 100),
      median90: r1(median(r90) == null ? null : median(r90)! * 100),
      lostOver50Pct30: r1(share(r30.map((r) => r <= -0.5))),
      lostOver50Pct90: r1(share(r90.map((r) => r <= -0.5))),
      diedPct90: r1(share(o90.map((x) => !!x.died90))),
    };
  });
}

/** Spearman rank correlation. */
export function spearman(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 10) return null;
  const rank = (v: number[]) => {
    const idx = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
    const r = new Array<number>(n);
    for (let i = 0; i < n; ) {
      let j = i;
      while (j + 1 < n && idx[j + 1][0] === idx[i][0]) j++;
      const avg = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
      i = j + 1;
    }
    return r;
  };
  const rx = rank(xs);
  const ry = rank(ys);
  const mx = rx.reduce((a, b) => a + b, 0) / n;
  const my = ry.reduce((a, b) => a + b, 0) / n;
  let num = 0,
    dx = 0,
    dy = 0;
  for (let i = 0; i < n; i++) {
    num += (rx[i] - mx) * (ry[i] - my);
    dx += (rx[i] - mx) ** 2;
    dy += (ry[i] - my) ** 2;
  }
  return dx && dy ? Math.round((num / Math.sqrt(dx * dy)) * 1000) / 1000 : null;
}

export function verdict(stats: BucketStats[], rho: number | null): string {
  const usable = stats.filter((s) => s.n90 >= 20 && s.median90 != null);
  if (usable.length < 2 || rho == null) return "Not enough 90-day observations to say whether the score predicts anything.";
  const low = usable[0];
  const high = usable[usable.length - 1];
  const diedGap = (low.diedPct90 ?? 0) - (high.diedPct90 ?? 0);
  if (rho > 0.1 && diedGap > 5)
    return `Higher scores were followed by better outcomes: ${high.bucket} tokens died ${diedGap.toFixed(0)} points less often than ${low.bucket} tokens (Spearman ρ = ${rho}). The score is useful as a risk filter, not as a return forecast.`;
  if (rho > 0.03 || diedGap > 3)
    return `Weak signal: higher scores did slightly better (Spearman ρ = ${rho}, death-rate gap ${diedGap.toFixed(0)} points). Treat the grade as a rough risk flag only.`;
  return `No useful signal: the score did not predict 90-day returns or deaths in this sample (Spearman ρ = ${rho}). We show this honestly; don't rely on the grade to pick winners.`;
}
