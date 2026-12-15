/** Daily-return correlations between coins. Pure. */

export function dailyReturns(prices: [number, number][]): Map<number, number> {
  // key by UTC day so different coins line up
  const byDay = new Map<number, number>();
  for (const [t, p] of prices) byDay.set(Math.floor(t / 86_400_000), p);
  const days = [...byDay.keys()].sort((a, b) => a - b);
  const out = new Map<number, number>();
  for (let i = 1; i < days.length; i++) {
    const a = byDay.get(days[i - 1])!;
    const b = byDay.get(days[i])!;
    if (a > 0 && b > 0 && days[i] - days[i - 1] === 1) out.set(days[i], Math.log(b / a));
  }
  return out;
}

export function pearson(a: Map<number, number>, b: Map<number, number>): { r: number | null; n: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [d, v] of a) {
    const w = b.get(d);
    if (w != null) {
      xs.push(v);
      ys.push(w);
    }
  }
  const n = xs.length;
  if (n < 20) return { r: null, n };
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  let num = 0,
    dx = 0,
    dy = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  return { r: dx && dy ? num / Math.sqrt(dx * dy) : null, n };
}

export function linkWord(r: number | null): string {
  if (r == null) return "not enough data";
  if (r >= 0.8) return "moves almost together";
  if (r >= 0.6) return "usually moves together";
  if (r >= 0.35) return "somewhat linked";
  if (r > -0.2) return "mostly independent";
  return "tends to move the opposite way";
}
