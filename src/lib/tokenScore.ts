/**
 * Pure scoring functions for crypto tokens. No network access here, so the same
 * code is used by the live API and by the point-in-time backtest.
 */
import {
  TOKEN_CURVES,
  TOKEN_WEIGHTS,
  WASH_TRADING_RATIO,
  GRADE_BANDS,
  type TokenComponentKey,
} from "./config";

export type Source = { label: string; endpoint: string; field: string; value: string };

export type Component = {
  key: TokenComponentKey;
  label: string;
  score: number | null; // null = not available, excluded from the grade
  weight: number;
  value: string; // human-readable input value
  reason: string; // one-line plain-English reason
  flag?: string; // set when this component deserves a warning in tables
  sources: Source[];
};

export type GradeColor = "green" | "amber" | "red" | "gray";

export function interp(curve: readonly (readonly [number, number])[], x: number): number {
  if (!Number.isFinite(x)) return 0;
  if (x <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    const [x1, y1] = curve[i];
    const [x0, y0] = curve[i - 1];
    if (x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return curve[curve.length - 1][1];
}

export const round = (n: number) => Math.round(n);

export function usd(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "n/a";
  const a = Math.abs(n);
  if (a >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}k`;
  if (a >= 1) return `$${n.toFixed(2)}`;
  if (a === 0) return "$0";
  return `$${n.toPrecision(3)}`;
}

export function pct(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return "n/a";
  return `${n.toFixed(digits)}%`;
}

export function gradeColor(score: number | null): GradeColor {
  if (score == null) return "gray";
  if (score >= GRADE_BANDS.green) return "green";
  if (score >= GRADE_BANDS.amber) return "amber";
  return "red";
}

// ---------- individual components ----------

export function scoreLiquidity(liqUsd: number | null): Pick<Component, "score" | "value" | "reason" | "flag"> {
  if (liqUsd == null) return { score: null, value: "n/a", reason: "No pool liquidity data available." };
  const s = round(interp(TOKEN_CURVES.liquidityLog10, Math.log10(Math.max(liqUsd, 1))));
  const reason =
    liqUsd < 50_000
      ? `Only ${usd(liqUsd)} in pools: even small sells move the price a lot.`
      : liqUsd < 1_000_000
        ? `${usd(liqUsd)} in pools: fine for small trades, thin for larger ones.`
        : `${usd(liqUsd)} in pools: deep enough for most retail-size trades.`;
  return { score: s, value: usd(liqUsd), reason, flag: liqUsd < 50_000 ? "Very thin liquidity" : undefined };
}

export function scoreVolumeToMcap(vol24: number | null, mcap: number | null): Pick<Component, "score" | "value" | "reason" | "flag"> {
  if (vol24 == null || mcap == null || mcap <= 0)
    return { score: null, value: "n/a", reason: "Needs both 24h volume and a market cap (or FDV) to compute." };
  const r = vol24 / mcap;
  const s = round(interp(TOKEN_CURVES.volumeToMcap, r));
  let reason: string;
  let flag: string | undefined;
  if (r >= WASH_TRADING_RATIO) {
    reason = `24h volume is ${(r * 100).toFixed(0)}% of market cap: unusually high, can be a sign of wash trading or a pump.`;
    flag = "Volume looks inflated";
  } else if (r < 0.002) {
    reason = `24h volume is only ${(r * 100).toFixed(2)}% of market cap: almost nobody is trading it.`;
    flag = "Almost no trading";
  } else {
    reason = `24h volume is ${(r * 100).toFixed(1)}% of market cap: a normal level of activity.`;
  }
  return { score: s, value: `${(r * 100).toFixed(2)}%`, reason, flag };
}

export function scoreAge(days: number | null): Pick<Component, "score" | "value" | "reason" | "flag"> {
  if (days == null) return { score: null, value: "n/a", reason: "No pool creation date available." };
  const s = round(interp(TOKEN_CURVES.ageDays, days));
  const label = days < 1 ? "<1 day" : days < 60 ? `${Math.floor(days)} days` : `${(days / 30.44).toFixed(0)} months`;
  const reason =
    days < 30
      ? `First pool is ${label} old: most new tokens fail, so there is no track record yet.`
      : days < 365
        ? `First pool is ${label} old: some track record.`
        : `First pool is ${label} old: it has survived at least a year.`;
  return { score: s, value: label, reason, flag: days < 30 ? "Brand new token" : undefined };
}

export function scoreHolders(top10Pct: number | null): Pick<Component, "score" | "value" | "reason" | "flag"> {
  if (top10Pct == null)
    return { score: null, value: "not available", reason: "CoinGecko did not return holder distribution for this token, so this is left out of the grade." };
  const s = round(interp(TOKEN_CURVES.top10Pct, top10Pct));
  const reason =
    top10Pct >= 50
      ? `Top 10 wallets hold ${top10Pct.toFixed(1)}%: a few holders could crash the price (some may be pools or exchanges).`
      : `Top 10 wallets hold ${top10Pct.toFixed(1)}% of supply (some may be pools or exchanges).`;
  return { score: s, value: pct(top10Pct), reason, flag: top10Pct >= 50 ? "Supply concentrated in few wallets" : undefined };
}

export function scoreFdv(fdv: number | null, mcap: number | null): Pick<Component, "score" | "value" | "reason" | "flag"> {
  if (fdv == null || mcap == null || mcap <= 0)
    return { score: null, value: "n/a", reason: "CoinGecko has no verified market cap for this token, so hidden supply can't be measured." };
  const r = fdv / mcap;
  const s = round(interp(TOKEN_CURVES.fdvToMcap, r));
  const reason =
    r <= 1.05
      ? "Nearly all supply is already circulating: little hidden future selling."
      : `Fully diluted value is ${r.toFixed(1)}x market cap: ${((1 - 1 / r) * 100).toFixed(0)}% of supply is not yet circulating and may be sold later.`;
  return { score: s, value: `${r.toFixed(2)}x`, reason, flag: r >= 3 ? "Large locked/future supply" : undefined };
}

export function scoreDrawdown(ddPct: number | null, athUsd?: number | null): Pick<Component, "score" | "value" | "reason" | "flag"> {
  if (ddPct == null) return { score: null, value: "n/a", reason: "No price history available to find the all-time high." };
  const s = round(interp(TOKEN_CURVES.drawdownPct, ddPct));
  const athTxt = athUsd ? ` (ATH ${usd(athUsd)})` : "";
  const reason =
    ddPct >= 80
      ? `Down ${ddPct.toFixed(0)}% from its all-time high${athTxt}: most buyers are under water.`
      : ddPct >= 40
        ? `Down ${ddPct.toFixed(0)}% from its all-time high${athTxt}.`
        : `Within ${ddPct.toFixed(0)}% of its all-time high${athTxt}.`;
  return { score: s, value: `-${ddPct.toFixed(1)}%`, reason, flag: ddPct >= 90 ? "Down 90%+ from peak" : undefined };
}

// ---------- aggregate ----------

export type TokenInputs = {
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  marketCapUsd: number | null; // verified market cap if available
  mcapForVolume: number | null; // market cap or FDV fallback for the volume ratio
  fdvUsd: number | null;
  ageDays: number | null;
  top10Pct: number | null;
  drawdownPct: number | null;
  athUsd?: number | null;
};

export const COMPONENT_LABELS: Record<TokenComponentKey, string> = {
  liquidity: "Liquidity depth",
  volumeToMcap: "Volume vs market cap",
  age: "Token age",
  holderConcentration: "Holder concentration",
  fdvToMcap: "FDV vs market cap",
  drawdown: "Drawdown from all-time high",
};

export function buildComponents(i: TokenInputs, sources: Partial<Record<TokenComponentKey, Source[]>> = {}): Component[] {
  const parts: [TokenComponentKey, Pick<Component, "score" | "value" | "reason" | "flag">][] = [
    ["liquidity", scoreLiquidity(i.liquidityUsd)],
    ["volumeToMcap", scoreVolumeToMcap(i.volume24hUsd, i.mcapForVolume)],
    ["age", scoreAge(i.ageDays)],
    ["holderConcentration", scoreHolders(i.top10Pct)],
    ["fdvToMcap", scoreFdv(i.fdvUsd, i.marketCapUsd)],
    ["drawdown", scoreDrawdown(i.drawdownPct, i.athUsd)],
  ];
  return parts.map(([key, p]) => ({
    key,
    label: COMPONENT_LABELS[key],
    weight: TOKEN_WEIGHTS[key],
    sources: sources[key] ?? [],
    ...p,
  }));
}

/** Weighted average over available components. Returns null if nothing is available. */
export function overallScore(components: Pick<Component, "score" | "weight">[]): number | null {
  let w = 0;
  let s = 0;
  for (const c of components) {
    if (c.score == null) continue;
    w += c.weight;
    s += c.score * c.weight;
  }
  return w === 0 ? null : Math.round(s / w);
}

export function coverage(components: Pick<Component, "score" | "weight">[]): number {
  const total = components.reduce((a, c) => a + c.weight, 0);
  const have = components.reduce((a, c) => a + (c.score == null ? 0 : c.weight), 0);
  return total === 0 ? 0 : have / total;
}

export function bucketOf(score: number): string {
  if (score < 20) return "0-20";
  if (score < 40) return "20-40";
  if (score < 60) return "40-60";
  if (score < 80) return "60-80";
  return "80-100";
}

export const BUCKETS = ["0-20", "20-40", "40-60", "60-80", "80-100"] as const;
